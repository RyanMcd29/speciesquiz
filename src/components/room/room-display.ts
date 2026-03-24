import type { CurrentQuestionSnapshot, RoomSnapshot } from "@/lib/types";

export function formatRoomStatus(status: RoomSnapshot["room"]["status"]) {
  if (status === "lobby") {
    return "Lobby";
  }

  if (status === "question") {
    return "In progress";
  }

  if (status === "leaderboard") {
    return "Reveal";
  }

  return "Finished";
}

export function getVerificationVariant(status: string) {
  if (status === "reviewed" || status === "verified") {
    return "primary" as const;
  }

  if (status === "needs_review" || status === "corrupt_asset") {
    return "danger" as const;
  }

  return "muted" as const;
}

export function formatQuestionDifficulty(status: string) {
  if (status === "reviewed" || status === "verified") {
    return undefined;
  }

  return status.replaceAll("_", " ");
}

export function formatScientificNameSource(
  source: CurrentQuestionSnapshot["scientificNameSource"],
) {
  if (source === "raw") {
    return "Raw-name fallback";
  }

  if (source === "fallback") {
    return "Synthetic fallback";
  }

  return "Accepted name";
}
