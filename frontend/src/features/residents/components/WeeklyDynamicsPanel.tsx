"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/shared/components/Button";
import { FetchState } from "@/shared/components/FetchState";
import { Panel } from "@/shared/components/Panel";
import { PrintSheet } from "@/shared/components/PrintSheet";
import { localDate, monday, addDays } from "@/shared/utils/calendar-date";
import { formatDate } from "@/shared/utils/format-date";
import { listWeekly, saveWeekly, deleteWeekly, type WeeklyRecord } from "../api/weekly-dynamics";

const fieldClass = "w-full border border-border bg-panel px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";
const empty = (week = monday(localDate())) => ({ week_start: week, condition: "", call_report: "", note: "" });

export function WeeklyDynamicsPanel({ residentId, residentName }: { residentId: number; residentName: string }) {
  const client = useQueryClient();
  const records = useQuery({ queryKey: ["weekly-dynamics", residentId], queryFn: () => listWeekly(residentId) });
  const [editing, setEditing] = useState(false);
  const [id, setId] = useState<number>();
  const [form, setForm] = useState(empty);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [notice, setNotice] = useState("");
  const invalidPeriod = Boolean(start && end && start > end);
  const rows = (records.data ?? []).filter(row => (!start || row.week_end >= start) && (!end || row.week_start <= end));
  const mutation = useMutation({
    mutationFn: () => saveWeekly({ ...form, resident: residentId }, id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["weekly-dynamics", residentId] });
      setEditing(false); setNotice("Запись сохранена.");
    },
  });
  const removal = useMutation({
    mutationFn: deleteWeekly,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["weekly-dynamics", residentId] });
      setNotice("Запись удалена.");
    },
  });
  function edit(record?: WeeklyRecord, week = monday(localDate())) {
    const found = record ?? records.data?.find(row => row.week_start === week);
    setId(found?.id);
    setForm(found ? { week_start: found.week_start, condition: found.condition, call_report: found.call_report, note: found.note } : empty(week));
    mutation.reset(); removal.reset(); setNotice(""); setEditing(true);
  }
  const periodLabel = start || end ? `${start ? formatDate(start) : "начало истории"} — ${end ? formatDate(end) : "последняя запись"}` : "Весь период";
  const table = (print = false) => (
    <table className="weekly-table w-full border-collapse text-left text-sm">
      <thead><tr>
        <th scope="col">Период недели</th><th scope="col">Состояние резидента за неделю</th>
        <th scope="col">Отчёт по звонку</th><th scope="col">Примечание</th>
        {!print && <th scope="col">Действия</th>}
      </tr></thead>
      <tbody>{rows.map(row => <tr key={row.id}>
        <td className="whitespace-nowrap">{formatDate(row.week_start)}<br />— {formatDate(row.week_end)}</td>
        <td>{row.condition || "—"}</td><td>{row.call_report || "—"}</td><td>{row.note || "—"}</td>
        {!print && <td><div className="flex flex-wrap gap-1">
          <Button variant="secondary" onClick={() => edit(row)} disabled={mutation.isPending || removal.isPending}>Изменить</Button>
          <Button variant="ghost" disabled={mutation.isPending || removal.isPending} onClick={() => {
            if (window.confirm(`Удалить запись за ${formatDate(row.week_start)} — ${formatDate(row.week_end)}?`)) removal.mutate(row.id);
          }}>Удалить</Button>
        </div></td>}
      </tr>)}</tbody>
    </table>
  );
  return <Panel>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-semibold">Недельная динамика</h2><p className="mt-1 text-sm text-muted-foreground">Состояние за неделю, звонок и поддержка. Заполняется вручную.</p></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => window.print()} disabled={!rows.length || invalidPeriod || records.isFetching || editing}>Распечатать</Button>
        <Button onClick={() => edit()} disabled={!records.isSuccess || editing || removal.isPending}>Добавить неделю</Button>
      </div>
    </div>
    <div className="my-4 flex flex-wrap items-end gap-3">
      <label className="text-sm">Период с<input className={`${fieldClass} mt-1`} type="date" value={start} onChange={e => setStart(e.target.value)} /></label>
      <label className="text-sm">По<input className={`${fieldClass} mt-1`} type="date" value={end} onChange={e => setEnd(e.target.value)} /></label>
      <Button variant="ghost" onClick={() => { setStart(""); setEnd(""); }}>Весь период</Button>
      <span className="py-2 text-sm text-muted-foreground">Записей: {rows.length}</span>
    </div>
    {invalidPeriod && <p role="alert" className="mb-3 text-risk">Начало периода должно быть не позже окончания.</p>}
    {notice && <p role="status" className="my-3 text-sm">{notice}</p>}
    {removal.error && <p role="alert" className="my-3 text-risk">{removal.error.message}</p>}
    {editing && <form className="my-4 grid gap-4 border border-border bg-muted/40 p-4" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Начало недели (понедельник)<input className={`${fieldClass} mt-1`} type="date" required disabled={mutation.isPending} value={form.week_start} onChange={e => {
          if (!e.target.value) return;
          const week = monday(e.target.value);
          const found = records.data?.find(row => row.week_start === week);
          if (found) edit(found); else { setId(undefined); setForm({ ...empty(week) }); mutation.reset(); }
        }} /></label>
        <p className="py-2 text-sm">{formatDate(form.week_start)} — {formatDate(addDays(form.week_start, 6))}{id ? " · Редактирование записи" : " · Новая запись"}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">{([
        ["condition", "Состояние резидента за неделю", "Что изменилось за неделю"],
        ["call_report", "Отчёт по звонку", "Кратко, обычно 3–4 слова"],
        ["note", "Примечание", "Мотивация, поддержка и другие замечания"],
      ] as const).map(([key, label, hint]) => <label key={key} className="text-sm">{label}<textarea className={`${fieldClass} mt-1 min-h-28 resize-y`} value={form[key]} placeholder={hint} disabled={mutation.isPending} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}</div>
      {mutation.error && <p role="alert" className="text-sm text-risk">{mutation.error.message}</p>}
      <div className="flex gap-2"><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Сохранение…" : "Сохранить"}</Button><Button variant="secondary" disabled={mutation.isPending} onClick={() => setEditing(false)}>Отмена</Button></div>
    </form>}
    <FetchState isPending={records.isPending} error={records.error}>
      {rows.length ? <div className="overflow-x-auto">{table()}</div> : <p className="py-8 text-sm text-muted-foreground">За выбранный период записей нет.</p>}
    </FetchState>
    <PrintSheet><p>Имя: <strong>{residentName}</strong></p><h1>Состояние недельной динамики резидента</h1><p>{periodLabel}</p>{table(true)}</PrintSheet>
  </Panel>;
}
