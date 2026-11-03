"use client";

import { useEffect, useState } from "react";
import type { Resident } from "@/features/residents/schemas";
import { Button } from "@/shared/components/Button";
import { TextField } from "@/shared/components/TextField";
import type { DutyRoleConfig } from "../constants";
import type { AssignRolePayload, DutyRoleViewItem } from "../schemas";
import {
  addDaysToDate,
  addWeeksToDate,
  getCurrentWeekTuesday,
  getTodayISO,
} from "../utils";

interface AssignFunctionModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: DutyRoleConfig | null;
  currentAssignmentId?: number;
  currentResidentId?: number;
  currentDateReceived?: string;
  currentDateRemoved?: string | null;
  currentComment?: string;
  activeResidents: Resident[];
  allDutyItems?: DutyRoleViewItem[];
  onSave: (payload: AssignRolePayload) => Promise<void>;
  isSaving: boolean;
}

export function AssignFunctionModal({
  isOpen,
  onClose,
  config,
  currentAssignmentId,
  currentResidentId,
  currentDateReceived,
  currentDateRemoved,
  currentComment,
  activeResidents,
  allDutyItems,
  onSave,
  isSaving,
}: AssignFunctionModalProps) {
  const [residentId, setResidentId] = useState<number | "">("");
  const [residentSearch, setResidentSearch] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dateReceived, setDateReceived] = useState<string>("");
  const [dateRemoved, setDateRemoved] = useState<string>("");
  const [comment, setComment] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [assignmentMode, setAssignmentMode] = useState<"second" | "replace">("second");

  const otherActiveRoles = (allDutyItems ?? []).filter(
    (item) =>
      item.assignment &&
      item.assignment.resident === Number(residentId) &&
      item.config.name !== config?.name,
  );

  const matchingResidents = activeResidents.filter((res) =>
    res.full_name.toLowerCase().includes(residentSearch.trim().toLowerCase()),
  );
  const selectedResident = activeResidents.find((r) => r.id === Number(residentId));

  useEffect(() => {
    if (isOpen && config) {
      setError("");
      setPickerOpen(false);
      setResidentSearch("");
      setResidentId(currentResidentId ?? (activeResidents[0]?.id || ""));
      setComment(currentComment ?? "");

      // Если редактируем существующую:
      if (currentDateReceived) {
        setDateReceived(currentDateReceived);
        setDateRemoved(
          currentDateRemoved ??
            addWeeksToDate(currentDateReceived, config.defaultWeeks),
        );
      } else {
        // Новое назначение: дата начала - текущий вторник (или сегодня)
        const today = getTodayISO();
        const tuesday = getCurrentWeekTuesday();
        const start = tuesday <= today ? tuesday : today;
        setDateReceived(start);
        setDateRemoved(addWeeksToDate(start, config.defaultWeeks));
      }
    }
  }, [
    isOpen,
    config,
    currentResidentId,
    currentDateReceived,
    currentDateRemoved,
    currentComment,
    activeResidents,
  ]);

  if (!isOpen || !config) return null;

  const handleApplyPreset = (weeks: number) => {
    if (!dateReceived) return;
    setDateRemoved(addWeeksToDate(dateReceived, weeks));
  };

  const handleSetStartToTuesday = () => {
    const tuesday = getCurrentWeekTuesday();
    setDateReceived(tuesday);
    setDateRemoved(addWeeksToDate(tuesday, config.defaultWeeks));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!residentId) {
      setError("Пожалуйста, выберите резидента");
      return;
    }
    if (!dateReceived) {
      setError("Укажите дату начала");
      return;
    }
    if (!dateRemoved) {
      setError("Укажите срок окончания");
      return;
    }

    if (dateRemoved < dateReceived) {
      setError("Дата окончания не может быть раньше даты начала.");
      return;
    }
    const editingPeriod = residentId === currentResidentId;
    if (!editingPeriod && currentDateReceived && dateReceived < currentDateReceived) {
      setError("Дата смены не может быть раньше начала предыдущего назначения.");
      return;
    }
    if (!editingPeriod && otherActiveRoles.length >= 2) {
      setError("У этого резидента уже 2 активные функции (максимально разрешено). Сначала освободите одну из них.");
      return;
    }

    if (!editingPeriod && otherActiveRoles.length === 1 && assignmentMode === "second") {
      const confirmed = window.confirm(
        `Подтвердите назначение: выдать резиденту ${selectedResident?.full_name ?? ""} ВТОРУЮ функцию «${config.name}»?\nОн будет нести параллельно две функции: «${otherActiveRoles[0].config.name}» и «${config.name}».`
      );
      if (!confirmed) return;
    }

    try {
      await onSave({
        residentId: Number(residentId),
        roleName: config.name,
        dateReceived,
        dateRemoved,
        comment,
        currentAssignmentId,
        editingPeriod,
        closeResidentPreviousFunctionId:
          !editingPeriod && otherActiveRoles.length === 1 && assignmentMode === "replace"
            ? otherActiveRoles[0].assignment?.id
            : undefined,
      });
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить назначение");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-border bg-panel max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
        style={{ backgroundColor: "var(--panel)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                {currentAssignmentId ? "Смена резидента" : "Назначение на функцию"}
              </h2>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  config.isSenior
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30"
                    : "bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30"
                }`}
              >
                {config.isSenior ? "ВИ (3 недели)" : "Идущая (2 недели)"}
              </span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-foreground">
              Функция: <span className="text-primary font-bold">{config.name}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground text-sm font-semibold transition-colors"
            aria-label="Закрыть"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {error ? (
            <div className="rounded-md bg-risk/10 p-3 text-xs font-medium text-risk border border-risk/30">
              {error}
            </div>
          ) : null}

          {/* Выбор резидента */}
          <div>
            <label htmlFor="active-resident-picker" className="block text-xs font-semibold text-foreground mb-1.5">
              Активный резидент <span className="text-risk">*</span>
            </label>
            <div onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setPickerOpen(false);
            }}>
              <button id="active-resident-picker" type="button" aria-expanded={pickerOpen}
                onClick={() => { setResidentSearch(""); setPickerOpen(!pickerOpen); }}
                className="flex w-full justify-between rounded-md border border-border bg-background px-3 py-2 text-left text-sm">
                {selectedResident?.full_name ?? "Выберите резидента"} <span aria-hidden="true">▾</span>
              </button>
              {pickerOpen && (
                <div className="rounded-md border border-border p-2" onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    setPickerOpen(false);
                    document.getElementById("active-resident-picker")?.focus();
                  }
                }}>
                  <input autoFocus type="search" value={residentSearch}
                    aria-label="Поиск по имени резидента" placeholder="Поиск по имени резидента"
                    onChange={(e) => setResidentSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
                  <div className="max-h-40 overflow-y-auto">
                    {matchingResidents.map((res) => (
                      <button key={res.id} type="button" onClick={() => {
                        setResidentId(res.id);
                        setError("");
                        setPickerOpen(false);
                        document.getElementById("active-resident-picker")?.focus();
                      }} className="block w-full px-3 py-2 text-left text-sm hover:bg-muted focus:bg-muted">
                        {res.full_name}
                      </button>
                    ))}
                    {!matchingResidents.length && <p className="p-2 text-sm">Резиденты не найдены.</p>}
                  </div>
                </div>
              )}
            </div>
            <p className="mt-1.5 text-xs font-medium text-muted-foreground">
              Показываются только активные резиденты (не в архиве). Резидент может нести несколько функций.
            </p>

            {/* Предупреждение о 2-й функции */}
            {otherActiveRoles.length === 1 ? (
              <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-100">
                <div className="flex items-center gap-1.5 font-bold">
                  <span>⚠️</span>
                  <span>У резидента уже активна функция: «{otherActiveRoles[0].config.name}»</span>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Резидент может нести максимум 2 функции. Выберите действие:
                </p>
                <div className="mt-2.5 flex flex-col gap-1.5 pl-1">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-foreground">
                    <input
                      type="radio"
                      name="assignmentMode"
                      checked={assignmentMode === "second"}
                      onChange={() => setAssignmentMode("second")}
                      className="text-primary focus:ring-ring"
                    />
                    <span>Назначить как 2-ю функцию (будет нести обе параллельно)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-foreground">
                    <input
                      type="radio"
                      name="assignmentMode"
                      checked={assignmentMode === "replace"}
                      onChange={() => setAssignmentMode("replace")}
                      className="text-primary focus:ring-ring"
                    />
                    <span>Сменить (завершить «{otherActiveRoles[0].config.name}» и перевести на «{config.name}»)</span>
                  </label>
                </div>
              </div>
            ) : otherActiveRoles.length >= 2 ? (
              <div className="mt-3 rounded-lg border border-risk/40 bg-risk/10 p-3 text-xs text-risk">
                <div className="flex items-center gap-1.5 font-bold">
                  <span>⛔</span>
                  <span>У резидента уже 2 активные функции (максимум)</span>
                </div>
                <p className="mt-1 text-[11px]">
                  Активны: {otherActiveRoles.map((r) => `«${r.config.name}»`).join(", ")}. Резидент не может нести 3 функции одновременно.
                </p>
              </div>
            ) : null}
          </div>

          {/* Быстрые пресеты */}
          <div className="rounded-lg border border-border bg-muted/50 p-3.5">
            <p className="text-xs font-semibold text-foreground mb-2">
              Быстрые настройки срока (смена по вторникам):
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleApplyPreset(1)}
                className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-xs"
                title="Установить срок 1 неделя от даты начала"
              >
                ⏱️ Осталась 1 неделя
              </button>
              <button
                type="button"
                onClick={() => handleApplyPreset(config.defaultWeeks)}
                className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-xs"
                title={`Установить стандартный срок (${config.defaultWeeks} нед.)`}
              >
                📅 Стандартный срок ({config.defaultWeeks} нед.)
              </button>
              <button
                type="button"
                onClick={handleSetStartToTuesday}
                className="rounded-md border border-border bg-panel px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted transition-colors shadow-xs"
                title="Выставить дату начала на текущий вторник"
              >
                🔄 Вторник этой недели
              </button>
            </div>
          </div>

          {/* Даты */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                С какого числа <span className="text-risk">*</span>
              </label>
              <input
                type="date"
                value={dateReceived}
                onChange={(e) => setDateReceived(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                До какого числа (срок) <span className="text-risk">*</span>
              </label>
              <input
                type="date"
                value={dateRemoved}
                onChange={(e) => setDateRemoved(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-medium text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring"
                required
              />
            </div>
          </div>

          {/* Примечание */}
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">
              Примечание (необязательно)
            </label>
            <TextField
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Например: продление, особые условия..."
              className="text-xs"
            />
          </div>

          {/* Кнопки действий */}
          <div className="mt-6 flex justify-end gap-2 border-t border-border pt-4">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isSaving}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSaving}
            >
              {isSaving ? "Сохранение..." : "Назначить"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
