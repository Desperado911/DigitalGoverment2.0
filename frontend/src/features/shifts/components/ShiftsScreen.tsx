"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useState } from "react";
import { Button } from "@/shared/components/Button";
import { Panel } from "@/shared/components/Panel";
import { FetchState } from "@/shared/components/FetchState";
import { PrintSheet } from "@/shared/components/PrintSheet";
import { addDays, localDate } from "@/shared/utils/calendar-date";
import { formatDate } from "@/shared/utils/format-date";
import { getSchedule, leaveMember, listMembers, saveMember, saveMonth, setDuty, setException, type MemberInput, type ShiftMember } from "../api/shifts";

const shifts = [1, 2, 3];
const field = "mt-1 block w-full border border-border bg-panel p-2 text-sm focus-visible:outline-2 focus-visible:outline-ring";
const activeOn = (member: ShiftMember, day: string) => member.start_date <= day && (!member.end_date || member.end_date >= day);
const normalizeName = (name: string) => name.trim().toLocaleLowerCase("ru-RU").replaceAll("ё", "е").replace(/\s+/g, " ");
const monthTitle = (month: string) => new Date(`${month}-01T12:00:00Z`).toLocaleDateString("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });

export function ShiftsScreen() {
  const client = useQueryClient();
  const today = localDate();
  const tomorrow = addDays(today, 1);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [tab, setTab] = useState<"schedule" | "members">("schedule");
  const [notice, setNotice] = useState("");
  const [cell, setCell] = useState<{ date: string; member: ShiftMember } | null>(null);
  const [rosterDate, setRosterDate] = useState(today);
  const [editing, setEditing] = useState(false);
  const [memberId, setMemberId] = useState<number>();
  const [restoring, setRestoring] = useState(false);
  const [form, setForm] = useState<MemberInput>({ full_name: "", role: "волонтер", is_lead: false, shift: 1, start_date: today });
  const schedule = useQuery({ queryKey: ["shifts", "schedule", month], queryFn: () => getSchedule(month) });
  const current = useQuery({ queryKey: ["shifts", "schedule", today.slice(0, 7)], queryFn: () => getSchedule(today.slice(0, 7)) });
  const next = useQuery({ queryKey: ["shifts", "schedule", tomorrow.slice(0, 7)], queryFn: () => getSchedule(tomorrow.slice(0, 7)) });
  const members = useQuery({ queryKey: ["shifts", "members"], queryFn: listMembers });
  const refresh = () => client.invalidateQueries({ queryKey: ["shifts"] });
  const change = useMutation({
    mutationFn: async (action: { kind: "day"; date: string; shift: number | null } | { kind: "exception"; date: string; member: number; on_duty: boolean | null } | { kind: "month" }) => {
      if (action.kind === "day") await setDuty(action.date, action.shift);
      else if (action.kind === "exception") await setException(action.date, action.member, action.on_duty);
      else await saveMonth(month);
    },
    onSuccess: async (_, action) => {
      await refresh(); setCell(null);
      setNotice(action.kind === "month" ? "График месяца сохранён. Ручные изменения сохранены." : "Изменение сохранено.");
    },
    onMutate: () => setNotice(""),
  });
  const memberSave = useMutation({
    mutationFn: () => saveMember(form, memberId, restoring),
    onSuccess: async () => { await refresh(); setEditing(false); setNotice("Состав и график обновлены. История дежурств сохранена."); },
  });
  const leaving = useMutation({
    mutationFn: (member: ShiftMember) => leaveMember(member.id, rosterDate),
    onSuccess: async () => { await refresh(); setNotice("Участник убран из состава с выбранной даты. История сохранена."); },
  });
  const busy = change.isPending || memberSave.isPending || leaving.isPending;
  const error = change.error ?? memberSave.error ?? leaving.error;
  function editMember(member?: ShiftMember, restore = false) {
    memberSave.reset(); leaving.reset(); setNotice(""); setMemberId(member?.id);
    setRestoring(restore);
    setForm({ full_name: member?.full_name ?? "", role: member?.role ?? "волонтер", is_lead: restore ? false : member?.is_lead ?? false, shift: member?.shift ?? 1, start_date: rosterDate });
    setEditing(true);
  }
  function moveMonth(amount: number) {
    const date = new Date(`${month}-01T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + amount);
    const value = date.toISOString().slice(0, 7);
    if (value >= "1900-01" && value <= "9998-12") { setMonth(value); setCell(null); setNotice(""); change.reset(); }
  }
  const data = schedule.data;
  const matchingMembers = [...new Map(
    members.data?.filter(member => normalizeName(member.full_name) === normalizeName(form.full_name))
      .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.id - b.id)
      .map(member => [member.member_key, member]),
  ).values()];
  const duplicateName = !memberId && matchingMembers.length > 0 && !form.allow_same_name;
  const exceptionMap = new Map(data?.exceptions.map(item => [`${item.member_id}:${item.date}`, item.on_duty]));
  const scheduleTable = (print = false) => <table className="duty-table">
    <caption>{print ? "Серый фон и «Д» — дежурство. «×» — снят с дежурства разово." : "Д — дежурство · × — разовая отмена · Нажмите ячейку, чтобы изменить дежурство"}</caption>
    <thead><tr>
      <th scope="col" className="w-8 p-2">№</th><th scope="col" className="member-name">ФИО</th><th scope="col" className={print ? "w-20" : "member-role px-2"}>Должность</th>
      {data?.days.map(day => <th scope="col" key={day.date} data-today={day.date === today || undefined} className="duty-date text-center">
        <span className={day.date === today ? "font-bold underline" : ""}>{Number(day.date.slice(-2))}</span>
        <span className="block text-[10px] font-normal">{new Date(`${day.date}T12:00:00Z`).toLocaleDateString("ru-RU", { weekday: "short", timeZone: "UTC" })}</span>
        {!print && <select aria-label={`Дежурная смена ${formatDate(day.date)}`} className="duty-select" value={day.shift ?? ""} disabled={busy} onChange={e => change.mutate({ kind: "day", date: day.date, shift: e.target.value ? Number(e.target.value) : null })}>
          <option value="">—</option>{shifts.map(shift => <option key={shift} value={shift}>{shift}</option>)}
        </select>}
      </th>)}
    </tr></thead>
    <tbody>{shifts.map(shift => renderShiftRows(shift, print))}</tbody>
  </table>;
  function renderShiftRows(shift: number, print: boolean) {
    const roster = data?.rows.filter(member => member.shift === shift) ?? [];
    return <Fragment key={shift}>
      <tr><th colSpan={(data?.days.length ?? 0) + 3} scope="rowgroup" className="duty-group bg-muted px-2 text-left">Смена {shift}<span className="duty-group-count">{roster.length} чел.</span></th></tr>
      {!roster.length && <tr><td colSpan={(data?.days.length ?? 0) + 3} className="p-3 text-muted-foreground">В этом месяце участников нет</td></tr>}
      {roster.map(member => <tr key={member.member_key}>
        <td className="px-2 text-center">{(data?.rows.findIndex(row => row.member_key === member.member_key) ?? 0) + 1}</td><th scope="row" className="member-name font-medium">{member.full_name}</th><td className="px-2">{member.role}</td>
        {data?.days.map(day => {
          const period = member.periods.findLast(item => activeOn(item, day.date));
          const active = Boolean(period);
          const exception = period ? exceptionMap.get(`${period.id}:${day.date}`) : undefined;
          const duty = active && (exception ?? day.shift === period?.shift);
          const symbol = !active ? "—" : duty ? "Д" : exception === false ? "×" : "";
          return <td key={day.date} className={!active ? "duty-unavailable" : duty ? "duty-active" : "duty-inactive"}>
            {print ? symbol : <button type="button" className="duty-cell" aria-pressed={duty} disabled={!active || busy} aria-label={`${member.full_name}, ${formatDate(day.date)}: ${!active ? "не в составе" : duty ? `дежурит, смена ${period?.shift}` : "не дежурит"}`} onClick={() => { if (period) { change.reset(); setCell({ date: day.date, member: period }); setNotice(""); } }}>{symbol}</button>}
          </td>;
        })}
      </tr>)}
    </Fragment>;
  }
  const currentShift = current.data?.days.find(day => day.date === today)?.shift;
  const tomorrowShift = next.data?.days.find(day => day.date === tomorrow)?.shift;
  return <div className="shifts-screen flex flex-col gap-3">
    <div className="shifts-heading"><p className="shifts-eyebrow">Команда и дежурства</p><h1 className="text-xl font-semibold">Смены</h1><p className="text-xs text-muted-foreground">Три смены · двое суток дежурства, четверо суток отдыха</p></div>
    <div className="shifts-summary flex flex-wrap gap-x-4 gap-y-1">
      {[["Сегодня", today, currentShift], ["Завтра", tomorrow, tomorrowShift]].map(([label, day, shift]) => <p key={String(label)} className="shift-summary-item text-xs"><span className="text-muted-foreground">{label}, {formatDate(String(day))}</span><strong className="font-semibold">{shift === undefined ? "Загрузка…" : shift === null ? "Смена не назначена" : `Смена ${shift}`}</strong></p>)}
    </div>
    <div className="shift-view-switch flex gap-1.5" role="group" aria-label="Представление смен"><Button variant={tab === "schedule" ? "primary" : "secondary"} aria-pressed={tab === "schedule"} onClick={() => { setTab("schedule"); setCell(null); }}>График дежурств</Button><Button variant={tab === "members" ? "primary" : "secondary"} aria-pressed={tab === "members"} onClick={() => { setTab("members"); setCell(null); }}>Состав смен</Button></div>
    {(current.error || next.error) && <p role="alert" className="text-sm text-risk">Не удалось загрузить текущие дежурства. Обновите страницу.</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {error && <p role="alert" className="text-sm text-risk">{error.message}</p>}
    {tab === "schedule" ? <>
      <div className="schedule-toolbar flex flex-wrap items-end justify-between gap-2">
        <div className="flex items-end gap-2"><Button variant="secondary" aria-label="Предыдущий месяц" disabled={busy} onClick={() => moveMonth(-1)}>←</Button><label className="text-sm">Месяц<input className={field} type="month" min="1900-01" max="9998-12" value={month} disabled={busy} onChange={e => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) { setMonth(e.target.value); setCell(null); setNotice(""); change.reset(); } }} /></label><Button variant="secondary" aria-label="Следующий месяц" disabled={busy} onClick={() => moveMonth(1)}>→</Button></div>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={!data || schedule.isFetching || busy} onClick={() => window.print()}>Распечатать</Button><Button disabled={!data || schedule.isFetching || busy} onClick={() => change.mutate({ kind: "month" })}>{change.isPending ? "Сохранение…" : "Сохранить график месяца"}</Button></div>
      </div>
      
      {cell && <Panel><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{cell.member.full_name} · {formatDate(cell.date)}</h2><p className="mt-1 text-sm text-muted-foreground">Разовая замена, постоянный состав смены сохраняется.</p></div><Button variant="ghost" disabled={busy} onClick={() => setCell(null)}>Закрыть</Button></div><div className="mt-3 flex flex-wrap gap-2">{([
        [true, "Назначить дежурство"], [false, "Снять с дежурства"], [null, "По графику смены"],
      ] as const).map(([on_duty, label]) => <Button variant="secondary" key={label} disabled={busy} onClick={() => change.mutate({ kind: "exception", date: cell.date, member: cell.member.id, on_duty })}>{label}</Button>)}</div></Panel>}
      <FetchState isPending={schedule.isPending} error={schedule.error}>
        {data && <div className="duty-scroll overflow-auto border-l border-t border-border" tabIndex={0} role="region" aria-label={`График дежурств, ${monthTitle(month)}`}>{scheduleTable()}</div>}
      </FetchState>
      {data && <PrintSheet landscape><h1>График дежурств смен</h1><p>{monthTitle(month)}</p>{scheduleTable(true)}</PrintSheet>}
    </> : <>
      <div className="flex flex-wrap items-end justify-between gap-3"><label className="text-sm">Состав на дату<input className={field} type="date" value={rosterDate} disabled={editing || busy} onChange={e => { if (e.target.value) { setRosterDate(e.target.value); setNotice(""); } }} /></label><Button disabled={!members.isSuccess || editing || busy} onClick={() => editMember()}>Добавить участника</Button></div>
      <p className="text-sm text-muted-foreground">Выберите дату, с которой действует изменение. Уход и перевод сохраняют прежний состав в истории.</p>
      {editing && <Panel><form onSubmit={e => { e.preventDefault(); memberSave.mutate(); }} className="grid gap-4">
        <h2 className="font-semibold">{restoring ? "Восстановить участника" : memberId ? "Редактировать участника" : "Новый участник"}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">ФИО<input className={field} autoFocus required maxLength={255} value={form.full_name} disabled={busy} onChange={e => setForm({ ...form, full_name: e.target.value, allow_same_name: false })} /></label>
          <label className="text-sm">Должность<input className={field} list="shift-roles" required maxLength={100} value={form.role} disabled={busy} onChange={e => setForm({ ...form, role: e.target.value })} /><datalist id="shift-roles"><option value="консультант" /><option value="интерн" /><option value="волонтер" /></datalist></label>
          <label className="text-sm">Смена<select className={field} value={form.shift} disabled={busy} onChange={e => setForm({ ...form, shift: Number(e.target.value) })}>{shifts.map(shift => <option key={shift} value={shift}>Смена {shift}</option>)}</select></label>
          <label className="text-sm">Действует с<input className={field} type="date" required value={form.start_date} disabled={busy} onChange={e => setForm({ ...form, start_date: e.target.value })} /></label>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_lead} disabled={busy} onChange={e => setForm({ ...form, is_lead: e.target.checked })} />Первым в списке смены</label>
        {!memberId && matchingMembers.length > 0 && <div className="border border-border p-3 text-sm">
          <p>Участник с таким именем уже есть. Выберите существующую запись, чтобы сохранить историю без дублей.</p>
          {matchingMembers.map(member => {
            const versions = members.data?.filter(item => item.member_key === member.member_key) ?? [];
            const active = versions.find(item => activeOn(item, form.start_date));
            const future = versions.some(item => item.start_date > form.start_date && (!item.end_date || item.end_date >= item.start_date));
            return <div key={member.member_key} className="mt-2 flex flex-wrap items-center gap-2"><span>{member.full_name} · смена {active?.shift ?? member.shift} · {active ? "в составе" : future ? "есть запланированное участие" : "ушёл"}</span><Button variant="secondary" disabled={busy || (!active && future)} onClick={() => { const date = form.start_date; editMember(active ?? member, !active); setForm(previous => ({ ...previous, start_date: date })); }}>{active ? "Редактировать" : "Восстановить"}</Button></div>;
          })}
          <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={form.allow_same_name ?? false} disabled={busy} onChange={e => setForm({ ...form, allow_same_name: e.target.checked })} />Это другой человек с таким же именем</label>
        </div>}
        <div className="flex gap-2"><Button type="submit" disabled={busy || duplicateName || !form.full_name.trim() || !form.role.trim()}>{memberSave.isPending ? "Сохранение…" : restoring ? "Восстановить" : "Сохранить"}</Button><Button variant="secondary" disabled={busy} onClick={() => setEditing(false)}>Отмена</Button></div>
      </form></Panel>}
      <FetchState isPending={members.isPending} error={members.error}>
        <div className="grid gap-4 lg:grid-cols-3">{shifts.map(shift => <Panel key={shift}><h2 className="mb-3 text-lg font-semibold">Смена {shift}</h2><ul className="divide-y divide-border">{members.data?.filter(member => member.shift === shift && activeOn(member, rosterDate)).sort((a, b) => Number(b.is_lead) - Number(a.is_lead) || a.id - b.id).map(member => <li key={member.id} className="py-3"><p className="font-medium">{member.full_name}</p><p className="text-sm text-muted-foreground">{member.role}</p><div className="mt-2 flex flex-wrap gap-1"><Button variant="secondary" disabled={busy || editing} onClick={() => editMember(member)}>Редактировать</Button><Button variant="ghost" disabled={busy || editing} onClick={() => {
          if (window.confirm(`Убрать ${member.full_name} из состава с ${formatDate(rosterDate)}? Прошлые дежурства сохранятся.`)) leaving.mutate(member);
        }}>Ушёл</Button></div></li>)}</ul>{!members.data?.some(member => member.shift === shift && activeOn(member, rosterDate)) && <p className="text-sm text-muted-foreground">Нет участников на выбранную дату.</p>}</Panel>)}</div>
      </FetchState>
    </>}
  </div>;
}
