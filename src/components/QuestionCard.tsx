import Image from "next/image";
import type { ReactNode } from "react";
import { Countdown } from "./ui/Countdown";
import { StatusPill } from "./ui/StatusPill";

type Timer = {
  seconds?: number;
  endsAt?: string | null;
  label?: string;
};

type QuestionCardProps = {
  speciesName?: string;
  scientificName?: string;
  questionPrompt: string;
  imageSrc: string;
  questionType: "image" | "scientific";
  category: string;
  difficulty?: string;
  timer?: Timer;
  footer?: ReactNode;
  status?: string;
};

export function QuestionCard({
  speciesName,
  scientificName,
  questionPrompt,
  imageSrc,
  questionType,
  category,
  difficulty,
  timer,
  footer,
  status,
}: QuestionCardProps) {
  const questionLabel = questionType === "image" ? "Identify the species" : "Scientific name";

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 rounded-[28px] border border-white/10 bg-slate-900/60 p-5 shadow-[0_20px_70px] shadow-slate-950/45 backdrop-blur-md">
      <div className="grid h-full min-h-0 grid-rows-[minmax(260px,1fr)_auto] gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)] lg:grid-rows-1 lg:gap-6">
        <div className="relative h-full min-h-0 overflow-hidden rounded-2xl border border-white/5 bg-slate-950/60 shadow-inner shadow-slate-950/20">
          <div className="relative h-full w-full p-3">
            <Image
              src={imageSrc}
              alt={speciesName ?? "Species image"}
              fill
              className="object-contain object-center"
              sizes="(max-width: 1024px) 100vw, 55vw"
              priority
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 rounded-full border border-white/20 bg-black/30 px-4 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-slate-200">
            {category}
          </div>
        </div>
        <div className="flex h-full min-h-0 flex-col gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <StatusPill
                label={questionLabel}
                variant={questionType === "scientific" ? "accent" : "primary"}
              />
              {status && <StatusPill label={status} variant="muted" />}
              {timer && (
                <Countdown
                  seconds={timer.seconds}
                  endsAt={timer.endsAt}
                  label={timer.label}
                />
              )}
            </div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">
              {questionType === "image" ? "Species to match" : "Scientific name to recall"}
            </p>
            <h2 className="text-2xl font-semibold text-white sm:text-3xl xl:text-4xl">
              {questionPrompt}
            </h2>
            <p className="text-sm text-slate-300">Answer by selecting the correct label below.</p>
          </div>
          <div className="flex flex-1 min-h-0 flex-col gap-4 overflow-hidden">
            <div className="flex-1 min-h-0 overflow-hidden">{footer}</div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
            {speciesName && (
              <span className="rounded-2xl bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em] text-slate-300">
                {speciesName}
              </span>
            )}
            {scientificName && (
              <span className="text-xs uppercase tracking-[0.4em] text-slate-400">
                {scientificName}
              </span>
            )}
            {difficulty && (
              <StatusPill label={difficulty} variant="muted" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
