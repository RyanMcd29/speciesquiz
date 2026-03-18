import { StatusPill } from "./ui/StatusPill";

type Player = {
  nickname: string;
  connected: boolean;
  score?: number;
  status?: string;
  isHost?: boolean;
};

type PlayerListProps = {
  players: Player[];
  title?: string;
  dense?: boolean;
};

export function PlayerList({ players, title = "Players", dense = false }: PlayerListProps) {
  return (
    <section className="space-y-3">
      <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">{title}</p>
      <div className={`space-y-2 rounded-[24px] border border-white/10 bg-slate-900/30 p-4 backdrop-blur-xl ${dense ? "max-h-[40vh] overflow-y-auto" : ""}`}>
        {players.map((player) => (
          <div key={player.nickname} className="flex items-center justify-between gap-3 rounded-2xl border border-white/5 bg-white/5 px-3 py-2 text-sm text-slate-200">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${player.connected ? "bg-emerald-400" : "bg-rose-400/70"}`}
              />
              <span className="font-semibold">{player.nickname}</span>
              {player.isHost && <StatusPill label="Host" variant="primary" />}
            </div>
            <div className="flex items-center gap-2">
              {player.status && <StatusPill label={player.status} variant="muted" />}
              {typeof player.score === "number" && <span className="text-lg font-semibold">{player.score}</span>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
