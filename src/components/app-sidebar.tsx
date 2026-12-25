"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Home,
  ListTodo,
  CalendarDays,
  Library,
  Sparkles,
  ShoppingCart,
  UtensilsCrossed,
  Target,
  User,
  LogOut,
  CheckCircle,
  Notebook,
  Youtube,
  Columns3,
  Wallet,
  Timer,
  PanelLeft,
  X,
  Star,
  Flame,
  Activity,
  Headphones,
  Bot,
  PackagePlus,
  Sun,
  Moon,
  Settings,
} from "lucide-react";
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarFooter,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "./auth-provider";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const sidebarStyles = {
  BASE: "backdrop-blur-2xl border-r border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-[#0e1422]/98 shadow-xl transition-all duration-300",
  HEADER: "border-b border-slate-100 dark:border-white/10 pb-4",
  ITEM_DEFAULT:
    "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/10 transition-all duration-200",
  ITEM_ACTIVE:
    "bg-gradient-to-r from-[#4f46e5] to-[#7c3aed] text-white font-bold shadow-lg shadow-indigo-500/25 hover:from-[#4338ca] hover:to-[#6d28d9]",
  ICON_BOX:
    "bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] shadow-md shadow-indigo-500/30 text-white",
  SUB_ITEM_ACTIVE:
    "text-indigo-700 dark:text-indigo-300 font-semibold bg-indigo-50 dark:bg-indigo-500/15 border-l-2 border-indigo-600 dark:border-indigo-400 pl-2",
  SUB_ITEM_DEFAULT:
    "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/5 border-l-2 border-transparent pl-2",
  SECTION_LABEL:
    "text-slate-400 dark:text-slate-500 font-black text-[10px] uppercase tracking-widest px-3 py-2 mt-4 opacity-100 group-data-[collapsible=icon]:hidden transition-all",
};

const MosqueIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="24" height="24" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" strokeWidth="2" {...props}>
    <g stroke="currentColor">
      <rect x="8" y="20" width="6" height="30" fill="currentColor" fillOpacity="0.2" />
      <polygon points="8,20 11,10 14,20" fill="currentColor" fillOpacity="0.2" />
      <line x1="8" y1="30" x2="14" y2="30" />
      <line x1="8" y1="38" x2="14" y2="38" />
      <line x1="8" y1="46" x2="14" y2="46" />
      <rect x="50" y="20" width="6" height="30" fill="currentColor" fillOpacity="0.2" />
      <polygon points="50,20 53,10 56,20" fill="currentColor" fillOpacity="0.2" />
      <line x1="50" y1="30" x2="56" y2="30" />
      <line x1="50" y1="38" x2="56" y2="38" />
      <line x1="50" y1="46" x2="56" y2="46" />
      <rect x="20" y="30" width="24" height="20" fill="currentColor" fillOpacity="0.1" />
      <path d="M20 30 Q32 15 44 30" fill="currentColor" fillOpacity="0.1" stroke="currentColor" />
      <rect x="30" y="40" width="4" height="10" fill="transparent" stroke="none" />
    </g>
  </svg>
);

export function AppSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { toggleSidebar, state, isMobile, setOpenMobile } = useSidebar();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isCollapsed = state === "collapsed";

  const handleLinkClick = () => {
    if (isMobile) {
      setOpenMobile(false);
    }
  };

  const menuItems = [
    { href: "/", label: "Ana Sayfa", icon: Home },
    { href: "/calendar", label: "Takvim", icon: CalendarDays },
    { href: "/tasks", label: "Görevler", icon: ListTodo },
    { href: "/habits", label: "Alışkanlıklar", icon: Flame },
    { href: "/rewards", label: "Davranış & Ödüller", icon: Star },
    { section: "Yaşam & İbadet" },
    { href: "/prayers", label: "Namaz Takibi", icon: MosqueIcon },
    { href: "/memorization", label: "Ezber Takibi", icon: CheckCircle },
    { href: "/goals", label: "Yol Haritaları", icon: Target },
    { section: "Organizasyon & Sağlık" },
    { href: "/shopping", label: "Alışveriş", icon: ShoppingCart },
    { href: "/needs", label: "İhtiyaç Listesi", icon: PackagePlus },
    { href: "/yemek", label: "Yemek Planı", icon: UtensilsCrossed },
    { href: "/calories", label: "Kalori & Sağlık", icon: Activity },
    { href: "/budget", label: "Bütçe", icon: Wallet },
    { href: "/tracking", label: "Takip Tablosu", icon: Columns3 },
    { section: "Notlar, Odak & Medya" },
    { href: "/notes", label: "Notlar & Kasa", icon: Notebook },
    { href: "/pomodoro", label: "Pomodoro", icon: Timer },
    { href: "/ambient-sounds", label: "Odak Sesleri", icon: Headphones },
    { href: "/ai-assistant", label: "Yapay Zeka Asistanı", icon: Bot },
    { href: "/videos", label: "Aile Videoları", icon: Youtube },
    { href: "/settings", label: "Ayarlar", icon: Settings },
    {
      href: "/library",
      label: "Kütüphane",
      icon: Library,
      subItems: [
        { href: "/library", label: "Kitaplığım" },
        { href: "/library/archive", label: "Kitaplığımız" },
        { href: "/library/stats", label: "İstatistikler" },
      ],
    },
  ];

  const profileLink = user ? `/profile/${user.uid}` : `/login`;

  return (
    <Sidebar collapsible="icon" className={cn("border-r-0", sidebarStyles.BASE)}>
      {isMobile ? (
        <SidebarHeader className="px-5 py-6 bg-gradient-to-br from-[#4f46e5] via-[#6366f1] to-[#7c3aed] text-white rounded-b-3xl mb-2 relative shadow-lg">
          <button
            onClick={() => setOpenMobile(false)}
            className="absolute top-4 right-4 p-2 bg-white/15 hover:bg-white/25 rounded-full backdrop-blur-md transition-all active:scale-90"
          >
            <X className="w-5 h-5 text-white" />
          </button>
          <div className="flex flex-col items-start mt-4">
            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-md mb-3 overflow-hidden shadow-inner">
              <User className="w-8 h-8 text-white/90" />
            </div>
            <h2 className="text-xl font-black leading-none">{user?.name || "Kullanıcı"}</h2>
            <p className="text-indigo-200 text-xs font-medium mt-1">{user?.email || "Hoş geldiniz"}</p>
          </div>
        </SidebarHeader>
      ) : (
        <SidebarHeader className={cn("px-4 py-5 h-[72px] flex justify-center", sidebarStyles.HEADER)}>
          <div className="flex items-center w-full justify-between group-data-[collapsible=icon]:justify-center">
            <div
              className={cn(
                "flex items-center gap-3 transition-all duration-300",
                isCollapsed ? "hidden w-0 opacity-0" : "flex w-auto opacity-100"
              )}
            >
              <div className={cn("p-2 rounded-xl flex items-center justify-center shrink-0", sidebarStyles.ICON_BOX)}>
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex flex-col overflow-hidden">
                <h2 className="text-lg font-black tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap">
                  Ailem
                </h2>
                <span className="text-[10px] font-bold text-indigo-500 dark:text-indigo-300 uppercase tracking-widest mt-0.5 whitespace-nowrap">
                  Yaşam Asistanı
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {mounted && !isCollapsed && (
                <Button
                  onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                  variant="ghost"
                  size="icon"
                  title={resolvedTheme === "dark" ? "Açık Tema" : "Koyu Tema"}
                  className="h-8 w-8 text-slate-400 hover:text-indigo-600 dark:hover:text-amber-300 rounded-lg"
                >
                  {resolvedTheme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </Button>
              )}
              <Button
                onClick={toggleSidebar}
                variant="ghost"
                size="icon"
                className={cn(
                  "h-8 w-8 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-500 dark:hover:text-slate-200 dark:hover:bg-white/10 rounded-lg transition-all",
                  isCollapsed &&
                    "h-9 w-9 bg-white text-indigo-600 hover:bg-indigo-50 fixed left-4 top-5 z-50 shadow-md border border-slate-200 dark:bg-slate-900 dark:border-white/15 dark:text-indigo-400 dark:hover:bg-slate-800"
                )}
              >
                <PanelLeft className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </SidebarHeader>
      )}

      <SidebarContent className="px-3.5 py-2 custom-scrollbar">
        <SidebarMenu>
          {menuItems.map((item, index) => {
            if (item.section) {
              return (
                <div
                  key={index}
                  className={cn(sidebarStyles.SECTION_LABEL, isMobile ? "mt-6 text-xs" : "")}
                >
                  {item.section}
                </div>
              );
            }

            const isSubItemActive = item.subItems?.some((sub) => pathname === sub.href);
            const isActive =
              pathname === item.href ||
              (item.href !== "/" && pathname.startsWith(item.href || "") && !item.subItems) ||
              isSubItemActive;

            return (
              <SidebarMenuItem key={item.href}>
                <Link href={item.href || "#"} passHref onClick={handleLinkClick}>
                  <SidebarMenuButton
                    isActive={isActive}
                    tooltip={item.label}
                    className={cn(
                      "rounded-2xl py-3 md:py-2.5 h-auto mb-1 group-data-[collapsible=icon]:justify-center transition-all duration-200",
                      isActive ? sidebarStyles.ITEM_ACTIVE : sidebarStyles.ITEM_DEFAULT
                    )}
                  >
                    {item.icon && (
                      <item.icon
                        className={cn(
                          "w-5 h-5 shrink-0",
                          isActive
                            ? "text-white"
                            : "opacity-75 group-hover:opacity-100 text-slate-500 dark:text-slate-400"
                        )}
                      />
                    )}
                    <span
                      className={cn(
                        "font-bold md:font-semibold ml-3 group-data-[collapsible=icon]:hidden transition-all duration-300",
                        isMobile ? "text-base" : "text-sm"
                      )}
                    >
                      {item.label}
                    </span>
                  </SidebarMenuButton>
                </Link>

                {item.subItems && (
                  <SidebarMenuSub className="border-l-slate-200 dark:border-l-white/10 ml-6 md:ml-5 pl-2 my-1 space-y-1 group-data-[collapsible=icon]:hidden">
                    {item.subItems.map((subItem) => {
                      const isSubActive = pathname === subItem.href;
                      return (
                        <SidebarMenuSubItem key={subItem.href}>
                          <Link href={subItem.href} passHref onClick={handleLinkClick}>
                            <SidebarMenuSubButton
                              isActive={isSubActive}
                              className={cn(
                                "rounded-xl transition-colors h-9",
                                isSubActive ? sidebarStyles.SUB_ITEM_ACTIVE : sidebarStyles.SUB_ITEM_DEFAULT
                              )}
                            >
                              <span className={isMobile ? "text-sm font-semibold" : ""}>{subItem.label}</span>
                            </SidebarMenuSubButton>
                          </Link>
                        </SidebarMenuSubItem>
                      );
                    })}
                  </SidebarMenuSub>
                )}
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="border-t border-slate-100 dark:border-white/10 p-3.5 bg-slate-50/70 dark:bg-white/[0.03] backdrop-blur-sm group-data-[collapsible=icon]:p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <Link href={profileLink} passHref onClick={handleLinkClick}>
              <SidebarMenuButton
                isActive={pathname.startsWith("/profile/")}
                tooltip="Profilim"
                className={cn(
                  "rounded-2xl md:rounded-xl h-12 mb-1.5 group-data-[collapsible=icon]:h-10 group-data-[collapsible=icon]:justify-center border border-transparent",
                  pathname.startsWith("/profile/")
                    ? sidebarStyles.ITEM_ACTIVE
                    : "hover:bg-white dark:hover:bg-white/10 hover:border-slate-200 dark:hover:border-white/10"
                )}
              >
                <div className="w-8 h-8 shrink-0 rounded-full bg-gradient-to-tr from-indigo-500 to-fuchsia-500 p-[1.5px] mr-2 group-data-[collapsible=icon]:mr-0 transition-all">
                  <div className="w-full h-full rounded-full bg-white dark:bg-slate-900 flex items-center justify-center">
                    <User className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  </div>
                </div>
                <div className="flex flex-col items-start group-data-[collapsible=icon]:hidden">
                  <span
                    className={cn(
                      "font-bold text-sm leading-none",
                      pathname.startsWith("/profile/") ? "text-white" : "text-slate-700 dark:text-slate-200"
                    )}
                  >
                    Profilim
                  </span>
                  <span
                    className={cn(
                      "text-[10px] mt-0.5",
                      pathname.startsWith("/profile/") ? "text-indigo-100" : "text-slate-400 dark:text-slate-500"
                    )}
                  >
                    {user?.name || "Hesap Ayarları"}
                  </span>
                </div>
              </SidebarMenuButton>
            </Link>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => {
                logout();
                handleLinkClick();
              }}
              className="text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-2xl md:rounded-xl h-10 transition-colors justify-center font-bold"
            >
              <LogOut className="w-4 h-4 mr-2 group-data-[collapsible=icon]:mr-0" />
              <span className="group-data-[collapsible=icon]:hidden">Çıkış Yap</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail className="hover:after:bg-indigo-500/50" />
    </Sidebar>
  );
}
