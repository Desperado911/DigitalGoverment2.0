"use client";

import { useSyncExternalStore } from "react";

export interface AuthTokens {
  access: string | null;
  refresh: string | null;
}

const ACCESS_KEY = "family-rehab.access";
const REFRESH_KEY = "family-rehab.refresh";

const emptyTokens: AuthTokens = { access: null, refresh: null };

let tokens: AuthTokens = emptyTokens;
const listeners = new Set<() => void>();
let storageRead = false;

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function readStorage(): void {
  if (storageRead || typeof window === "undefined") {
    return;
  }
  storageRead = true;
  tokens = {
    access: window.localStorage.getItem(ACCESS_KEY),
    refresh: window.localStorage.getItem(REFRESH_KEY),
  };
}

export function loadTokensFromStorage(): void {
  storageRead = false;
  readStorage();
  emit();
}

export function setTokens(next: { access: string; refresh: string }): void {
  storageRead = true;
  tokens = next;
  window.localStorage.setItem(ACCESS_KEY, next.access);
  window.localStorage.setItem(REFRESH_KEY, next.refresh);
  emit();
}

export function clearTokens(): void {
  storageRead = true;
  tokens = emptyTokens;
  window.localStorage.removeItem(ACCESS_KEY);
  window.localStorage.removeItem(REFRESH_KEY);
  emit();
}

export function getAccessToken(): string | null {
  readStorage();
  return tokens.access;
}

export function getRefreshToken(): string | null {
  readStorage();
  return tokens.refresh;
}

export function subscribeTokens(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTokensSnapshot(): AuthTokens {
  readStorage();
  return tokens;
}

export function useTokens(): AuthTokens {
  return useSyncExternalStore(
    subscribeTokens,
    getTokensSnapshot,
    () => emptyTokens,
  );
}
