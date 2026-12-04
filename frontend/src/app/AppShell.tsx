"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { logout, useMe, type Me } from "@/features/auth";
import { Button } from "@/shared/components/Button";
import { ThemeControl } from "@/shared/components/ThemeControl";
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
  { href: "/weekly-dynamics", label: "Недельная динамика", visible: () => true },
  { href: "/functions", label: "Функцийные", visible: () => true },
  { href: "/shifts", label: "Смены", visible: () => true },
  { href: "/lectures", label: "График лекций", visible: () => true },
  { href: "/trips", label: "График выездов", visible: () => true },
  { href: "/access", label: "Доступы", visible: me => me.can_manage_users },
];

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const [mobileOpen, setMobileOpen] = useState(false);

  if (!me.data || pathname === "/login") {
    return (
      <div className="min-h-screen w-full px-4 py-6 sm:px-8 md:px-12 max-w-7xl mx-auto">
        <div className="mb-4 flex justify-end"><ThemeControl /></div>
        {children}
      </div>
    );
  }

  const items = navItems.filter((item) => item.visible(me.data));

  return (
    <div className="app-shell flex min-h-screen w-full overflow-x-hidden">
      {/* Затемнение фона на мобильном при открытой панели */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/50 backdrop-blur-xs transition-opacity duration-300 md:hidden",
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        )}
        onClick={() => setMobileOpen(false)}
      />

      {/* Боковая панель с плавной анимацией выезда */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 shrink-0 flex-col border-r border-border bg-panel shadow-lg md:shadow-none transition-[margin,transform] duration-300 ease-in-out md:static md:translate-x-0",
          mobileOpen ? "translate-x-0" : "invisible -translate-x-full md:visible",
          sidebarOpen ? "md:ml-0" : "md:invisible md:-ml-60",
        )}
        style={{ backgroundColor: "var(--panel)" }}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <div>
            <p className="text-lg font-semibold tracking-tight">Family Rehab<span className="brand-dot" aria-hidden="true" /></p>
            <p className="text-xs text-muted-foreground">Внутренний журнал</p>
          </div>
          {/* Кнопка сворачивания */}
          <button
            type="button"
            onClick={() => window.matchMedia("(min-width: 48rem)").matches ? setSidebarOpen(false) : setMobileOpen(false)}
            className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            aria-label="Скрыть меню"
            title="Скрыть меню"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        </div>

        <nav className="flex flex-1 flex-col overflow-y-auto py-2" aria-label="Разделы">
          {items.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "app-nav-link px-4 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border px-4 py-4">
          <p className="text-sm font-semibold text-foreground">{me.data.full_name ?? me.data.username}</p>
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

      {/* Основной контент */}
      <div className="flex flex-1 flex-col min-w-0 w-full">
        {/* Постоянная верхняя панель с кнопкой бургер-меню */}
        <header className="sticky top-0 z-20 flex w-full items-center justify-between border-b border-border bg-panel px-4 py-2.5 sm:px-8 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.matchMedia("(min-width: 48rem)").matches ? setSidebarOpen(!sidebarOpen) : setMobileOpen(!mobileOpen)}
              className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              aria-label="Переключить меню"
              title={sidebarOpen ? "Скрыть боковое меню" : "Открыть боковое меню"}
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">{items.find(item => item.href === "/" ? pathname === "/" : pathname.startsWith(item.href))?.label ?? "Family Rehab"}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <ThemeControl />
            <span className="ml-2 hidden font-medium text-foreground sm:inline">{me.data.full_name ?? me.data.username}</span>
            <span className="text-muted-foreground hidden sm:inline">
              ({me.data.current_status_display ?? "сотрудник"})
            </span>
          </div>
        </header>

        <main className="flex-1 px-3 py-3 sm:py-6 sm:px-8 md:px-12 w-full max-w-7xl mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
