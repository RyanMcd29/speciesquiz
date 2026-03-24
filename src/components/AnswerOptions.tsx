'use client';

import type { MouseEvent } from "react";

export type AnswerOption = {
  value: string;
  label: string;
  hint?: string;
  status?: "correct" | "incorrect" | "pending";
  disabled?: boolean;
};

type AnswerOptionsProps = {
  options: AnswerOption[];
  onSelect?: (value: string) => void;
  isLocked?: boolean;
};

const statusStyles: Record<NonNullable<AnswerOption["status"]>, string> = {
  correct: "border-emerald-400/60 bg-emerald-500/10 text-emerald-200 shadow-[0_0_0_1px] shadow-emerald-200/30",
  incorrect: "border-rose-400/60 bg-rose-500/10 text-rose-200 shadow-[0_0_0_1px] shadow-rose-200/30",
  pending: "border-slate-200/30 bg-white/5 text-white shadow-[0_0_0_1px] shadow-white/10",
};

export function AnswerOptions({ options, onSelect, isLocked }: AnswerOptionsProps) {
  const handleSelect = (value: string) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (isLocked) return;
    onSelect?.(value);
  };

  return (
    <div className="grid h-full grid-cols-2 gap-2 sm:gap-3">
      {options.map((option) => {
        const statusClass = option.status ? statusStyles[option.status] : "border-white/10 bg-white/5 text-white";
        return (
          <button
            type="button"
            key={option.value}
            onClick={handleSelect(option.value)}
            disabled={option.disabled || isLocked}
            className={`flex h-full min-h-[82px] sm:min-h-[92px] flex-col justify-between gap-1 sm:gap-2 rounded-2xl border px-3 py-2.5 text-left text-sm transition hover:-translate-y-0.5 hover:border-white/40 ${statusClass} ${option.disabled ? "cursor-not-allowed opacity-70" : ""} sm:px-4 sm:py-4 sm:text-base`}
          >
            <span className="text-base font-semibold sm:text-lg">{option.label}</span>
            {option.hint && <span className="text-xs uppercase tracking-[0.4em] text-slate-300">{option.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
