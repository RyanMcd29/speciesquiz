import { describe, expect, it } from "vitest";

import { buildQuestionPack } from "@/lib/game";
import { DEFAULT_ROOM_SETTINGS } from "@/lib/room-settings";
import type { SpeciesCategory, SpeciesRow } from "@/lib/types";

function makeSpecies(index: number, category: SpeciesCategory): SpeciesRow {
  return {
    id: `species-${index}`,
    image_path: `/images/species-${index}.jpg`,
    category,
    common_name: `Species ${index}`,
    raw_common_name: `Species ${index}`,
    accepted_scientific_name: `Specius example ${index}`,
    raw_scientific_name: `Specius raw ${index}`,
    verification_status: "reviewed",
    rank: "species",
    playable: true,
  };
}

const speciesRows = [
  makeSpecies(1, "fish"),
  makeSpecies(2, "fish"),
  makeSpecies(3, "fish"),
  makeSpecies(4, "fish"),
  makeSpecies(5, "invertebrate"),
  makeSpecies(6, "invertebrate"),
] satisfies SpeciesRow[];

describe("buildQuestionPack", () => {
  it("returns the requested number of rounds when enough species are available", () => {
    const questions = buildQuestionPack("room-1", speciesRows, {
      ...DEFAULT_ROOM_SETTINGS,
      categories: ["fish"],
      questionCount: 4,
    });

    expect(questions).toHaveLength(4);
  });

  it("clamps to the available number of species when legacy settings exceed capacity", () => {
    const questions = buildQuestionPack("room-1", speciesRows, {
      ...DEFAULT_ROOM_SETTINGS,
      categories: ["fish"],
      questionCount: 10,
    });

    expect(questions).toHaveLength(4);
  });

  it("throws when fewer than four species are available for the selected categories", () => {
    expect(() =>
      buildQuestionPack("room-1", speciesRows, {
        ...DEFAULT_ROOM_SETTINGS,
        categories: ["invertebrate"],
        questionCount: 4,
      }),
    ).toThrowError(
      "Not enough species in the selected categories to build a question pack.",
    );
  });
});
