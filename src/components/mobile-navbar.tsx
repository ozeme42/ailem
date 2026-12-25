"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ListTodo, ShoppingCart, Library, Menu } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const navConfig = [
  {
    href: "/",
    label: "Ana Sayfa",
    icon: Home,
    activeBg: "bg-indigo-500/15 dark:bg-indigo-500/25",
    activeText: "text-indigo-600 dark:text-indigo-300",
  },
  {
    href: "/tasks",
    label: "Görevler",
    icon: ListTodo,
    activeBg: "bg-violet-500/15 dark:bg-violet-500/25",
    activeText: "text-violet-600 dark:text-violet-300",
  },
  {
    href: "/shopping",
    label: "Alışveriş",
    icon: ShoppingCart,
    activeBg: "bg-emerald-500/15 dark:bg-emerald-500/25",
    activeText: "text-emerald-600 dark:text-emerald-300",
  },
  {
    href: "/library",
    label: "Kitaplık",
    icon: Library,
    activeBg: "bg-amber-500/15 dark:bg-amber-500/25",
    activeText: "text-amber-600 dark:text-amber-300",
  },
];

export function MobileNavbar() {
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const { setOpenMobile } = useSidebar();

  if (!isMobile || pathname.startsWith("/pomodoro")) {
    return null;
  }

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50">
      <div className="absolute inset-0 bg-white/88 dark:bg-[#111827]/95 backdrop-blur-2xl border-t border-[#e5e8f0] dark:border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] pb-[env(safe-area-inset-bottom)]" />

      <div className="relative flex justify-around items-center h-16 px-2 pb-[env(safe-area-inset-bottom)]">
        {navConfig.map((item) => {
          const isActive =
            pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex-1 flex justify-center items-center h-full cursor-pointer select-none touch-manipulation"
            >
              <div
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-2xl transition-all duration-200",
                  isActive ? item.activeBg : "bg-transparent hover:bg-slate-100/70 dark:hover:bg-white/5"
                )}
              >
                <item.icon
                  className={cn(
                    "w-5 h-5 transition-colors",
                    isActive ? item.activeText : "text-slate-400 dark:text-slate-500"
                  )}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <span
                  className={cn(
                    "text-[10px] font-bold transition-colors",
                    isActive ? item.activeText : "text-slate-400 dark:text-slate-500"
                  )}
                >
                  {item.label}
                </span>
              </div>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setOpenMobile(true)}
          className="flex-1 flex justify-center items-center h-full cursor-pointer select-none touch-manipulation"
        >
          <div className="flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-2xl hover:bg-slate-100/70 dark:hover:bg-white/5">
            <Menu className="w-5 h-5 text-slate-400 dark:text-slate-500" strokeWidth={2} />
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">Menü</span>
          </div>
        </button>
      </div>
    </nav>
  );
}
