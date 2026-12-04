"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { logout, useMe } from "@/features/auth";
import { Button } from "@/shared/components/Button";
import { Panel } from "@/shared/components/Panel";
import { TextField } from "@/shared/components/TextField";
import { FetchState } from "@/shared/components/FetchState";
import { accountRoles, listAccounts, saveAccount, setAccountActive, revokeAccountSessions, type AccountInput, type ManagedAccount } from "../api/accounts";

const emptyForm: AccountInput = { username: "", full_name: "", role: "volunteer", can_accept_tasks: false, can_manage_accounts: false };

export function AccessScreen() {
  const me = useMe();
  const router = useRouter();
  const client = useQueryClient();
  const accounts = useQuery({ queryKey: ["managed-accounts"], queryFn: listAccounts, enabled: me.data?.can_manage_users === true });
  const [form, setForm] = useState<AccountInput>(emptyForm);
  const [editing, setEditing] = useState<ManagedAccount | null | undefined>(undefined);
  const [notice, setNotice] = useState("");
  const change = useMutation({
    mutationFn: async (action: { kind: "save" } | { kind: "active"; account: ManagedAccount } | { kind: "revoke"; account: ManagedAccount }) => {
      if (action.kind === "save") return saveAccount({ ...form, ...(form.password ? {} : { password: undefined }) }, editing?.id);
      if (action.kind === "active") return setAccountActive(action.account.id, !action.account.is_active);
      return revokeAccountSessions(action.account.id);
    },
    onSuccess: async (_, action) => {
      const selfPasswordChanged = action.kind === "save" && editing?.id === me.data?.id && Boolean(form.password);
      setEditing(undefined);
      setForm(emptyForm);
      if (selfPasswordChanged) { logout(client); router.replace("/login"); return; }
      await client.invalidateQueries({ queryKey: ["managed-accounts"] });
      setNotice(action.kind === "revoke" ? "Все входы сотрудника завершены." : action.kind === "active" ? action.account.is_active ? "Аккаунт отключён, все прежние входы заблокированы. История сохранена." : "Аккаунт включён. Старые входы остаются заблокированными — нужен новый вход." : "Аккаунт сохранён.");
    },
  });

  function edit(account?: ManagedAccount) {
    change.reset(); setNotice(""); setEditing(account ?? null);
    setForm(account ? { username: account.username, full_name: account.full_name, role: account.role ?? "volunteer", can_accept_tasks: account.can_accept_tasks, can_manage_accounts: account.can_manage_accounts } : emptyForm);
  }

  if (me.isPending) return <p role="status">Проверяем доступ…</p>;
  if (!me.data?.can_manage_users) return <p role="alert">Этот раздел доступен только администратору.</p>;
  const busy = change.isPending;
  const self = editing?.id === me.data.id;

  return <div className="flex flex-col gap-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">Доступы</h1><p className="mt-2 text-sm text-muted-foreground">Личные аккаунты сотрудников, роли и управление входом.</p></div><Button disabled={busy || editing !== undefined} onClick={() => edit()}>Добавить сотрудника</Button></div>
    <Panel><h2 className="font-semibold">Как перейти с общего логина</h2><ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground"><li>Desperado остаётся защищённым аккаунтом владельца.</li><li>Создайте сотрудникам отдельные аккаунты и назначьте права.</li><li>Проверьте вход сотрудника в отдельном окне браузера.</li><li>Владелец меняет пароль Desperado. Все старые общие входы завершатся; сотрудники входят только своими логинами.</li></ol></Panel>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {change.error && <p role="alert" className="text-sm text-risk">{change.error.message}</p>}
    {editing !== undefined && <Panel><form className="grid gap-4" onSubmit={event => { event.preventDefault(); change.mutate({ kind: "save" }); }}>
      <h2 className="font-semibold">{editing ? `Аккаунт: ${editing.username}` : "Новый сотрудник"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">Имя сотрудника<TextField className="mt-1" required maxLength={255} disabled={busy} value={form.full_name} onChange={event => setForm({ ...form, full_name: event.target.value })} /></label>
        <label className="text-sm">Логин<TextField className="mt-1" required maxLength={150} autoCapitalize="none" spellCheck={false} autoComplete="off" disabled={busy} value={form.username} onChange={event => setForm({ ...form, username: event.target.value })} /></label>
        <label className="text-sm">Роль<select className="mt-1 block min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm" disabled={busy || self} value={form.role} onChange={event => setForm({ ...form, role: event.target.value as AccountInput["role"] })}>{accountRoles.map(([role, label]) => <option key={role} value={role}>{label}</option>)}</select></label>
        <label className="text-sm">{editing ? "Новый пароль (оставьте пустым, чтобы сохранить текущий)" : "Пароль"}<TextField className="mt-1" type="password" autoComplete="new-password" minLength={12} required={!editing} disabled={busy} value={form.password ?? ""} onChange={event => setForm({ ...form, password: event.target.value })} /><span className="mt-1 block text-xs text-muted-foreground">Не менее 12 символов. При смене пароля прежние входы завершатся.</span></label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.can_accept_tasks} disabled={busy} onChange={event => setForm({ ...form, can_accept_tasks: event.target.checked })} />Может быть назначен принимающим задания</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.can_manage_accounts} disabled={busy || !me.data.is_superuser} onChange={event => setForm({ ...form, can_manage_accounts: event.target.checked })} />Полный доступ и управление аккаунтами, кроме владельца</label>
      <p className="text-xs leading-relaxed text-muted-foreground">Должность и управление доступами — отдельные настройки. Полный доступ выдаёт владелец Desperado. Его аккаунт защищён: другие пользователи не могут изменить пароль, роль или запретить ему вход.</p>
      <div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? "Сохранение…" : "Сохранить"}</Button><Button variant="ghost" disabled={busy} onClick={() => { setEditing(undefined); change.reset(); }}>Отмена</Button></div>
    </form></Panel>}
    <FetchState isPending={accounts.isPending} error={accounts.error}>
      <div className="grid gap-3">{accounts.data?.map(account => {
        const protectedAccount = account.is_superuser && !me.data.is_superuser;
        const own = account.id === me.data.id;
        return <Panel key={account.id} className="flex flex-wrap items-center justify-between gap-4">
          <div><h2 className="font-medium">{account.full_name}{own ? " · это вы" : ""}</h2><p className="mt-1 text-sm text-muted-foreground">{account.username} · {account.is_superuser ? "Владелец · защищён" : accountRoles.find(([role]) => role === account.role)?.[1] ?? "Роль не назначена"}{account.can_manage_accounts && !account.is_superuser ? " · Полный доступ" : ""}</p><p className={`mt-1 text-xs ${account.is_active ? "text-muted-foreground" : "text-risk"}`}>{account.is_active ? "Вход разрешён" : "Вход отключён"}{account.last_login ? ` · Последний вход: ${new Date(account.last_login).toLocaleString("ru-RU")}` : ""}</p></div>
          <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={busy || protectedAccount || editing !== undefined} onClick={() => edit(account)}>Редактировать</Button><Button variant="ghost" disabled={busy || own || protectedAccount || !account.is_active || editing !== undefined} onClick={() => { if (window.confirm(`Завершить все входы ${account.username}? Он сможет войти заново со своим паролем.`)) change.mutate({ kind: "revoke", account }); }}>Завершить входы</Button><Button variant="secondary" disabled={busy || own || protectedAccount || editing !== undefined} onClick={() => { if (window.confirm(account.is_active ? `Отключить аккаунт ${account.username}? Прежние входы тоже перестанут работать. История сохранится.` : `Разрешить вход для ${account.username}?`)) change.mutate({ kind: "active", account }); }}>{account.is_active ? "Отключить" : "Включить"}</Button></div>
        </Panel>;
      })}</div>
    </FetchState>
  </div>;
}
