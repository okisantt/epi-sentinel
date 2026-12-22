"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";

type Tone = "primary" | "outline" | "ghost" | "danger";

const TONES: Record<Tone, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  outline: "border border-line bg-white hover:bg-wash",
  ghost: "text-muted hover:bg-wash hover:text-ink",
  danger: "bg-danger text-white hover:brightness-90",
};

const SIZES = { md: "min-h-10 px-4 text-sm", sm: "min-h-8 px-3 text-xs", icon: "min-h-10 px-2.5 text-sm" } as const;

export function Button({ tone = "primary", size = "md", className = "", ...props }: ComponentProps<"button"> & { tone?: Tone; size?: keyof typeof SIZES }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:opacity-55 ${SIZES[size]} ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}

export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div className={`rounded-xl border border-line bg-white shadow-card ${className}`} {...props} />;
}

export function PageHeader({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-0.5 text-muted">{description}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

const BADGES = {
  neutral: "bg-wash text-ink",
  outline: "border border-line bg-white text-ink",
  brand: "bg-brand text-white",
  danger: "bg-danger-soft text-danger",
  warn: "bg-warn-soft text-warn",
  good: "bg-good-soft text-good",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof BADGES; children: ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${BADGES[tone]}`}>{children}</span>;
}

const CONTROL =
  "w-full min-h-10 rounded-lg border border-line bg-white px-3 py-2 text-sm placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-3 focus:ring-brand/15 aria-invalid:border-danger";

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (props: { id: string; className: string; "aria-invalid"?: true; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {children({ id, className: CONTROL, ...(error ? { "aria-invalid": true as const } : {}), ...(note ? { "aria-describedby": `${id}-note` } : {}) })}
      {note && <p id={`${id}-note`} className={`mt-1 text-xs ${error ? "font-medium text-danger" : "text-muted"}`}>{note}</p>}
    </div>
  );
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={`${CONTROL} sm:max-w-xs`}
    />
  );
}

export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (value: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-sm font-medium text-muted transition-colors hover:text-ink aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-dark"
        >
          {option.label}
          {option.count !== undefined && <span className="tabular-nums opacity-70">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Dialog({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      className={`w-[calc(100vw-2rem)] ${wide ? "max-w-2xl" : "max-w-lg"} rounded-2xl bg-white p-0 text-ink shadow-2xl`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
        <h2 id={titleId} className="text-lg font-bold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Fechar" className="-mr-2 rounded-lg p-2 text-muted hover:bg-wash hover:text-ink"><X size={18} /></button>
      </div>
      <div className="max-h-[calc(100dvh-9rem)] overflow-y-auto px-6 py-5">{children}</div>
    </dialog>
  );
}

export function FormActions({ pending, label, onCancel }: { pending: boolean; label: string; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button tone="outline" onClick={onCancel}>Cancelar</Button>
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : label}</Button>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  return <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm font-medium text-danger">{message}</p>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</p>}
    </div>
  );
}

export const TH = "px-4 py-3 text-left text-xs font-semibold text-muted first:pl-6 last:pr-6";
export const TD = "px-4 py-3.5 align-middle text-sm first:pl-6 last:pr-6";
