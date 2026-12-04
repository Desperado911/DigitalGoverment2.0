"use client";

import { useMutation } from "@tanstack/react-query";
import { Button } from "@/shared/components/Button";
import { PrintSheet } from "@/shared/components/PrintSheet";
import { getTaskPrintSheet, type TaskPrintSheet } from "../api/task-print-sheet";

function paperDate(value: string): string {
  return value.split("-").reverse().join(".");
}

function TaskSheet({ data }: { data: TaskPrintSheet }) {
  return <div className="task-print-document">
    <p className="task-print-name">Имя: <strong>{data.resident_name}</strong></p>
    <h1>Реабилитационные задания</h1>
    <table className="task-print-table">
      <colgroup><col style={{ width: "6%" }} /><col style={{ width: "31%" }} /><col style={{ width: "15%" }} /><col style={{ width: "15%" }} /><col style={{ width: "33%" }} /></colgroup>
      <thead><tr><th scope="col">№</th><th scope="col">Название задания</th><th scope="col">Дата выдачи</th><th scope="col">Дата сдачи</th><th scope="col">Примечания по заданию</th></tr></thead>
      <tbody>{data.tasks.map((task, index) => {
        const records = [...task.records].sort((a, b) => (a.accepted_date ?? a.created_at).localeCompare(b.accepted_date ?? b.created_at) || a.id - b.id);
        const dates = [...new Set(records.filter(record => record.status !== "rejected" && record.accepted_date).map(record => record.accepted_date!))];
        const notes = records.map(record => record.comment.trim()).filter(Boolean);
        return <tr key={task.id}><td>{index + 1}</td><td>{task.title}</td><td>{paperDate(task.issue_date)}</td><td>{dates.map(date => <div key={date}>{paperDate(date)}</div>)}</td><td>{notes.map((note, noteIndex) => <p key={noteIndex}>{note}</p>)}</td></tr>;
      })}</tbody>
    </table>
  </div>;
}

export function TaskPrintButton({ residentId, disabled }: { residentId: number; disabled: boolean }) {
  const sheet = useMutation({ mutationFn: () => getTaskPrintSheet(residentId) });
  return <>
    <Button variant="secondary" disabled={disabled || sheet.isPending} onClick={() => sheet.mutate()}>
      {sheet.isPending ? "Подготовка листа…" : "Распечатать задания"}
    </Button>
    {sheet.error && <p role="alert" className="w-full text-sm text-risk">{sheet.error.message}</p>}
    {sheet.data && <section aria-label="Предпросмотр листа заданий" className="mt-3 w-full rounded-2xl border border-border bg-muted/30 p-3 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div><h3 className="font-semibold">Лист заданий · А4</h3><p className="mt-1 text-xs text-muted-foreground">Все задания, включая сданные. Даты и примечания из журнала принятия.</p></div>
        <div className="flex gap-2"><Button disabled={!sheet.data.tasks.length} onClick={() => window.print()}>Печать / Сохранить PDF</Button><Button variant="ghost" onClick={() => sheet.reset()}>Закрыть</Button></div>
      </div>
      {sheet.data.tasks.length ? <>
        <div className="overflow-auto rounded-xl border border-border bg-white p-4 sm:p-8"><TaskSheet data={sheet.data} /></div>
        <PrintSheet><TaskSheet data={sheet.data} /></PrintSheet>
      </> : <p className="text-sm text-muted-foreground">У резидента пока нет заданий для печати.</p>}
    </section>}
  </>;
}
