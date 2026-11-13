"use client";

import { useMemo, useState } from "react";
import { Button } from "@/shared/components/Button";
import { FetchState } from "@/shared/components/FetchState";
import { Panel } from "@/shared/components/Panel";
import { TextField } from "@/shared/components/TextField";
import { AssignFunctionModal } from "./AssignFunctionModal";
import type { DutyRoleConfig } from "../constants";
import { useDutyRoleMutations, useDutyRolesQuery } from "../queries";
import type { AssignRolePayload, DutyRoleViewItem } from "../schemas";
import { isTuesday } from "../utils";

export function FunctionsScreen() {
  const { items, activeResidents, isPending, error } = useDutyRolesQuery();
  const { assign, extend, vacate } = useDutyRoleMutations();

  const [search, setSearch] = useState("");
  const [tabFilter, setTabFilter] = useState<"all" | "senior" | "regular" | "due" | "vacant">("all");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<DutyRoleConfig | null>(null);
  const [editingItem, setEditingItem] = useState<DutyRoleViewItem | null>(null);

  const todayIsTuesday = isTuesday();

  // Summary Metrics
  const stats = useMemo(() => {
    let assigned = 0;
    let vacant = 0;
    let dueTodayOrOverdue = 0;
    let dueSoon = 0;

    for (const item of items) {
      if (!item.assignment) {
        vacant++;
      } else {
        assigned++;
        if (item.status === "due_today" || item.status === "overdue") {
          dueTodayOrOverdue++;
        } else if (item.status === "due_soon") {
          dueSoon++;
        }
      }
    }

    return {
      total: items.length,
      assigned,
      vacant,
      dueTodayOrOverdue,
      dueSoon,
    };
  }, [items]);

  // Filtered Items
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Tab filter
      if (tabFilter === "senior" && !item.config.isSenior) return false;
      if (tabFilter === "regular" && item.config.isSenior) return false;
      if (tabFilter === "vacant" && item.assignment) return false;
      if (tabFilter === "due") {
        if (!item.assignment) return false;
        if (item.status !== "due_today" && item.status !== "overdue" && item.status !== "due_soon") {
          return false;
        }
      }

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const roleMatches = item.config.name.toLowerCase().includes(q);
        const residentMatches = item.assignment?.resident_name.toLowerCase().includes(q) ?? false;
        if (!roleMatches && !residentMatches) return false;
      }

      return true;
    });
  }, [items, tabFilter, search]);

  const handleOpenAssign = (item: DutyRoleViewItem) => {
    setSelectedRole(item.config);
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleSaveAssignment = async (payload: AssignRolePayload) => {
    await assign.mutateAsync(payload);
  };

  const handleExtend = async (item: DutyRoleViewItem) => {
    if (!item.assignment) return;
    await extend.mutateAsync({
      assignmentId: item.assignment.id,
      currentDateRemoved: item.assignment.date_removed,
    });
  };

  const handleVacate = async (item: DutyRoleViewItem) => {
    if (!item.assignment) return;
    const confirmMessage = `Снять резидента ${item.assignment.resident_name} с должности "${item.config.name}"?`;
    if (window.confirm(confirmMessage)) {
      await vacate.mutateAsync(item.assignment.id);
    }
  };

  return (
    <div className="functions-screen flex flex-col gap-6">
      {/* Заголовок страницы */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Функцийные</h1>
          <p className="text-sm text-muted-foreground">
            Распределение 21 функции (дежурств), контроль сроков и смена каждый вторник
          </p>
        </div>

        <div className="flex items-center gap-2">
          {todayIsTuesday ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-600 dark:text-amber-400 border border-amber-500/30">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
              Сегодня вторник — день смены функций
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
              Смена функций: каждый вторник
            </span>
          )}
        </div>
      </div>

      {/* Информационные плашки / Статистика */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-border bg-panel p-4">
          <p className="text-xs font-semibold text-muted-foreground">Всего функций</p>
          <p className="mt-1 text-2xl font-bold text-foreground">{stats.total}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">6 ВИ • 15 идущих</p>
        </div>

        <div className="rounded-xl border border-border bg-panel p-4">
          <p className="text-xs font-semibold text-muted-foreground">Назначено</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {stats.assigned}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Свободно: {stats.vacant}
          </p>
        </div>

        <div
          className={`rounded-xl border p-4 transition-colors ${
            stats.dueTodayOrOverdue > 0
              ? "border-red-500/30 bg-red-500/10 dark:bg-red-500/20"
              : "border-border bg-panel"
          }`}
        >
          <p className="text-xs font-semibold text-muted-foreground">Срок подошёл / Смена</p>
          <p
            className={`mt-1 text-2xl font-bold ${
              stats.dueTodayOrOverdue > 0
                ? "text-risk"
                : "text-foreground"
            }`}
          >
            {stats.dueTodayOrOverdue}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Требуют переназначения
          </p>
        </div>

        <div className="rounded-xl border border-border bg-panel p-4">
          <p className="text-xs font-semibold text-muted-foreground">Осталась 1 неделя</p>
          <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400">
            {stats.dueSoon}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Смена на след. вторнике
          </p>
        </div>
      </div>

      {/* Внимание: плашка если есть смены на сегодня */}
      {stats.dueTodayOrOverdue > 0 ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-900 dark:text-red-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <span className="text-lg">⚠️</span>
              <span>
                Внимание: у {stats.dueTodayOrOverdue} функций подошёл срок смены!
              </span>
            </div>
            <Button
              variant="secondary"
              className="text-xs px-2.5 py-1"
              onClick={() => setTabFilter("due")}
            >
              Показать только их
            </Button>
          </div>
        </div>
      ) : null}

      {/* Панель фильтров и поиска */}
      <Panel>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTabFilter("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tabFilter === "all"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              Все ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setTabFilter("senior")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tabFilter === "senior"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              ВИ (3 недели)
            </button>
            <button
              type="button"
              onClick={() => setTabFilter("regular")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tabFilter === "regular"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              Идущие (2 недели)
            </button>
            <button
              type="button"
              onClick={() => setTabFilter("due")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tabFilter === "due"
                  ? "bg-red-600 text-white"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              Смена / Срок ({stats.dueTodayOrOverdue + stats.dueSoon})
            </button>
            <button
              type="button"
              onClick={() => setTabFilter("vacant")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                tabFilter === "vacant"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
            >
              Вакантные ({stats.vacant})
            </button>
          </div>

          <div className="w-full sm:w-64">
            <TextField
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по функции или резиденту..."
              className="text-xs"
            />
          </div>
        </div>

        {/* Таблица функций */}
        <div className="mt-4 overflow-x-auto">
          <FetchState isPending={isPending} error={error}>
            <table className="mobile-records w-full text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Функция</th>
                  <th className="py-3 px-4">Тип / Срок</th>
                  <th className="py-3 px-4">Ответственный резидент</th>
                  <th className="py-3 px-4">Период несения</th>
                  <th className="py-3 px-4">Статус срока</th>
                  <th className="py-3 px-4 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                      Функции не найдены
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const isAssigned = !!item.assignment;

                    return (
                      <tr
                        key={item.config.name}
                        className={`transition-colors hover:bg-muted/30 ${
                          item.status === "due_today"
                            ? "bg-red-500/5 dark:bg-red-500/10 font-medium"
                            : ""
                        }`}
                      >
                        {/* Функция */}
                        <td data-label="Функция" className="py-3.5 px-4">
                          <div className="font-semibold text-foreground">
                            {item.config.name}
                          </div>
                          {item.config.description ? (
                            <div className="text-[11px] text-muted-foreground">
                              {item.config.description}
                            </div>
                          ) : null}
                        </td>

                        {/* Тип / Срок */}
                        <td data-label="Тип / срок" className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              item.config.isSenior
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                            }`}
                          >
                            {item.config.isSenior ? "ВИ • 3 нед." : "Идущая • 2 нед."}
                          </span>
                        </td>

                        {/* Резидент */}
                        <td data-label="Ответственный" className="py-3.5 px-4 whitespace-nowrap">
                          {isAssigned ? (
                            <span className="font-medium text-foreground">
                              {item.assignment?.resident_name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded px-2 py-0.5 text-xs text-muted-foreground bg-muted">
                              Не назначен
                            </span>
                          )}
                        </td>

                        {/* Период */}
                        <td data-label="Период" className="py-3.5 px-4 whitespace-nowrap text-xs text-muted-foreground">
                          {isAssigned ? item.formattedPeriod : "—"}
                        </td>

                        {/* Статус срока */}
                        <td data-label="Статус" className="py-3.5 px-4 whitespace-nowrap">
                          {isAssigned ? (
                            <div>
                              {item.status === "due_today" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-500/30">
                                  🔴 Смена сегодня!
                                </span>
                              ) : item.status === "overdue" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-500/30">
                                  ⚠️ Срок истёк ({Math.abs(item.daysLeft ?? 0)} дн)
                                </span>
                              ) : item.status === "due_soon" ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  🟡 Осталось {item.daysLeft} дн
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  🟢 В процессе ({item.daysLeft ? `${item.daysLeft} дн` : "активна"})
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </td>

                        {/* Действия */}
                        <td data-label="Действия" className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {isAssigned ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleExtend(item)}
                                  disabled={extend.isPending}
                                  className="rounded border border-border bg-background px-2 py-1 text-xs font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50"
                                  title="Продлить срок полномочий на 1 неделю (+7 дней)"
                                >
                                  +1 нед
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenAssign(item)}
                                  className="rounded border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted transition-colors"
                                >
                                  Сменить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleVacate(item)}
                                  disabled={vacate.isPending}
                                  className="rounded px-2 py-1 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                                  title="Освободить функцию"
                                >
                                  Снять
                                </button>
                              </>
                            ) : (
                              <Button
                                variant="secondary"
                                className="px-3 py-1 text-xs"
                                onClick={() => handleOpenAssign(item)}
                              >
                                Назначить
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </FetchState>
        </div>
      </Panel>

      {/* Модалка назначения */}
      {modalOpen && selectedRole ? <AssignFunctionModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedRole(null);
          setEditingItem(null);
        }}
        config={selectedRole}
        currentAssignmentId={editingItem?.assignment?.id}
        currentResidentId={editingItem?.assignment?.resident}
        currentDateReceived={editingItem?.assignment?.date_received}
        currentDateRemoved={editingItem?.assignment?.date_removed}
        currentComment={editingItem?.assignment?.comment}
        activeResidents={activeResidents}
        allDutyItems={items}
        onSave={handleSaveAssignment}
        isSaving={assign.isPending}
      /> : null}
    </div>
  );
}

