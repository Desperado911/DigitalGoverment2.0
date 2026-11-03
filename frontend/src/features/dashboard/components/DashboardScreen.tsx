"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button } from "@/shared/components/Button";
import { DataTable } from "@/shared/components/DataTable";
import { FetchState } from "@/shared/components/FetchState";
import { Panel, PanelTitle } from "@/shared/components/Panel";
import { TextField } from "@/shared/components/TextField";
import { formatDate } from "@/shared/utils/format-date";

import { updateResident } from "@/features/residents/api/update-resident";
import { archiveResident, unarchiveResident } from "@/features/residents/api/archive-resident";
import { CreateResidentForm } from "@/features/residents/components/CreateResidentForm";
import { residentKeys } from "@/features/residents/queries";
import type { Resident } from "@/features/residents/schemas";
import { getDashboardSummary } from "../api/get-dashboard-summary";
import { createTechNote, deleteTechNote, listTechNotes, updateTechNote } from "../api/tech-notes";
import type { DashboardSummaryItem, TechNote } from "../schemas";

// ── Inline Notes Cell ─────────────────────────────────────────────────────────

function NotesCell({
  row,
  onSaved,
}: {
  row: DashboardSummaryItem;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(row.notes);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateResident(row.id, { notes: draft });
      onSaved();
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <div className="flex flex-col gap-1.5 min-w-[180px]">
        <TextField
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="text-xs"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(row.notes);
              setEditing(false);
            }
          }}
        />
        <div className="flex gap-1.5">
          <Button
            variant="secondary"
            className="px-2 py-0.5 text-xs"
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? "…" : "Сохранить"}
          </Button>
          <Button
            variant="ghost"
            className="px-2 py-0.5 text-xs"
            onClick={() => {
              setDraft(row.notes);
              setEditing(false);
            }}
          >
            Отмена
          </Button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      title={row.notes || "Нажмите для редактирования"}
      onClick={() => {
        setDraft(row.notes);
        setEditing(true);
      }}
      className="group flex items-start gap-1 text-left text-sm hover:text-primary"
    >
      <span className="line-clamp-2 max-w-[180px] whitespace-pre-wrap break-words">
        {row.notes || <span className="text-muted-foreground">—</span>}
      </span>
      <span className="mt-0.5 shrink-0 text-[10px] text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
        ✏
      </span>
    </button>
  );
}

// ── Archive Resident Row Cell ─────────────────────────────────────────────────

function ArchiveRowActions({
  resident,
  onUnarchived,
}: {
  resident: Resident;
  onUnarchived: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleUnarchive = async () => {
    setLoading(true);
    try {
      await unarchiveResident(resident.id);
      onUnarchived();
    } finally {
      setLoading(false);
      setConfirm(false);
    }
  };

  if (confirm) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-muted-foreground">Вернуть?</span>
        <Button
          variant="secondary"
          className="px-2 py-0.5 text-xs"
          disabled={loading}
          onClick={handleUnarchive}
        >
          {loading ? "…" : "Да"}
        </Button>
        <Button
          variant="ghost"
          className="px-2 py-0.5 text-xs"
          onClick={() => setConfirm(false)}
        >
          Нет
        </Button>
      </div>
    );
  }

  return (
    <Button
      variant="ghost"
      className="px-2 py-0.5 text-xs text-primary hover:text-primary"
      onClick={() => setConfirm(true)}
    >
      Вернуть из архива
    </Button>
  );
}

// ── Tech Note Item ────────────────────────────────────────────────────────────

function TechNoteItem({
  note,
  onRefresh,
}: {
  note: TechNote;
  onRefresh: () => void;
}) {
  const todayStr = new Date().toISOString().split("T")[0];
  const isCarryover = note.original_date && note.original_date < todayStr;
  const [toggling, setToggling] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleToggle = async () => {
    setToggling(true);
    try {
      await updateTechNote(note.id, { is_done: !note.is_done });
      onRefresh();
    } finally {
      setToggling(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteTechNote(note.id);
      onRefresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className={`rounded border p-3 text-sm transition-colors ${note.is_done
          ? "border-border/40 bg-muted/30 opacity-70"
          : "border-border bg-panel"
        }`}
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span className={`font-semibold ${note.is_done ? "line-through text-muted-foreground" : "text-foreground"}`}>
            {formatDate(note.date)}
          </span>
          {isCarryover && !note.is_done && (
            <span className="inline-flex items-center rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-600 dark:text-amber-400">
              от {formatDate(note.original_date!)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span>
            {note.created_by_name ? `Автор: ${note.created_by_name} · ` : ""}
            {new Date(note.created_at).toLocaleTimeString("ru-RU", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          <button
            type="button"
            title="Удалить запись"
            disabled={deleting}
            onClick={handleDelete}
            className="text-risk opacity-60 transition-opacity hover:opacity-100 disabled:cursor-not-allowed"
          >
            {deleting ? "…" : "✕"}
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5">
        <button
          type="button"
          title={note.is_done ? "Отметить невыполненным" : "Отметить выполненным"}
          disabled={toggling}
          onClick={handleToggle}
          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] transition-colors ${note.is_done
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-panel hover:border-primary"
            } disabled:cursor-not-allowed`}
        >
          {note.is_done ? "✓" : ""}
        </button>
        <p className={`whitespace-pre-wrap ${note.is_done ? "line-through text-muted-foreground" : "text-foreground"}`}>
          {note.text}
        </p>
      </div>
    </div>
  );
}

// ── Archive confirmation modal ────────────────────────────────────────────────

function ArchiveModal({
  residentName,
  onConfirm,
  onCancel,
  loading,
}: {
  residentName: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="mx-4 w-full max-w-md rounded-xl border border-border bg-panel max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="mb-3 text-base font-semibold text-foreground">Отправить в архив</h3>
        <p className="mb-5 text-sm text-muted-foreground">
          Отправить резидента <span className="font-semibold text-foreground">«{residentName}»</span> в
          архив? Он пропадёт из списка резидентов, но все данные сохранятся, его
          можно вернуть из архива.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" className="px-4 py-2 text-sm" onClick={onCancel} disabled={loading}>
            Отмена
          </Button>
          <Button
            variant="secondary"
            className="px-4 py-2 text-sm bg-amber-600 text-white hover:bg-amber-700"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Архивирование…" : "В архив"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── DashboardScreen ───────────────────────────────────────────────────────────

export function DashboardScreen() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"residents" | "tech">("residents");
  const [residentsView, setResidentsView] = useState<"active" | "archive">("active");
  const [residentSearch, setResidentSearch] = useState("");
  const [isCreatingResident, setIsCreatingResident] = useState(false);

  // Archive modal state
  const [archiveTarget, setArchiveTarget] = useState<DashboardSummaryItem | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);

  // Summary Query (active residents only — backend filters out archived)
  const summaryQuery = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: getDashboardSummary,
  });

  // Archived residents list (only loaded when archive view is open)
  const archivedQuery = useQuery({
    queryKey: residentKeys.archivedList(),
    queryFn: async () => {
      const { listArchivedResidents } = await import("@/features/residents/api/residents");
      return listArchivedResidents();
    },
    enabled: residentsView === "archive",
  });

  // Tech Notes Query
  const techNotesQuery = useQuery({
    queryKey: ["tech-notes"],
    queryFn: listTechNotes,
  });

  // Form State for Tech Note
  const todayStr = new Date().toISOString().split("T")[0];
  const [noteDate, setNoteDate] = useState(todayStr);
  const [noteText, setNoteText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const createNoteMutation = useMutation({
    mutationFn: () => createTechNote({ date: noteDate, text: noteText.trim() }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tech-notes"] });
      setNoteText("");
      setFormError(null);
    },
  });

  const handleAddTechNote = (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) {
      setFormError("Введите текст записи.");
      return;
    }
    setFormError(null);
    createNoteMutation.mutate();
  };

  const refreshSummary = () =>
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });

  const refreshArchived = () =>
    queryClient.invalidateQueries({ queryKey: residentKeys.archivedList() });

  const refreshNotes = () =>
    queryClient.invalidateQueries({ queryKey: ["tech-notes"] });

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    setArchiveLoading(true);
    try {
      await archiveResident(archiveTarget.id);
      refreshSummary();
      refreshArchived();
      setArchiveTarget(null);
    } finally {
      setArchiveLoading(false);
    }
  };

  const searchTerm = residentSearch.trim().toLowerCase();
  const matchesResident = (row: { full_name: string }) => row.full_name.toLowerCase().includes(searchTerm);
  const residentCount = summaryQuery.data?.length ?? 0;
  const techNotesCount = techNotesQuery.data?.length ?? 0;

  return (
    <div className="dashboard-screen flex flex-col gap-3 md:gap-6">
      {/* Archive Confirmation Modal */}
      {archiveTarget ? (
        <ArchiveModal
          residentName={archiveTarget.full_name}
          onConfirm={handleArchiveConfirm}
          onCancel={() => setArchiveTarget(null)}
          loading={archiveLoading}
        />
      ) : null}

      {/* Top Tile Buttons */}
      <div className="dashboard-tabs grid grid-cols-2 gap-4">
        <button
          type="button"
          aria-pressed={activeTab === "residents"}
          onClick={() => setActiveTab("residents")}
          className={`flex flex-col gap-1.5 rounded-lg border p-5 text-left transition-all hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeTab === "residents"
              ? "border-primary bg-primary/5 shadow-sm"
              : "border-border bg-panel hover:bg-muted/50"
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold text-foreground">
              Резиденты
            </span>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
              {summaryQuery.isPending ? "..." : residentCount}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Сводная таблица резидентов, активных заданий и примечаний
          </p>
        </button>

        <button
          type="button"
          aria-pressed={activeTab === "tech"}
          onClick={() => setActiveTab("tech")}
          className={`flex flex-col gap-1.5 rounded-lg border p-5 text-left transition-all hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeTab === "tech"
              ? "border-primary bg-primary/5 shadow-sm"
              : "border-border bg-panel hover:bg-muted/50"
            }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold text-foreground">
              <span className="md:hidden">Журнал смены</span><span className="hidden md:inline">Тех. информация</span>
            </span>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
              {techNotesQuery.isPending ? "..." : techNotesCount}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Журнал передачи смены и оперативные заметки
          </p>
        </button>
      </div>

      {/* Active Tab Content */}
      {activeTab === "residents" ? (
        <Panel className="resident-panel">
          {/* Panel header with active/archive toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <PanelTitle>Резиденты</PanelTitle>
              <p className="mt-1 hidden text-xs text-muted-foreground md:block">
                {residentsView === "active"
                  ? "Сводка по последним заданиям, функциям и заметкам каждого резидента. Нажмите на ячейку «Примечание» для редактирования."
                  : "Архивные резиденты. Данные сохранены, резидента можно вернуть в активный список."}
              </p>
            </div>

          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <input
            type="search"
            aria-label="Поиск по имени резидента"
            placeholder="Поиск по имени резидента"
            value={residentSearch}
            onChange={(event) => setResidentSearch(event.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm sm:max-w-sm"
          />
            <div className="flex w-full items-center justify-between gap-1 md:ml-auto md:w-auto md:justify-end md:gap-2">
              {/* Active/Archive toggle */}
              <div className="flex rounded-lg border border-border text-xs font-medium overflow-hidden">
                <button
                  type="button"
                  onClick={() => setResidentsView("active")}
                  className={`px-3 py-1.5 transition-colors ${residentsView === "active"
                      ? "bg-primary text-primary-foreground"
                      : "bg-panel text-muted-foreground hover:bg-muted/50"
                    }`}
                >
                  Активные
                </button>
                <button
                  type="button"
                  onClick={() => setResidentsView("archive")}
                  className={`px-3 py-1.5 transition-colors border-l border-border ${residentsView === "archive"
                      ? "bg-primary text-primary-foreground"
                      : "bg-panel text-muted-foreground hover:bg-muted/50"
                    }`}
                >
                  Архив
                </button>
              </div>

              {residentsView === "active" && !isCreatingResident ? (
                <div className="flex items-center gap-2">
                  <Link
                    href="/functions"
                    className="hidden items-center rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors md:inline-flex"
                  >
                    ⚙️ Функцийные
                  </Link>
                  <Button
                    variant="secondary"
                    className="px-3 py-1.5 text-xs font-medium"
                    onClick={() => setIsCreatingResident(true)}
                  >
                    + Добавить<span className="hidden md:inline"> резидента</span>
                  </Button>
                </div>
              ) : null}
            </div>
          </div>

          {/* Create resident form */}
          {isCreatingResident && residentsView === "active" ? (
            <div className="mt-4">
              <CreateResidentForm
                onSuccess={() => {
                  refreshSummary();
                  setIsCreatingResident(false);
                }}
                onCancel={() => setIsCreatingResident(false)}
              />
            </div>
          ) : null}



          {/* Active residents table */}
          {residentsView === "active" ? (
            <div className="mt-4 overflow-x-auto [&_tbody_tr]:h-16 [&_td]:align-middle">
              <FetchState
                isPending={summaryQuery.isPending}
                error={summaryQuery.error}
              >
                <DataTable<DashboardSummaryItem>
                  columns={[
                    {
                      key: "full_name",
                      header: "Резидент",
                      cell: (row) => (
                        <Link
                          href={`/residents/${row.id}`}
                          title={row.full_name}
                          className="line-clamp-2 font-medium text-primary underline-offset-2 hover:underline"
                        >
                          {row.full_name}
                        </Link>
                      ),
                    },
                    {
                      key: "admission_date",
                      className: "whitespace-nowrap tabular-nums",
                      header: "Дата поступления",
                      cell: (row) => formatDate(row.admission_date),
                    },
                    {
                      key: "latest_task_title",
                      header: "Задание",
                      cell: (row) => <span className="line-clamp-2" title={row.latest_task_title ?? undefined}>{row.latest_task_title ?? "—"}</span>,
                    },
                    {
                      key: "latest_task_date",
                      className: "whitespace-nowrap tabular-nums",
                      header: "Дата выдачи",
                      cell: (row) =>
                        row.latest_task_date
                          ? formatDate(row.latest_task_date)
                          : "—",
                    },
                    {
                      key: "function",
                      header: "Функция",
                      cell: (row) => {
                        if (!row.function) {
                          return (
                            <Link
                              href="/functions"
                              className="text-xs text-muted-foreground hover:text-primary transition-colors underline-offset-2 hover:underline"
                              title="Назначить функцию"
                            >
                              — <span className="text-[11px] text-primary/80 ml-0.5">(+ назначить)</span>
                            </Link>
                          );
                        }
                        const funcs = row.function.split(", ");
                        return (
                          <div className="flex items-center gap-1.5">
                            <div className="flex flex-col items-start gap-1 whitespace-nowrap">
                              {funcs.map((f, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center rounded-sm bg-muted px-2 py-0.5 text-xs font-semibold text-foreground border border-border/50"
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                            <Link
                              href="/functions"
                              className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10 transition-colors"
                              title="Сменить функцию в разделе Функцийные"
                            >
                              Сменить
                            </Link>
                          </div>
                        );
                      },
                    },
                    {
                      key: "function_period",
                      header: "Период функции",
                      cell: (row) => {
                        if (!row.function_period) return <span className="text-muted-foreground">—</span>;
                        const periods = row.function_period.split("; ");
                        return (
                          <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                            {periods.map((p, i) => (
                              <span key={i} className="whitespace-nowrap">{p}</span>
                            ))}
                          </div>
                        );
                      },
                    },
                    {
                      key: "notes",
                      header: "Примечание",
                      cell: (row) => (
                        <NotesCell row={row} onSaved={refreshSummary} />
                      ),
                    },
                    {
                      key: "id",
                      header: "",
                      cell: (row) => (
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(row)}
                          className="whitespace-nowrap text-xs text-muted-foreground hover:text-amber-600 transition-colors"
                          title="Отправить в архив"
                        >
                          В архив
                        </button>
                      ),
                    },
                  ]}
                  mobileSummary={(row) => (
                    <>
                      <span className="min-w-0 flex-1 truncate font-semibold">{row.full_name}</span>
                      <span className="max-w-[44%] truncate text-xs text-muted-foreground">{row.function ?? row.latest_task_title}</span>
                    </>
                  )}
                  rows={(summaryQuery.data ?? []).filter(matchesResident)}
                  getRowId={(row) => row.id}
                  empty={searchTerm ? "Резиденты не найдены." : "Резиденты отсутствуют."}
                />
              </FetchState>
            </div>
          ) : (
            /* Archived residents table */
            <div className="mt-4 overflow-x-auto [&_tbody_tr]:h-16 [&_td]:align-middle">
              <FetchState
                isPending={archivedQuery.isPending}
                error={archivedQuery.error}
              >
                <DataTable<Resident>
                  columns={[
                    {
                      key: "full_name",
                      header: "Резидент",
                      cell: (row) => (
                        <Link
                          href={`/residents/${row.id}`}
                          title={row.full_name}
                          className="line-clamp-2 font-medium text-primary underline-offset-2 hover:underline"
                        >
                          {row.full_name}
                        </Link>
                      ),
                    },
                    {
                      key: "admission_date",
                      className: "whitespace-nowrap tabular-nums",
                      header: "Дата поступления",
                      cell: (row) => formatDate(row.admission_date),
                    },
                    {
                      key: "archived_at",
                      className: "whitespace-nowrap tabular-nums",
                      header: "Дата архивирования",
                      cell: (row) =>
                        row.archived_at
                          ? formatDate(row.archived_at.slice(0, 10))
                          : "—",
                    },
                    {
                      key: "id",
                      header: "",
                      cell: (row) => (
                        <ArchiveRowActions
                          resident={row}
                          onUnarchived={() => {
                            refreshSummary();
                            refreshArchived();
                          }}
                        />
                      ),
                    },
                  ]}
                  mobileSummary={(row) => <span className="min-w-0 flex-1 truncate font-semibold">{row.full_name}</span>}
                  rows={(archivedQuery.data ?? []).filter(matchesResident)}
                  getRowId={(row) => row.id}
                  empty={searchTerm ? "Резиденты не найдены." : "Архив пуст."}
                />
              </FetchState>
            </div>
          )}
        </Panel>
      ) : (
        <Panel>
          <PanelTitle>Тех. информация — Журнал передачи смены</PanelTitle>

          {/* Form for adding new tech note */}
          <form
            onSubmit={handleAddTechNote}
            className="mt-4 flex flex-col gap-3 rounded border border-border bg-muted/20 p-4"
          >
            <h4 className="text-sm font-semibold">Новая запись смены</h4>

            {formError ? (
              <p className="text-xs text-risk" role="alert">
                {formError}
              </p>
            ) : null}

            {createNoteMutation.error ? (
              <p className="text-xs text-risk" role="alert">
                {createNoteMutation.error.message}
              </p>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="w-full sm:w-48">
                <label
                  htmlFor="tech_note_date"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Дата
                </label>
                <TextField
                  id="tech_note_date"
                  type="date"
                  value={noteDate}
                  onChange={(e) => setNoteDate(e.target.value)}
                />
              </div>

              <div className="flex-1">
                <label
                  htmlFor="tech_note_text"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Текст записи
                </label>
                <textarea
                  id="tech_note_text"
                  rows={2}
                  className="w-full rounded border border-border bg-panel px-3 py-2 text-sm text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  placeholder="Добавьте важную информацию по смене…"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                variant="secondary"
                className="px-3 py-1.5 text-xs font-medium"
                disabled={createNoteMutation.isPending}
              >
                {createNoteMutation.isPending ? "Сохранение…" : "Добавить запись"}
              </Button>
            </div>
          </form>

          {/* Tech notes checklist */}
          <div className="mt-6">
            <FetchState
              isPending={techNotesQuery.isPending}
              error={techNotesQuery.error}
            >
              {techNotesQuery.data && techNotesQuery.data.length > 0 ? (
                <div className="flex flex-col gap-3">
                  {techNotesQuery.data.map((note: TechNote) => (
                    <TechNoteItem
                      key={note.id}
                      note={note}
                      onRefresh={refreshNotes}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Записей в журнале передачи смены пока нет.
                </p>
              )}
            </FetchState>
          </div>
        </Panel>
      )}
    </div>
  );
}
