"use client";

import { useEffect, useSyncExternalStore } from "react";

type ThemePreference = "light" | "dark" | "system";
const storageKey = "family-rehab-theme";
const themeEvent = "family-rehab-theme-change";
let fallback: ThemePreference = "system";

function getPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return fallback;
  }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(themeEvent, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(themeEvent, callback);
  };
}

export function ThemeControl() {
  const preference = useSyncExternalStore(subscribe, getPreference, () => "system" as const);

  useEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme = preference === "system"
        ? system.matches ? "dark" : "light"
        : preference;
    };
    apply();
    system.addEventListener("change", apply);
    return () => system.removeEventListener("change", apply);
  }, [preference]);

  return <label className="theme-control">
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="8" /><path d="M12 4v16a8 8 0 0 0 0-16Z" fill="currentColor" stroke="none" />
    </svg>
    <span className="sr-only">Тема оформления</span>
    <select value={preference} onChange={event => {
      const next = event.target.value as ThemePreference;
      fallback = next;
      try { localStorage.setItem(storageKey, next); } catch { /* Выбор действует до закрытия страницы. */ }
      window.dispatchEvent(new Event(themeEvent));
    }}>
      <option value="light">Светлая</option>
      <option value="dark">Тёмная</option>
      <option value="system">Как в системе</option>
    </select>
  </label>;
}
