"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageSearch,
  ReceiptText,
  ShoppingCart,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { invalidateApiCache } from "@/lib/api-cache";
import { ToastProvider } from "@/components/toast";

const UserContext = createContext<SessionUser | null>(null);

export function useUser(): SessionUser {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser debe usarse dentro de AppShell");
  return user;
}

type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
  badge?: string;
};

const navGroups: { title: string; items: NavItem[] }[] = [
  {
    title: "Operación",
    items: [
      { href: "/dashboard", label: "Resumen", icon: <LayoutDashboard className="h-4 w-4" /> },
      { href: "/pos", label: "Punto de venta", icon: <ShoppingCart className="h-4 w-4" />, badge: "POS" },
      { href: "/productos", label: "Productos", icon: <PackageSearch className="h-4 w-4" /> },
      { href: "/alertas", label: "Alertas de stock", icon: <Boxes className="h-4 w-4" /> },
    ],
  },
  {
    title: "Administración",
    items: [
      { href: "/movimientos", label: "Movimientos", icon: <ArrowLeftRight className="h-4 w-4" />, adminOnly: true },
      { href: "/ventas", label: "Historial de ventas", icon: <ReceiptText className="h-4 w-4" />, adminOnly: true },
      { href: "/reportes", label: "Reportes", icon: <BarChart3 className="h-4 w-4" />, adminOnly: true },
    ],
  },
];

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <img
        src="/stockmaster-mark.png"
        alt=""
        className="h-9 w-9 shrink-0 object-contain"
      />
      {!compact ? (
        <div className="leading-tight">
          <p className="text-[14px] font-semibold tracking-tight text-slate-900">StockMaster</p>
          <p className="text-[9px] font-semibold uppercase tracking-[0.13em] text-slate-500">
            Inventario y caja
          </p>
        </div>
      ) : null}
    </div>
  );
}

function SidebarContent({
  user,
  pathname,
  onNavigate,
  onLogout,
}: {
  user: SessionUser;
  pathname: string;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center border-b border-slate-200 px-4">
        <Logo />
      </div>

      <nav className="scrollbar-thin flex-1 overflow-y-auto px-2 py-4">
        {navGroups.map((group) => {
          const items = group.items.filter((item) => !item.adminOnly || user.role === "ADMIN");
          if (items.length === 0) return null;

          return (
            <div key={group.title} className="mb-5">
              <p className="mb-1.5 px-2.5 text-[9px] font-semibold uppercase tracking-[0.13em] text-slate-400">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active =
                    pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={clsx(
                        "group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-slate-100 text-slate-900"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                      )}
                    >
                      {active ? (
                        <span className="absolute -left-2 top-2 h-5 w-0.5 rounded-full bg-teal-700" />
                      ) : null}
                      <span
                        className={clsx(
                          "transition-colors",
                          active ? "text-teal-700" : "text-slate-400 group-hover:text-slate-600",
                        )}
                      >
                        {item.icon}
                      </span>
                      <span className="flex-1">{item.label}</span>
                      {item.badge ? (
                        <span className="rounded border border-slate-200 px-1 py-0.5 text-[8px] font-semibold uppercase tracking-wider text-slate-500">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-2.5">
        <div className="flex items-center gap-2.5 rounded-md bg-slate-50 p-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-[10px] font-semibold text-slate-600">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium text-slate-900">{user.name}</p>
            <p className="truncate text-[9px] font-medium uppercase tracking-[0.08em] text-slate-500">
              {user.role === "ADMIN" ? "Administrador" : "Vendedor"}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isPos = pathname === "/pos";

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    invalidateApiCache();
    router.push("/login");
    router.refresh();
  };

  return (
    <UserContext.Provider value={user}>
      <ToastProvider>
        <div className="min-h-dvh bg-slate-50 lg:h-dvh lg:overflow-hidden lg:pl-60">
          <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 border-r border-slate-200 bg-white lg:block">
            <SidebarContent
              user={user}
              pathname={pathname}
              onLogout={handleLogout}
            />
          </aside>

          {mobileOpen ? (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div
                className="absolute inset-0 animate-fade-in bg-slate-950/35"
                onClick={() => setMobileOpen(false)}
                aria-hidden="true"
              />
              <aside className="relative h-full w-64 animate-slide-up border-r border-slate-200 bg-white shadow-xl">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="absolute right-2.5 top-2.5 rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Cerrar menú"
                >
                  <X className="h-4 w-4" />
                </button>
                <SidebarContent
                  user={user}
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                  onLogout={handleLogout}
                />
              </aside>
            </div>
          ) : null}

          <div className="flex min-h-dvh flex-col lg:h-full lg:min-h-0">
            <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-md p-2 text-slate-600 transition-colors hover:bg-slate-100"
                aria-label="Abrir menú"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2">
                <img
                  src="/stockmaster-mark.png"
                  alt=""
                  className="h-7 w-7 object-contain"
                />
                <span className="text-[13px] font-semibold text-slate-900">StockMaster</span>
              </div>
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[10px] font-semibold text-slate-600">
                {user.name.slice(0, 1)}
              </div>
            </header>

            <main
              className={clsx(
                isPos
                  ? "h-[calc(100dvh-4rem)] min-h-0 overflow-hidden lg:h-full"
                  : "mx-auto w-full max-w-[1500px] flex-1 px-4 py-5 sm:px-6 lg:overflow-y-auto lg:px-8 lg:py-7",
              )}
            >
              {children}
            </main>
          </div>
        </div>
      </ToastProvider>
    </UserContext.Provider>
  );
}
