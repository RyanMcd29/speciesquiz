import { customAlphabet } from "nanoid";

import type {
  QuestionChoice,
  QuestionOptionsPayload,
  RevisionQuestion,
  RoomSettings,
  SpeciesRow,
} from "@/lib/types";

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  questionCount: 112,
  questionDurationMs: 15_000,
  leaderboardDurationMs: 4_500,
  scientificNameRatio: 1,
  categories: ["fish", "invertebrate", "seaweed"],
};

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const roomCode = customAlphabet(ROOM_CODE_ALPHABET, 6);

function shuffle<T>(items: T[]) {
  const copy = [...items];

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }

  return copy;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function normalizeWhitespace(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function resolveScientificName(species: SpeciesRow) {
  const accepted = normalizeWhitespace(species.accepted_scientific_name);
  if (accepted) {
    return { name: accepted, source: "accepted" as const };
  }

  const raw = normalizeWhitespace(species.raw_scientific_name);
  if (raw) {
    return { name: raw, source: "raw" as const };
  }

  return { name: species.id, source: "fallback" as const };
}

function resolveCommonName(species: SpeciesRow) {
  const commonName = normalizeWhitespace(species.common_name);
  if (commonName) {
    return commonName;
  }

  const rawCommonName = normalizeWhitespace(species.raw_common_name);
  if (rawCommonName) {
    return rawCommonName;
  }

  return species.id;
}

function buildChoice(species: SpeciesRow, label: string): QuestionChoice {
  return {
    id: species.id,
    label,
    commonName: resolveCommonName(species),
    scientificName: label,
    category: species.category,
  };
}

export function normalizeNickname(value: string) {
  return normalizeWhitespace(value).toLocaleLowerCase("en-AU");
}

export function sanitizeNickname(value: string) {
  return normalizeWhitespace(value).slice(0, 24);
}

export function buildRoomCode() {
  return roomCode();
}

export function computeScore(responseMs: number, questionDurationMs: number) {
  const remainingRatio = clamp(
    (questionDurationMs - responseMs) / questionDurationMs,
    0,
    1,
  );

  return Math.round(100 + remainingRatio * 900);
}

function buildAccent(category: SpeciesRow["category"]) {
  if (category === "fish") {
    return "reef blue";
  }

  if (category === "invertebrate") {
    return "tidal ember";
  }

  return "kelp green";
}

function getImageDescription(species: SpeciesRow) {
  if (species.verification_status !== "reviewed" || species.rank !== "species") {
    return "This card is included from the full 112-species catalog and may still be under review.";
  }

  if (species.category === "seaweed") {
    return "Study the blades, fronds, and overall silhouette.";
  }

  if (species.category === "invertebrate") {
    return "Watch for body texture, symmetry, and appendages.";
  }

  return "Use body shape, markings, and fin profile.";
}

function chooseDistractors(correct: SpeciesRow, pool: SpeciesRow[]) {
  const remaining = pool.filter((item) => item.id !== correct.id);
  const categoryMatches = remaining.filter((item) => item.category === correct.category);
  const candidateSet = categoryMatches.length >= 3 ? categoryMatches : remaining;

  const correctName = resolveScientificName(correct).name;
  const correctGenus = correctName.split(" ")[0];

  const ranked = candidateSet
    .map((item) => {
      const candidateName = resolveScientificName(item).name;
      const candidateGenus = candidateName.split(" ")[0];

      return {
        item,
        score:
          (candidateGenus === correctGenus ? 4 : 0) -
          Math.abs(candidateName.length - correctName.length) / 10,
      };
    })
    .sort((left, right) => right.score - left.score);

  const picked: SpeciesRow[] = [];
  const seenLabels = new Set<string>([correctName]);
  let usedSameGenus = false;

  for (const candidate of ranked) {
    const candidateName = resolveScientificName(candidate.item).name;
    const candidateGenus = candidateName.split(" ")[0];

    if (seenLabels.has(candidateName)) {
      continue;
    }

    if (candidateGenus === correctGenus) {
      if (usedSameGenus) {
        continue;
      }

      usedSameGenus = true;
    }

    picked.push(candidate.item);
    seenLabels.add(candidateName);

    if (picked.length === 3) {
      break;
    }
  }

  if (picked.length < 3) {
    const fallback = shuffle(remaining).filter(
      (item) =>
        !picked.some((selected) => selected.id === item.id) &&
        !seenLabels.has(resolveScientificName(item).name),
    );

    picked.push(...fallback.slice(0, 3 - picked.length));
  }

  return picked;
}

function buildQuestionModel(species: SpeciesRow, pool: SpeciesRow[]) {
  const { name: correctName, source: scientificNameSource } = resolveScientificName(species);
  const distractors = chooseDistractors(species, pool);

  const choices = shuffle([
    buildChoice(species, correctName),
    ...distractors.map((item) => {
      const { name } = resolveScientificName(item);
      return buildChoice(item, name);
    }),
  ]).map(({ id, label, commonName, scientificName, category }) => ({
    id,
    label,
    commonName,
    scientificName,
    category,
  }));

  return {
    speciesId: species.id,
    imagePath: species.image_path,
    category: species.category,
    commonName: resolveCommonName(species),
    scientificName: correctName,
    scientificNameSource,
    prompt: "What is the scientific name of this species?",
    description: getImageDescription(species),
    accent: buildAccent(species.category),
    verificationStatus: species.verification_status,
    rank: species.rank || "unknown",
    correctOption: correctName,
    choices,
  };
}

type QuestionInsert = {
  id: string;
  room_id: string;
  order_index: number;
  species_id: string;
  image_path: string;
  category: SpeciesRow["category"];
  common_name: string;
  correct_scientific_name: string;
  options: QuestionOptionsPayload;
  created_at: string;
};

function buildQuestion(
  roomId: string,
  orderIndex: number,
  species: SpeciesRow,
  pool: SpeciesRow[],
) {
  const question = buildQuestionModel(species, pool);

  return {
    id: crypto.randomUUID(),
    room_id: roomId,
    order_index: orderIndex,
    species_id: question.speciesId,
    image_path: question.imagePath,
    category: question.category,
    common_name: question.commonName,
    correct_scientific_name: question.scientificName,
    created_at: new Date().toISOString(),
    options: {
      questionType: "image_scientific_name",
      prompt: question.prompt,
      description: question.description,
      accent: question.accent,
      correctOption: question.correctOption,
      verificationStatus: question.verificationStatus,
      rank: question.rank,
      scientificNameSource: question.scientificNameSource,
      choices: question.choices,
    } satisfies QuestionOptionsPayload,
  } satisfies QuestionInsert;
}

export function buildRevisionDeck(
  speciesRows: SpeciesRow[],
  categories: RoomSettings["categories"] = DEFAULT_ROOM_SETTINGS.categories,
) {
  const categorySet = new Set(categories);
  const scopedRows = shuffle(speciesRows.filter((row) => categorySet.has(row.category)));

  if (scopedRows.length < 4) {
    throw new Error("Not enough species in the selected categories to build a revision deck.");
  }

  return scopedRows.map((species, index) => {
    const question = buildQuestionModel(species, scopedRows);

    return {
      id: species.id,
      orderIndex: index,
      speciesId: question.speciesId,
      imagePath: question.imagePath,
      category: question.category,
      commonName: question.commonName,
      scientificName: question.scientificName,
      scientificNameSource: question.scientificNameSource,
      prompt: question.prompt,
      description: question.description,
      accent: question.accent,
      verificationStatus: question.verificationStatus,
      rank: question.rank,
      correctOption: question.correctOption,
      choices: question.choices,
    } satisfies RevisionQuestion;
  });
}

export function buildQuestionPack(
  roomId: string,
  speciesRows: SpeciesRow[],
  settings: RoomSettings,
) {
  const categorySet = new Set(settings.categories);
  const scopedRows = speciesRows.filter((row) => categorySet.has(row.category));
  if (scopedRows.length < 4) {
    throw new Error("Not enough species in the selected categories to build a question pack.");
  }

  const requestedQuestionCount = clamp(settings.questionCount, 4, scopedRows.length);

  if (scopedRows.length < requestedQuestionCount) {
    throw new Error("Not enough species in the selected categories to satisfy the question count.");
  }

  const selectedSpecies = shuffle(scopedRows).slice(0, requestedQuestionCount);

  return selectedSpecies.map((species, index) =>
    buildQuestion(roomId, index, species, scopedRows),
  );
}
