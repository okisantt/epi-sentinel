"use client";

import { ChartNoAxesColumn, ClipboardCheck, Download, History, KeyRound, LogOut, Menu, Package, Shield, UserRound, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ROLE_LABEL } from "@/lib/labels";
import { ToastProvider } from "./toast";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: ChartNoAxesColumn },
  { href: "/epis", label: "EPIs", icon: Package },
  { href: "/entregas", label: "Entregas", icon: Download },
  { href: "/colaboradores", label: "Colaboradores", icon: Users },
  { href: "/inspecoes", label: "Inspeções", icon: ClipboardCheck },
  { href: "/auditoria", label: "Auditoria", icon: History },
  { href: "/acessos", label: "Acessos", icon: KeyRound, admin: true },
];

export function Shell({ user, children }: { user: { name: string; role: keyof typeof ROLE_LABEL }; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function leave() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const brand = (
    <div className="flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-xl bg-brand text-white"><Shield size={21} /></span>
      <span>
        <strong className="block text-lg leading-tight">EPI Sentinel</strong>
        <span className="text-xs text-muted">Gestão de EPIs</span>
      </span>
    </div>
  );

  return (
    <ToastProvider>
      <div className="lg:flex">
        <div className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-white px-4 lg:hidden">
          {brand}
          <button type="button" aria-expanded={open} aria-controls="menu" aria-label={open ? "Fechar menu" : "Abrir menu"} onClick={() => setOpen(!open)} className="rounded-lg p-2.5 hover:bg-wash">
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        <aside
          id="menu"
          className={`no-print ${open ? "flex" : "hidden"} fixed inset-x-0 bottom-0 top-16 z-20 flex-col border-line bg-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:border-r`}
        >
          <div className="hidden border-b border-line px-6 py-3 lg:block">{brand}</div>
          <nav aria-label="Principal" className="flex-1 space-y-1 overflow-y-auto p-4">
            {NAV.filter((item) => !item.admin || user.role === "admin").map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={path.startsWith(href) ? "page" : undefined}
                className="flex h-12 items-center gap-3 rounded-lg px-4 text-[15px] text-ink/85 transition-colors hover:bg-wash aria-[current=page]:bg-brand aria-[current=page]:font-medium aria-[current=page]:text-white"
              >
                <Icon size={20} strokeWidth={1.9} /> {label}
              </Link>
            ))}
          </nav>
          <div className="border-t border-line p-4">
            <div className="mb-3 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand"><UserRound size={19} /></span>
              <span className="min-w-0">
                <strong className="block truncate text-[15px] leading-tight">{user.name}</strong>
                <span className="text-xs text-muted">{ROLE_LABEL[user.role]}</span>
              </span>
            </div>
            <button type="button" onClick={leave} className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-line text-sm font-semibold hover:bg-wash">
              <LogOut size={16} /> Sair
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">{children}</main>
      </div>
    </ToastProvider>
  );
}
