import { HttpError } from "@/lib/http";
import type { RoomSettings, RoomStatus, SpeciesRow } from "@/lib/types";
import { parseRoomSettings } from "@/lib/types";

export const MIN_QUESTION_COUNT = 4;
export const MAX_QUESTION_COUNT = 112;

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  questionCount: 112,
  questionDurationMs: 15_000,
  leaderboardDurationMs: 4_500,
  scientificNameRatio: 1,
  categories: ["fish", "invertebrate", "seaweed"],
};

export function resolveRoomSettings(partialSettings?: Partial<RoomSettings>) {
  return parseRoomSettings({
    ...DEFAULT_ROOM_SETTINGS,
    ...partialSettings,
  });
}

export function countAvailableQuestions(
  speciesRows: Array<Pick<SpeciesRow, "category">>,
  categories: RoomSettings["categories"],
) {
  const categorySet = new Set(categories);

  return speciesRows.filter((row) => categorySet.has(row.category)).length;
}

export function ensureRoomSettingsMutable(status: RoomStatus) {
  if (status !== "lobby") {
    throw new HttpError(409, "Settings can only be changed before the game starts.");
  }
}

export function buildValidatedRoomSettings(input: {
  currentSettings?: Partial<RoomSettings>;
  partialSettings?: Partial<RoomSettings>;
  speciesRows: Array<Pick<SpeciesRow, "category">>;
}) {
  const nextSettings = resolveRoomSettings({
    ...input.currentSettings,
    ...input.partialSettings,
  });
  const availableQuestionCount = countAvailableQuestions(
    input.speciesRows,
    nextSettings.categories,
  );

  if (availableQuestionCount < MIN_QUESTION_COUNT) {
    throw new HttpError(
      409,
      "Not enough playable species are available to build this deck.",
    );
  }

  if (nextSettings.questionCount > availableQuestionCount) {
    throw new HttpError(
      400,
      `Only ${availableQuestionCount} playable rounds are available for the selected deck.`,
    );
  }

  return nextSettings;
}
