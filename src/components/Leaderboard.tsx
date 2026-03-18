import { StatusPill } from "./ui/StatusPill";

type LeaderboardEntry = {
  nickname: string;
  score: number;
  rank?: number;
  status?: string;
  isHost?: boolean;
};

type LeaderboardProps = {
  entries: LeaderboardEntry[];
  title?: string;
  dense?: boolean;
};

export function Leaderboard({ entries, title = "Leaderboard", dense = false }: LeaderboardProps) {
  const [first, second, third, ...rest] = entries;

  const entrySpacing = dense ? "space-y-2" : "space-y-3";

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold uppercase tracking-[0.4em] text-slate-300">{title}</h3>
        <StatusPill label="Live" variant="accent" />
      </div>
      <div
        className={`rounded-[28px] border border-white/10 bg-slate-900/50 p-4 shadow-[0_25px_90px] shadow-slate-900/50 backdrop-blur-xl ${dense ? "max-h-[45vh] overflow-y-auto" : ""}`}
      >
        <div className={entrySpacing}>
          {[first, second, third].map(
            (entry, index) =>
              entry && (
                <div
                  key={entry.nickname}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/5 bg-white/5 px-4 py-3 text-sm text-white"
                >
                  <div>
                    <p className="text-xs uppercase tracking-[0.4em] text-slate-400">#{index + 1}</p>
                    <p className="text-lg font-semibold">{entry.nickname}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-400">{entry.status ?? "Playing"}</p>
                    <p className="text-2xl font-semibold text-white">{entry.score}</p>
                  </div>
                </div>
              ),
          )}
        </div>
        {rest.length > 0 && (
          <div
            className={`mt-4 border-t border-white/10 pt-3 text-sm text-slate-300 ${dense ? "space-y-1" : "space-y-2"}`}
          >
            {rest.map((entry) => (
              <div key={entry.nickname} className="flex items-center justify-between">
                <span className="font-semibold">{entry.nickname}</span>
                <span className="text-slate-500">{entry.score}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
