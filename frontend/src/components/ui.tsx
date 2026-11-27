// Shared UI primitives for the admin console and customer portal
import { useEffect, type ReactNode } from "react";
import { avatarColor, initials } from "../lib/format";
import i18n from "../i18n";

export function PageHeader({ title, sub, children }: { title: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line bg-white px-6 py-3.5">
      <div className="flex items-baseline gap-2 min-w-0">
        <h1 className="text-lg font-semibold text-ink truncate">{title}</h1>
        {sub && <span className="text-sm text-muted">{sub}</span>}
      </div>
      {children && <div className="no-print flex items-center gap-2 flex-shrink-0">{children}</div>}
    </div>
  );
}

const BADGE: Record<string, string> = {
  green: "bg-green-50 text-green-700 border-green-200",
  blue: "bg-brand-light text-brand-dark border-blue-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  gray: "bg-gray-100 text-gray-600 border-gray-200",
  purple: "bg-violet-50 text-violet-700 border-violet-200",
};
export type Tone = keyof typeof BADGE;

export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-semibold ${BADGE[tone]}`}>{children}</span>;
}

export function Avatar({ id, name, size = 32, ring }: { id: number; name?: string | null; size?: number; ring?: string }) {
  return (
    <span className="inline-flex flex-shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.36, background: avatarColor(id), boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }}
      title={name || undefined} aria-hidden={!name}>
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ people, max = 4 }: { people: { id: number; full_name: string }[]; max?: number }) {
  return (
    <div className="flex -space-x-1.5">
      {people.slice(0, max).map(p => <Avatar key={p.id} id={p.id} name={p.full_name} size={22} ring="#fff" />)}
      {people.length > max && (
        <span className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full bg-gray-200 text-[10px] font-semibold text-gray-600 ring-2 ring-white">
          +{people.length - max}
        </span>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 flex-shrink-0 items-center rounded-full transition disabled:opacity-50 ${checked ? "bg-green-500" : "bg-gray-300"}`}>
      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition ${checked ? "translate-x-[18px]" : "translate-x-0.5"}`} />
    </button>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[2000] flex items-start justify-center overflow-y-auto bg-black/30 p-4 pt-16" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={e => e.stopPropagation()}
        className={`w-full ${wide ? "max-w-2xl" : "max-w-lg"} rounded-lg bg-white shadow-xl`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="font-semibold">{title}</h2>
          <button onClick={onClose} className="text-xl leading-none text-muted hover:text-ink" aria-label={i18n.t("Close")}>×</button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-[11px] text-muted">{hint}</span>}
    </label>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-6 py-12 text-center text-sm text-muted">{children}</div>;
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="px-5 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 text-2xl font-semibold text-ink tabular-nums">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] text-muted">{label}</div>
      <div className="text-sm text-ink">{children || "—"}</div>
    </div>
  );
}
