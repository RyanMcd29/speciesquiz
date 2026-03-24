import type { ReactNode } from "react";

type HeroButton = {
  label: string;
  href: string;
};

type Stat = {
  value: string;
  label: string;
};

type LandingHeroProps = {
  title: string;
  description: string;
  ctaPrimary: HeroButton;
  ctaSecondary?: HeroButton;
  stats?: Stat[];
  accent?: ReactNode;
};

export function LandingHero({
  title,
  description,
  ctaPrimary,
  ctaSecondary,
  stats = [],
  accent,
}: LandingHeroProps) {
  return (
    <section className="relative overflow-hidden rounded-[32px] border border-white/10 bg-gradient-to-br from-slate-900/90 via-zinc-900 to-slate-950/80 p-6 shadow-[0_45px_120px] shadow-indigo-900/40 sm:p-8">
      <div className="absolute -top-16 right-6 hidden h-36 w-36 rounded-full bg-sky-400/30 blur-3xl lg:block" />
      <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-3 lg:max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-cyan-300/70">
            Species Intelligence
          </p>
          <h1 className="text-3xl font-semibold leading-tight text-white tracking-tight sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          <p className="text-base text-slate-200/90 sm:text-lg">{description}</p>
          <div className="flex flex-wrap gap-3">
            <a
              href={ctaPrimary.href}
              className="inline-flex items-center justify-center rounded-full border border-white/30 bg-white px-5 py-2 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:border-white hover:bg-slate-100"
            >
              {ctaPrimary.label}
            </a>
            {ctaSecondary && (
              <a
                href={ctaSecondary.href}
                className="inline-flex items-center justify-center rounded-full border border-white/30 px-5 py-2 text-sm font-semibold text-slate-100 transition hover:-translate-y-0.5 hover:border-white/60"
              >
                {ctaSecondary.label}
              </a>
            )}
          </div>
        </div>
        {accent && (
          <div className="relative flex items-center justify-center rounded-3xl bg-white/5 p-6 text-sm text-slate-100 backdrop-blur-lg">
            {accent}
          </div>
        )}
      </div>
      {stats.length > 0 && (
        <div className="mt-8 grid gap-3 border-t border-white/10 pt-6 text-sm text-slate-300 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label}>
              <p className="text-2xl font-semibold text-white">{stat.value}</p>
              <p className="text-xs uppercase tracking-wide text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
