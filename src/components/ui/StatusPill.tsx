import type { ReactNode } from "react";

type StatusPillProps = {
  label: string;
  variant?: "primary" | "accent" | "danger" | "muted";
  icon?: ReactNode;
};

const variantStyles: Record<NonNullable<StatusPillProps["variant"]>, string> = {
  primary: "bg-cyan-500/15 text-cyan-300 border border-cyan-500/40",
  accent: "bg-pink-500/15 text-pink-300 border border-pink-500/40",
  danger: "bg-rose-500/15 text-rose-200 border border-rose-500/40",
  muted: "bg-white/5 text-slate-200 border border-white/10",
};

export function StatusPill({ label, variant = "muted", icon }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] ${variantStyles[variant]}`}
    >
      {icon}
      {label}
    </span>
  );
}
