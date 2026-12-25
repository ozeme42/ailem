import * as React from "react";
import Link from "next/link";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "./ui/button";
import { Home } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, children, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        "relative -mx-4 -mt-4 sm:mx-0 sm:mt-0 overflow-hidden",
        "bg-gradient-to-br from-[#4f46e5] via-[#6366f1] to-[#7c3aed] dark:from-[#3730a3] dark:via-[#4f46e5] dark:to-[#6d28d9]",
        "text-white shadow-lg shadow-indigo-500/20",
        "rounded-b-3xl sm:rounded-3xl",
        "px-5 pb-8 pt-16 sm:px-8 sm:pb-9 sm:pt-14",
        className
      )}
    >
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-white/12 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-violet-300/20 blur-3xl" />

      <div className="absolute left-4 top-5">
        <SidebarTrigger className="rounded-xl border border-white/20 bg-white/15 text-white backdrop-blur-md transition-all hover:bg-white/25 hover:text-white" />
      </div>
      <div className="absolute right-4 top-5 hidden md:flex">
        <Link href="/">
          <Button
            variant="secondary"
            size="sm"
            className="rounded-xl border border-white/20 bg-white/15 font-bold text-white backdrop-blur-md hover:bg-white/25 hover:text-white"
          >
            <Home className="mr-2 h-4 w-4" />
            Ana Sayfa
          </Button>
        </Link>
      </div>

      <div className="relative flex flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-3xl font-black tracking-tight drop-shadow-sm sm:text-4xl lg:text-5xl">
          {title}
        </h1>
        {children ? <div className="w-full max-w-3xl">{children}</div> : null}
      </div>
    </header>
  );
}
