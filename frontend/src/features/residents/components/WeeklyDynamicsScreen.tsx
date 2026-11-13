"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FetchState } from "@/shared/components/FetchState";
import { listResidents, listArchivedResidents } from "../api/residents";
import { WeeklyDynamicsPanel } from "./WeeklyDynamicsPanel";

export function WeeklyDynamicsScreen() {
  const [archived, setArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const residents = useQuery({ queryKey: ["weekly-residents", archived], queryFn: archived ? listArchivedResidents : listResidents });
  const filtered = (residents.data ?? []).filter(row => row.full_name.toLocaleLowerCase("ru").includes(search.toLocaleLowerCase("ru")));
  const resident = residents.data?.find(row => String(row.id) === selected);
  return <div className="flex flex-col gap-5">
    <div><h1 className="text-2xl font-semibold">Недельная динамика</h1><p className="mt-1 text-sm text-muted-foreground">Выберите резидента, чтобы заполнить или распечатать недельные записи.</p></div>
    <div className="flex flex-wrap items-end gap-4">
      <label className="text-sm">Поиск по имени<input className="mt-1 block w-64 border border-border bg-panel p-2" type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="ФИО резидента" /></label>
      <label className="text-sm">Резидент<select className="mt-1 block max-w-full border border-border bg-panel p-2" value={selected} onChange={e => setSelected(e.target.value)}>
        <option value="">Выберите резидента</option>{filtered.map(row => <option key={row.id} value={row.id}>{row.full_name}</option>)}
        {resident && !filtered.some(row => row.id === resident.id) && <option value={resident.id}>{resident.full_name}</option>}
      </select></label>
      <label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" checked={archived} onChange={e => { setArchived(e.target.checked); setSelected(""); }} />Архивные резиденты</label>
    </div>
    <FetchState isPending={residents.isPending} error={residents.error}>
      {resident ? <WeeklyDynamicsPanel key={resident.id} residentId={resident.id} residentName={resident.full_name} /> : <p className="py-10 text-sm text-muted-foreground">{filtered.length ? "Выберите резидента из списка." : "Резиденты не найдены."}</p>}
    </FetchState>
  </div>;
}
