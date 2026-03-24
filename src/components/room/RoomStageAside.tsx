import type { ComponentProps } from "react";

import { Leaderboard } from "@/components/Leaderboard";
import { PlayerList } from "@/components/PlayerList";
import { StatusPill } from "@/components/ui/StatusPill";
import {
  formatScientificNameSource,
  getVerificationVariant,
} from "@/components/room/room-display";
import type { RoomSnapshot } from "@/lib/types";

type RoomStageAsideProps = {
  roomStatus: RoomSnapshot["room"]["status"];
  currentQuestion: RoomSnapshot["currentQuestion"];
  playerList: ComponentProps<typeof PlayerList>["players"];
  leaderboardEntries: ComponentProps<typeof Leaderboard>["entries"];
};

export function RoomStageAside({
  roomStatus,
  currentQuestion,
  playerList,
  leaderboardEntries,
}: RoomStageAsideProps) {
  return (
    <div className="space-y-4">
      {roomStatus === "question" ? (
        <PlayerList players={playerList} dense title="Live players" />
      ) : (
        <Leaderboard entries={leaderboardEntries} dense title="Standings" />
      )}

      {currentQuestion && (
        <section className="space-y-3 rounded-[24px] border border-white/10 bg-slate-900/30 p-4 backdrop-blur-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-400">
            Catalog Notes
          </p>
          <div className="flex flex-wrap gap-2">
            <StatusPill
              label={currentQuestion.verificationStatus.replaceAll("_", " ")}
              variant={getVerificationVariant(currentQuestion.verificationStatus)}
            />
            <StatusPill
              label={`Rank: ${currentQuestion.rank}`}
              variant={currentQuestion.rank === "species" ? "muted" : "danger"}
            />
            {currentQuestion.scientificNameSource !== "accepted" && (
              <StatusPill
                label={formatScientificNameSource(currentQuestion.scientificNameSource)}
                variant="accent"
              />
            )}
          </div>
          {roomStatus !== "question" && (
            <PlayerList players={playerList} dense title="Players" />
          )}
        </section>
      )}
    </div>
  );
}
