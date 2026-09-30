"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { logout, useMe, type Me } from "@/features/auth";
import { Button } from "@/shared/components/Button";
import { cn } from "@/shared/lib/cn";

interface AppShellProps {
  children: ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  visible: (me: Me) => boolean;
}

const navItems: NavItem[] = [
  { href: "/", label: "Дашборд", visible: () => true },
  { href: "/people", label: "Люди", visible: () => true },
  { href: "/shifts", label: "Смены", visible: () => true },
  { href: "/lectures", label: "График лекций", visible: () => true },
  { href: "/trips", label: "График выездов", visible: () => true },
  {
    href: "/relapse-risk",
    label: "Риск срыва",
    visible: (me) => me.is_consultant_or_above,
  },
];

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();

  if (!me.data) {
    return children;
  }

  const items = navItems.filter((item) => item.visible(me.data));

  return (
    <div className="flex min-h-full flex-col md:flex-row">
      <aside className="border-b border-border bg-panel md:w-56 md:border-r md:border-b-0">
        <div className="border-b border-border px-4 py-4">
          <p className="font-serif text-lg font-semibold">Family Rehab</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Внутренний журнал
          </p>
        </div>
        <nav className="flex flex-wrap md:flex-col" aria-label="Разделы">
          {items.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-4 py-2.5 text-sm",
                  active
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border px-4 py-4">
          <p className="text-sm">{me.data.full_name ?? me.data.username}</p>
          <p className="text-xs text-muted-foreground">
            {me.data.current_status_display ?? "сотрудник"}
          </p>
          <Button
            variant="secondary"
            className="mt-3 w-full"
            onClick={() => {
              logout(queryClient);
              router.replace("/login");
            }}
          >
            Выйти
          </Button>
        </div>
      </aside>
      <main className="flex-1 px-4 py-6 md:px-8">{children}</main>
    </div>
  );
}
