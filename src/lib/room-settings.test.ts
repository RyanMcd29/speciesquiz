import { describe, expect, it } from "vitest";

import { HttpError } from "@/lib/http";
import {
  DEFAULT_ROOM_SETTINGS,
  buildValidatedRoomSettings,
  countAvailableQuestions,
  ensureRoomSettingsMutable,
} from "@/lib/room-settings";
import type { SpeciesRow } from "@/lib/types";

const playableSpecies = [
  { category: "fish" },
  { category: "fish" },
  { category: "fish" },
  { category: "invertebrate" },
  { category: "invertebrate" },
  { category: "seaweed" },
] satisfies Array<Pick<SpeciesRow, "category">>;

describe("room settings validation", () => {
  it("counts available questions inside the selected categories", () => {
    expect(countAvailableQuestions(playableSpecies, ["fish", "seaweed"])).toBe(4);
  });

  it("merges defaults with a valid host-selected round count", () => {
    const settings = buildValidatedRoomSettings({
      currentSettings: DEFAULT_ROOM_SETTINGS,
      partialSettings: { questionCount: 5 },
      speciesRows: playableSpecies,
    });

    expect(settings.questionCount).toBe(5);
    expect(settings.questionDurationMs).toBe(DEFAULT_ROOM_SETTINGS.questionDurationMs);
    expect(settings.categories).toEqual(DEFAULT_ROOM_SETTINGS.categories);
  });

  it("rejects round counts above the playable deck capacity", () => {
    expect(() =>
      buildValidatedRoomSettings({
        currentSettings: DEFAULT_ROOM_SETTINGS,
        partialSettings: { questionCount: 7 },
        speciesRows: playableSpecies,
      }),
    ).toThrowError("Only 6 playable rounds are available for the selected deck.");
  });

  it("rejects decks that do not have enough playable species", () => {
    expect(() =>
      buildValidatedRoomSettings({
        currentSettings: DEFAULT_ROOM_SETTINGS,
        partialSettings: { categories: ["seaweed"], questionCount: 4 },
        speciesRows: playableSpecies,
      }),
    ).toThrowError("Not enough playable species are available to build this deck.");
  });

  it("blocks settings changes after the lobby phase", () => {
    expect(() => ensureRoomSettingsMutable("question")).toThrow(HttpError);
    expect(() => ensureRoomSettingsMutable("question")).toThrowError(
      "Settings can only be changed before the game starts.",
    );
  });
});
