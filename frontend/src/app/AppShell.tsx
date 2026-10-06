"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";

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

// Ключ для хранения состояния открытости панели в localStorage на ПК
const STORAGE_KEY = "sidebar_open";

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const me = useMe();

  // Состояние открыта/закрыта боковая панель (по умолчанию true для гидратации)
  const [isOpen, setIsOpen] = useState(true);

  // Восстановление состояния из localStorage после монтирования компонента
  useEffect(() => {
    try {
      const isDesktop = window.innerWidth >= 1024;
      if (isDesktop) {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved !== null) {
          setIsOpen(saved === "true");
        } else {
          setIsOpen(true);
        }
      } else {
        setIsOpen(false);
      }
    } catch {
      // Игнорируем ошибки доступа к localStorage
    }

    // Отслеживаем изменения размера окна для адаптивного скрытия/открытия панели
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const handleMediaChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        try {
          const saved = localStorage.getItem(STORAGE_KEY);
          setIsOpen(saved !== null ? saved === "true" : true);
        } catch {
          setIsOpen(true);
        }
      } else {
        setIsOpen(false);
      }
    };

    mediaQuery.addEventListener("change", handleMediaChange);
    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, []);

  // Переключение состояния боковой панели по кнопке-гамбургеру
  const toggleSidebar = () => {
    setIsOpen((prev) => {
      const next = !prev;
      try {
        if (window.innerWidth >= 1024) {
          localStorage.setItem(STORAGE_KEY, String(next));
        }
      } catch {
        // Игнорируем ошибки localStorage
      }
      return next;
    });
  };

  // Закрытие панели при клике по пункту меню на узких экранах
  const handleNavClick = () => {
    if (window.innerWidth < 1024) {
      setIsOpen(false);
    }
  };

  if (!me.data) {
    return children;
  }

  const items = navItems.filter((item) => item.visible(me.data));

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Шапка с кнопкой-гамбургером и логотипом */}
      <header className="sticky top-0 z-50 flex h-14 w-full items-center border-b border-border bg-panel px-4">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={isOpen ? "Закрыть меню" : "Открыть меню"}
          className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="text-xl leading-none">☰</span>
        </button>
        <div className="ml-3 flex items-center gap-2">
          <span className="font-serif text-lg font-semibold">Family Rehab</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">
            Внутренний журнал
          </span>
        </div>
      </header>

      {/* Затемнение фона для узких экранов при открытом меню */}
      {isOpen && (
        <div
          className="fixed inset-0 top-14 z-30 bg-black/50 transition-opacity lg:hidden"
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="relative flex flex-1">
        {/* Выезжающая боковая панель */}
        <aside
          className={cn(
            "fixed bottom-0 left-0 top-14 z-40 flex w-56 flex-col border-r border-border bg-panel transition-transform duration-[250ms] ease-in-out",
            isOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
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
                  onClick={handleNavClick}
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

        {/* Основное содержимое страницы: при открытой панели добавляем ширину панели (w-56) к стандартному отступу (md:px-8), то есть lg:pl-64 */}
        <main
          className={cn(
            "w-full flex-1 px-4 py-6 transition-[padding] duration-[250ms] ease-in-out md:px-8",
            isOpen && "lg:pl-64",
          )}
        >
          {children}
        </main>
      </div>
    </div>
  );
}

