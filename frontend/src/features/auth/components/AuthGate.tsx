"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { clearTokens, useTokens } from "@/shared/api/token-store";

import { useMe } from "../hooks/useMe";

interface AuthGateProps {
  children: ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const tokens = useTokens();
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const isLogin = pathname === "/login";

  useEffect(() => {
    if (!tokens.access && !isLogin) {
      router.replace("/login");
    }
  }, [isLogin, router, tokens.access]);

  useEffect(() => {
    if (tokens.access && isLogin && me.isSuccess) {
      router.replace("/");
    }
  }, [isLogin, me.isSuccess, router, tokens.access]);

  useEffect(() => {
    if (tokens.access && !isLogin && me.isError) {
      clearTokens();
      queryClient.clear();
      router.replace("/login");
    }
  }, [isLogin, me.isError, queryClient, router, tokens.access]);

  if (!tokens.access && !isLogin) {
    return (
      <p className="p-8 text-sm text-muted-foreground" role="status">
        Перенаправление к входу…
      </p>
    );
  }

  if (tokens.access && !isLogin && me.isPending) {
    return (
      <p className="p-8 text-sm text-muted-foreground" role="status">
        Проверяем сессию…
      </p>
    );
  }

  if (tokens.access && !isLogin && me.isError) {
    return (
      <p className="p-8 text-sm text-muted-foreground" role="status">
        Сессия истекла. Перенаправление к входу…
      </p>
    );
  }

  return children;
}

export function logout(queryClient: { clear: () => void }): void {
  clearTokens();
  queryClient.clear();
}
