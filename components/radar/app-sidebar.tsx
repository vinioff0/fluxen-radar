"use client";

import Link from "next/link";
import { signOut, useUser } from "@/components/auth/use-user";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Logo } from "@/components/landing/logo";
import { UsageMeter } from "@/components/plans/usage-meter";
import { IconArrowLeft, IconBookmark, IconChart, IconClose, IconKanban, IconLayers, IconMenu, IconMessage, IconRadar, IconSidebar, IconUser } from "./icons";
import { dueLeads, useSavedLeads } from "./leads-store";
import { cx } from "./ui";

type NavItem = {
  label: string;
  href: string;
  icon: (p: { size?: number }) => ReactNode;
};

const ITEMS: NavItem[] = [
  { label: "Radar", href: "/radar", icon: IconRadar },
  { label: "Leads", href: "/leads", icon: IconBookmark },
  { label: "Mensagens", href: "/mensagens", icon: IconMessage },
  { label: "Resultados", href: "/resultados", icon: IconChart },
  { label: "Planos", href: "/planos", icon: IconLayers },
  { label: "Conta e pagamentos", href: "/conta", icon: IconUser },
];

const ADMIN_ITEM: NavItem = { label: "Administração", href: "/admin", icon: IconKanban };

/** true só para a conta de dono (o servidor decide; a página /admin confere de novo). */
let adminCache: Promise<boolean> | null = null;
function useIsAdmin() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let active = true;
    adminCache ??= fetch("/api/admin/eu", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { admin: false }))
      .then((b: { admin?: boolean }) => Boolean(b.admin))
      .catch(() => false);
    adminCache.then((v) => active && setAdmin(v));
    return () => {
      active = false;
    };
  }, []);
  return admin;
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const leads = useSavedLeads();
  const due = dueLeads(leads).length;
  const admin = useIsAdmin();
  const items = admin ? [...ITEMS, ADMIN_ITEM] : ITEMS;

  return (
    <ul className="space-y-0.5">
            {items.map((item) => {
              const active = pathname.startsWith(item.href);
              const Icon = item.icon;
              const count = item.href === "/leads" ? leads.length : 0;
              const dueHere = item.href === "/leads" ? due : 0;

              const inner = (
                <>
                  <span
                    className={cx(
                      "relative flex size-8 shrink-0 items-center justify-center rounded-[9px] transition-[background-color,color,transform] duration-300 ease-[var(--ease-out-expo)]",
                      active
                        ? "bg-blue text-white shadow-[0_6px_16px_-6px_rgba(31,91,255,0.9),inset_0_1px_0_rgba(255,255,255,0.2)]"
                        : "text-haze group-hover:bg-white/[0.06] group-hover:text-white",
                      !active && "group-hover:scale-105",
                    )}
                  >
                    <Icon size={18} />
                    {collapsed && count > 0 && (
                      <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-blue-bright font-mono text-[9px] font-semibold text-night ring-2 ring-night">
                        {count}
                      </span>
                    )}
                  </span>
                  {!collapsed && (
                    <>
                      <span
                        className={cx(
                          "flex-1 truncate text-[14px] transition-colors duration-200",
                          active ? "font-semibold text-white" : "text-haze group-hover:text-white",
                        )}
                      >
                        {item.label}
                      </span>
                      {dueHere > 0 && (
                        <span
                          className="rounded-md bg-signal/20 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-signal"
                          title={`${dueHere} para chamar hoje`}
                        >
                          {dueHere} hoje
                        </span>
                      )}
                      {count > 0 && (
                        <span
                          key={count}
                          className={cx(
                            "min-w-6 rounded-md px-1.5 py-0.5 text-center font-mono text-[11px] font-medium tabular-nums pop",
                            active ? "bg-white/15 text-white" : "bg-white/[0.07] text-haze",
                          )}
                        >
                          {count}
                        </span>
                      )}
                    </>
                  )}
                </>
              );

              const base = cx(
                "group relative flex h-11 items-center gap-3 rounded-xl px-1.5 transition-colors duration-200",
                active ? "bg-white/[0.07] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]" : "hover:bg-white/[0.035]",
                collapsed && "justify-center px-0",
              );

              return (
                <li key={item.label}>
                  <Link
                      href={item.href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={base}
                    >
                      {inner}
                    </Link>
                </li>
              );
            })}
    </ul>
  );
}

function AccountBlock({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const user = useUser();
  const email = user?.email ?? "";
  const initials = email ? email.slice(0, 2).toUpperCase() : "··";
  return (
    <div className={cx("space-y-1 border-t border-white/[0.07] pt-3", collapsed && "flex flex-col items-center")}>
      {!collapsed && (
        <div className="mb-2">
          <UsageMeter onNavigate={onNavigate} />
        </div>
      )}
      <div className={cx("flex items-center gap-3 rounded-xl px-1.5 py-2", collapsed && "justify-center px-0")} title={collapsed ? email : undefined}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-linear-to-b from-night-3 to-night-2 text-[12px] font-semibold text-white ring-1 ring-white/15">
          {initials}
        </span>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-white">{email || "Carregando conta…"}</p>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={signOut}
        title={collapsed ? "Sair da conta" : undefined}
        className={cx(
          "group flex h-9 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] text-haze transition-colors hover:bg-white/[0.04] hover:text-white",
          collapsed && "w-9 justify-center px-0",
        )}
      >
        <IconArrowLeft size={16} className="transition-transform duration-300 group-hover:-translate-x-0.5" />
        {!collapsed && "Sair da conta"}
      </button>
    </div>
  );
}

/** Navegação lateral (desktop) + barra superior com gaveta (celular/tablet). */
export function AppSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <>
      {/* Desktop */}
      <aside
        className={cx(
          "on-night relative hidden shrink-0 flex-col overflow-hidden bg-night px-3 pb-3 pt-4 text-white transition-[width] duration-300 ease-[var(--ease-out-expo)] lg:flex",
          collapsed ? "w-[68px]" : "w-[244px]",
        )}
      >
        {/* luz discreta da marca */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 size-64 rounded-full bg-[radial-gradient(closest-side,rgba(31,91,255,0.22),transparent)]"
        />

        <div className={cx("relative flex h-10 items-center", collapsed ? "justify-center" : "justify-between pl-2")}>
          {!collapsed && (
            <Link href="/radar" aria-label="Fluxen Radar — Radar" className="rounded-md">
              <Logo tone="light" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!collapsed}
            className="flex size-8 items-center justify-center rounded-[9px] text-haze/80 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <IconSidebar size={17} />
          </button>
        </div>

        <nav aria-label="Painel" className="relative mt-8 flex-1">
          <NavList collapsed={collapsed} />
        </nav>

        <AccountBlock collapsed={collapsed} />
      </aside>

      {/* Celular / tablet */}
      <div className="on-night flex h-14 shrink-0 items-center justify-between border-b border-white/[0.07] bg-night px-4 text-white lg:hidden">
        <Link href="/radar" aria-label="Fluxen Radar — Radar">
          <Logo tone="light" />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={drawerOpen}
          className="flex size-10 items-center justify-center rounded-[10px] text-white transition-colors hover:bg-white/[0.06]"
        >
          <IconMenu />
        </button>
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setDrawerOpen(false)}
            className="fade-in absolute inset-0 bg-night/60 backdrop-blur-[2px]"
          />
          <div className="drawer-in on-night absolute inset-y-0 left-0 flex w-[min(292px,85vw)] flex-col bg-night px-3 pb-4 pt-4 text-white shadow-2xl">
            <div className="flex h-10 items-center justify-between pl-2">
              <Logo tone="light" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar menu"
                className="flex size-9 items-center justify-center rounded-[10px] text-haze hover:bg-white/[0.06] hover:text-white"
              >
                <IconClose size={18} />
              </button>
            </div>
            <nav aria-label="Painel" className="mt-8 flex-1">
              <NavList collapsed={false} onNavigate={() => setDrawerOpen(false)} />
            </nav>
            <AccountBlock collapsed={false} onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
