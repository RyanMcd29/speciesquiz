import type { ComponentProps } from "react";

import { Leaderboard } from "@/components/Leaderboard";
import { PlayerList } from "@/components/PlayerList";

type RoomLobbyAsideProps = {
  playerList: ComponentProps<typeof PlayerList>["players"];
  leaderboardEntries: ComponentProps<typeof Leaderboard>["entries"];
};

export function RoomLobbyAside({
  playerList,
  leaderboardEntries,
}: RoomLobbyAsideProps) {
  return (
    <div className="space-y-6">
      <PlayerList players={playerList} />
      <Leaderboard entries={leaderboardEntries} />
    </div>
  );
}
