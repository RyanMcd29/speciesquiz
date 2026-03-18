import { StatusPill } from "./ui/StatusPill";

type RoomSetting = {
  label: string;
  value: string;
};

type RoomSummaryProps = {
  roomCode: string;
  status: string;
  category: string;
  playerCount: number;
  roundLabel: string;
  settings?: RoomSetting[];
  highlight?: string;
};

export function RoomSummary({
  roomCode,
  status,
  category,
  playerCount,
  roundLabel,
  settings = [],
  highlight,
}: RoomSummaryProps) {
  return (
    <section className="space-y-4 rounded-[32px] border border-white/10 bg-slate-900/70 p-6 shadow-[0_35px_120px] shadow-slate-950/60 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-slate-400">Room Code</p>
          <p className="text-3xl font-semibold text-white">{roomCode}</p>
        </div>
        <StatusPill label={status} variant={status === "In progress" ? "primary" : "muted"} />
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300">
        <span className="rounded-2xl bg-white/5 px-3 py-1 uppercase tracking-[0.4em] text-slate-300">
          {category}
        </span>
        <span>{playerCount} players</span>
        <span>{roundLabel}</span>
      </div>
      {highlight && (
        <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
          {highlight}
        </div>
      )}
      {settings.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {settings.map((setting) => (
            <div
              key={setting.label}
              className="rounded-2xl border border-white/5 bg-slate-950/40 px-3 py-3 text-xs uppercase tracking-[0.3em] text-slate-400"
            >
              <p className="text-[10px] text-slate-500">{setting.label}</p>
              <p className="mt-1 text-base font-semibold text-white">{setting.value}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
