import { z } from "zod";

export const speciesCategorySchema = z.enum(["fish", "invertebrate", "seaweed"]);
export const roomStatusSchema = z.enum([
  "lobby",
  "question",
  "leaderboard",
  "finished",
]);
export const questionTypeSchema = z.enum([
  "image_common_name",
  "image_scientific_name",
]);

export type SpeciesCategory = z.infer<typeof speciesCategorySchema>;
export type RoomStatus = z.infer<typeof roomStatusSchema>;
export type QuestionType = z.infer<typeof questionTypeSchema>;

export interface SpeciesRow {
  id: string;
  image_path: string;
  category: SpeciesCategory;
  common_name: string;
  raw_common_name: string;
  accepted_scientific_name: string;
  raw_scientific_name: string;
  verification_status: string;
  rank: string;
  playable: boolean;
}

export interface RoomRow {
  id: string;
  code: string;
  status: RoomStatus;
  settings: unknown;
  current_question_index: number;
  current_question_id: string | null;
  question_started_at: string | null;
  question_ends_at: string | null;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
}

export interface RoomHostRow {
  room_id: string;
  host_session_id: string;
}

export interface RoomPlayerRow {
  id: string;
  room_id: string;
  session_id: string;
  nickname: string;
  normalized_nickname: string;
  score: number;
  connected: boolean;
  eligible_from_question_index: number;
  last_answered_question_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RoomQuestionRow {
  id: string;
  room_id: string;
  order_index: number;
  species_id: string;
  image_path: string;
  category: SpeciesCategory;
  common_name: string;
  correct_scientific_name: string;
  options: unknown;
  created_at: string;
}

export interface RoomAnswerRow {
  id: string;
  room_id: string;
  room_question_id: string;
  player_id: string;
  selected_option: string;
  is_correct: boolean;
  response_ms: number;
  score_awarded: number;
  created_at: string;
}

export const roomSettingsSchema = z.object({
  questionCount: z.number().int().min(4).max(112),
  questionDurationMs: z.number().int().min(5_000).max(45_000),
  leaderboardDurationMs: z.number().int().min(2_000).max(15_000),
  scientificNameRatio: z.number().min(0).max(1).default(1),
  categories: z.array(speciesCategorySchema).min(1),
});

export type RoomSettings = z.infer<typeof roomSettingsSchema>;

export const questionChoiceSchema = z.object({
  id: z.string(),
  label: z.string().min(1),
  commonName: z.string(),
  scientificName: z.string().min(1),
  category: speciesCategorySchema,
});

export type QuestionChoice = z.infer<typeof questionChoiceSchema>;

export const questionOptionsSchema = z.object({
  questionType: questionTypeSchema,
  prompt: z.string().min(1),
  description: z.string().min(1),
  accent: z.string().min(1),
  correctOption: z.string().min(1),
  verificationStatus: z.string().min(1),
  rank: z.string().min(1),
  scientificNameSource: z.enum(["accepted", "raw", "fallback"]),
  choices: z.array(questionChoiceSchema).length(4),
});

export type QuestionOptionsPayload = z.infer<typeof questionOptionsSchema>;

export interface PlayerSnapshot {
  id: string;
  nickname: string;
  score: number;
  connected: boolean;
  isHost: boolean;
  eligibleForCurrentQuestion: boolean;
  answeredCurrentQuestion: boolean;
}

export interface CurrentQuestionSnapshot {
  id: string;
  orderIndex: number;
  imagePath: string;
  category: SpeciesCategory;
  commonName: string;
  scientificName: string;
  scientificNameSource: "accepted" | "raw" | "fallback";
  prompt: string;
  description: string;
  questionType: QuestionType;
  accent: string;
  verificationStatus: string;
  rank: string;
  choices: Array<{
    id: string;
    label: string;
  }>;
  selectedOption: string | null;
  correctOption: string | null;
  responsesCount: number;
  eligiblePlayers: number;
}

export interface RevisionQuestion {
  id: string;
  orderIndex: number;
  speciesId: string;
  imagePath: string;
  category: SpeciesCategory;
  commonName: string;
  scientificName: string;
  scientificNameSource: "accepted" | "raw" | "fallback";
  prompt: string;
  description: string;
  accent: string;
  verificationStatus: string;
  rank: string;
  correctOption: string;
  choices: QuestionChoice[];
}

export interface RoomSnapshot {
  room: {
    id: string;
    code: string;
    status: RoomStatus;
    currentQuestionIndex: number;
    totalQuestions: number;
    phaseEndsAt: string | null;
    settings: RoomSettings;
    isHost: boolean;
  };
  me: {
    id: string;
    nickname: string;
    score: number;
  } | null;
  players: PlayerSnapshot[];
  currentQuestion: CurrentQuestionSnapshot | null;
}

export function parseRoomSettings(value: unknown) {
  return roomSettingsSchema.parse(value);
}

export function parseQuestionOptions(value: unknown) {
  return questionOptionsSchema.parse(value);
}
