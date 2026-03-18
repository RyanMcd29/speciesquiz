import "server-only";

import type { PostgrestError } from "@supabase/supabase-js";

import { HttpError } from "@/lib/http";
import {
  buildQuestionPack,
  buildRoomCode,
  computeScore,
  DEFAULT_ROOM_SETTINGS,
  normalizeNickname,
  sanitizeNickname,
} from "@/lib/game";
import { getSpeciesPool } from "@/lib/species";
import { supabaseAdmin } from "@/lib/supabase-admin";
import type {
  RoomHostRow,
  RoomPlayerRow,
  RoomQuestionRow,
  RoomRow,
  RoomSettings,
  RoomSnapshot,
} from "@/lib/types";
import { parseQuestionOptions, parseRoomSettings } from "@/lib/types";

function ensureNickname(value: string) {
  const nickname = sanitizeNickname(value);

  if (nickname.length < 2) {
    throw new HttpError(400, "Nickname must be at least 2 characters.");
  }

  return nickname;
}

function normalizeCode(value: string) {
  return value.trim().toUpperCase();
}

function isConflict(error: PostgrestError | null) {
  return error?.code === "23505";
}

async function touchRoom(roomId: string) {
  const now = new Date().toISOString();

  const { error } = await supabaseAdmin
    .from("rooms")
    .update({
      updated_at: now,
      last_activity_at: now,
    })
    .eq("id", roomId);

  if (error) {
    throw error;
  }
}

async function getRoomByCode(code: string) {
  const normalizedCode = normalizeCode(code);
  const { data, error } = await supabaseAdmin
    .from("rooms")
    .select("*")
    .eq("code", normalizedCode)
    .maybeSingle<RoomRow>();

  if (error) {
    throw error;
  }

  if (!data) {
    throw new HttpError(404, "Room not found.");
  }

  return data;
}

async function getHost(roomId: string) {
  const { data, error } = await supabaseAdmin
    .from("room_hosts")
    .select("*")
    .eq("room_id", roomId)
    .maybeSingle<RoomHostRow>();

  if (error) {
    throw error;
  }

  return data;
}

async function getPlayers(roomId: string) {
  const { data, error } = await supabaseAdmin
    .from("room_players")
    .select("*")
    .eq("room_id", roomId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .returns<RoomPlayerRow[]>();

  if (error) {
    throw error;
  }

  return data;
}

async function getPlayerBySession(roomId: string, sessionId: string) {
  const { data, error } = await supabaseAdmin
    .from("room_players")
    .select("*")
    .eq("room_id", roomId)
    .eq("session_id", sessionId)
    .maybeSingle<RoomPlayerRow>();

  if (error) {
    throw error;
  }

  return data;
}

async function getQuestionById(questionId: string) {
  const { data, error } = await supabaseAdmin
    .from("room_questions")
    .select("*")
    .eq("id", questionId)
    .maybeSingle<RoomQuestionRow>();

  if (error) {
    throw error;
  }

  return data;
}

async function getAnswerPlayerIds(questionId: string) {
  const { data, error } = await supabaseAdmin
    .from("room_answers")
    .select("player_id")
    .eq("room_question_id", questionId)
    .returns<{ player_id: string }[]>();

  if (error) {
    throw error;
  }

  return data;
}

async function getPlayerAnswerOption(questionId: string, playerId: string) {
  const { data, error } = await supabaseAdmin
    .from("room_answers")
    .select("selected_option")
    .eq("room_question_id", questionId)
    .eq("player_id", playerId)
    .maybeSingle<{ selected_option: string }>();

  if (error) {
    throw error;
  }

  return data?.selected_option ?? null;
}

async function buildUniqueRoomCode() {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = buildRoomCode();
    const { data, error } = await supabaseAdmin
      .from("rooms")
      .select("id")
      .eq("code", code)
      .maybeSingle<{ id: string }>();

    if (error) {
      throw error;
    }

    if (!data) {
      return code;
    }
  }

  throw new HttpError(500, "Unable to allocate a room code.");
}

function resolveSettings(partialSettings?: Partial<RoomSettings>) {
  return parseRoomSettings({
    ...DEFAULT_ROOM_SETTINGS,
    ...partialSettings,
  });
}

export async function createRoom(input: {
  nickname: string;
  sessionId: string;
  settings?: Partial<RoomSettings>;
}) {
  const nickname = ensureNickname(input.nickname);
  const sessionId = input.sessionId.trim();

  if (!sessionId) {
    throw new HttpError(400, "Missing session identifier.");
  }

  const settings = resolveSettings(input.settings);
  const code = await buildUniqueRoomCode();
  const now = new Date().toISOString();

  const { data: room, error: roomError } = await supabaseAdmin
    .from("rooms")
    .insert({
      code,
      status: "lobby",
      settings,
      current_question_index: 0,
      current_question_id: null,
      question_started_at: null,
      question_ends_at: null,
      last_activity_at: now,
      updated_at: now,
    })
    .select("*")
    .single<RoomRow>();

  if (roomError) {
    throw roomError;
  }

  const { error: hostError } = await supabaseAdmin.from("room_hosts").upsert({
    room_id: room.id,
    host_session_id: sessionId,
    created_at: now,
    updated_at: now,
  });

  if (hostError) {
    throw hostError;
  }

  const { error: playerError } = await supabaseAdmin
    .from("room_players")
    .insert({
      room_id: room.id,
      session_id: sessionId,
      nickname,
      normalized_nickname: normalizeNickname(nickname),
      score: 0,
      connected: true,
      eligible_from_question_index: 0,
      last_answered_question_id: null,
      created_at: now,
      updated_at: now,
    });

  if (playerError) {
    throw playerError;
  }

  return {
    code: room.code,
  };
}

export async function joinRoom(input: {
  code: string;
  nickname: string;
  sessionId: string;
}) {
  const room = await getRoomByCode(input.code);
  const nickname = ensureNickname(input.nickname);
  const sessionId = input.sessionId.trim();

  if (!sessionId) {
    throw new HttpError(400, "Missing session identifier.");
  }

  const existingPlayer = await getPlayerBySession(room.id, sessionId);
  const now = new Date().toISOString();

  if (existingPlayer) {
    const { error } = await supabaseAdmin
      .from("room_players")
      .update({
        nickname,
        normalized_nickname: normalizeNickname(nickname),
        connected: true,
        updated_at: now,
      })
      .eq("id", existingPlayer.id);

    if (isConflict(error)) {
      throw new HttpError(409, "That nickname is already taken in this room.");
    }

    if (error) {
      throw error;
    }
  } else {
    const eligibleFromQuestionIndex =
      room.status === "question"
        ? room.current_question_index + 1
        : room.current_question_index;

    const { error } = await supabaseAdmin.from("room_players").insert({
      room_id: room.id,
      session_id: sessionId,
      nickname,
      normalized_nickname: normalizeNickname(nickname),
      score: 0,
      connected: true,
      eligible_from_question_index: eligibleFromQuestionIndex,
      last_answered_question_id: null,
      created_at: now,
      updated_at: now,
    });

    if (isConflict(error)) {
      throw new HttpError(409, "That nickname is already taken in this room.");
    }

    if (error) {
      throw error;
    }
  }

  await touchRoom(room.id);

  return {
    code: room.code,
    snapshot: await getRoomSnapshot({
      code: room.code,
      sessionId,
    }),
  };
}

function ensureHost(hostSessionId: string | undefined, sessionId: string) {
  if (!hostSessionId || hostSessionId !== sessionId) {
    throw new HttpError(403, "Only the host can do that.");
  }
}

export async function startGame(input: { code: string; sessionId: string }) {
  const room = await getRoomByCode(input.code);

  if (room.status === "question" && room.current_question_id) {
    return {
      ok: true,
      snapshot: await getRoomSnapshot({
        code: room.code,
        sessionId: input.sessionId,
      }),
    };
  }

  if (room.status !== "lobby") {
    throw new HttpError(409, "The game has already started.");
  }

  const host = await getHost(room.id);
  ensureHost(host?.host_session_id, input.sessionId);

  const settings = parseRoomSettings(room.settings);
  const speciesRows = await getSpeciesPool();
  const questions = buildQuestionPack(room.id, speciesRows, settings);
  const now = new Date();

  const { error: cleanupError } = await supabaseAdmin
    .from("room_questions")
    .delete()
    .eq("room_id", room.id);

  if (cleanupError) {
    throw cleanupError;
  }

  const { error: insertError } = await supabaseAdmin
    .from("room_questions")
    .insert(questions);

  if (insertError) {
    throw insertError;
  }

  const questionEndsAt = new Date(
    now.getTime() + settings.questionDurationMs,
  ).toISOString();

  const { error: roomError } = await supabaseAdmin
    .from("rooms")
    .update({
      settings: {
        ...settings,
        questionCount: questions.length,
        scientificNameRatio: 1,
      },
      status: "question",
      current_question_index: 0,
      current_question_id: questions[0]?.id ?? null,
      question_started_at: now.toISOString(),
      question_ends_at: questionEndsAt,
      last_activity_at: now.toISOString(),
      updated_at: now.toISOString(),
    })
    .eq("id", room.id);

  if (roomError) {
    await supabaseAdmin.from("room_questions").delete().eq("room_id", room.id);
    throw roomError;
  }

  return {
    ok: true,
    snapshot: await getRoomSnapshot({
      code: room.code,
      sessionId: input.sessionId,
    }),
  };
}

export async function submitAnswer(input: {
  code: string;
  sessionId: string;
  selectedOption: string;
}) {
  const room = await getRoomByCode(input.code);

  if (room.status !== "question" || !room.current_question_id) {
    throw new HttpError(409, "There is no active question.");
  }

  const player = await getPlayerBySession(room.id, input.sessionId);
  if (!player) {
    throw new HttpError(403, "Join the room before answering.");
  }

  if (player.eligible_from_question_index > room.current_question_index) {
    throw new HttpError(403, "You joined too late for this question.");
  }

  const question = await getQuestionById(room.current_question_id);
  if (!question) {
    throw new HttpError(500, "Current question is missing.");
  }

  const options = parseQuestionOptions(question.options);
  if (!options.choices.some((choice) => choice.label === input.selectedOption)) {
    throw new HttpError(400, "Pick one of the available answers.");
  }

  const now = new Date();
  const questionEndsAt = room.question_ends_at
    ? new Date(room.question_ends_at)
    : null;

  if (questionEndsAt && now > questionEndsAt) {
    throw new HttpError(409, "This question has already closed.");
  }

  const responseMs = Math.max(
    0,
    room.question_started_at
      ? now.getTime() - new Date(room.question_started_at).getTime()
      : 0,
  );
  const isCorrect = input.selectedOption === options.correctOption;
  const questionDurationMs = parseRoomSettings(room.settings).questionDurationMs;
  const scoreAwarded = isCorrect
    ? computeScore(responseMs, questionDurationMs)
    : 0;
  const timestamp = now.toISOString();

  const { error: answerError } = await supabaseAdmin.from("room_answers").insert({
    room_id: room.id,
    room_question_id: question.id,
    player_id: player.id,
    selected_option: input.selectedOption,
    is_correct: isCorrect,
    response_ms: responseMs,
    score_awarded: scoreAwarded,
    created_at: timestamp,
  });

  if (answerError) {
    if (isConflict(answerError)) {
      throw new HttpError(409, "You already answered this question.");
    }

    throw answerError;
  }

  const { error: playerError } = await supabaseAdmin
    .from("room_players")
    .update({
      score: player.score + scoreAwarded,
      last_answered_question_id: question.id,
      updated_at: timestamp,
    })
    .eq("id", player.id);

  if (playerError) {
    await supabaseAdmin
      .from("room_answers")
      .delete()
      .eq("room_question_id", question.id)
      .eq("player_id", player.id);
    throw playerError;
  }

  await touchRoom(room.id);

  return {
    ok: true,
    isCorrect,
    scoreAwarded,
    snapshot: await getRoomSnapshot({
      code: room.code,
      sessionId: input.sessionId,
    }),
  };
}

export async function advanceRoom(input: { code: string; sessionId: string }) {
  const room = await getRoomByCode(input.code);
  const host = await getHost(room.id);
  ensureHost(host?.host_session_id, input.sessionId);

  const settings = parseRoomSettings(room.settings);
  const now = new Date();

  if (room.status === "question") {
    const leaderboardEndsAt = new Date(
      now.getTime() + settings.leaderboardDurationMs,
    ).toISOString();

    const { error } = await supabaseAdmin
      .from("rooms")
      .update({
        status: "leaderboard",
        question_started_at: now.toISOString(),
        question_ends_at: leaderboardEndsAt,
        last_activity_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq("id", room.id);

    if (error) {
      throw error;
    }

    return {
      ok: true,
      snapshot: await getRoomSnapshot({
        code: room.code,
        sessionId: input.sessionId,
      }),
    };
  }

  if (room.status === "leaderboard") {
    const nextQuestionIndex = room.current_question_index + 1;
    const { data: nextQuestion, error: nextQuestionError } = await supabaseAdmin
      .from("room_questions")
      .select("*")
      .eq("room_id", room.id)
      .eq("order_index", nextQuestionIndex)
      .maybeSingle<RoomQuestionRow>();

    if (nextQuestionError) {
      throw nextQuestionError;
    }

    if (!nextQuestion) {
      const { error } = await supabaseAdmin
        .from("rooms")
        .update({
          status: "finished",
          current_question_id: null,
          question_started_at: null,
          question_ends_at: null,
          last_activity_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq("id", room.id);

      if (error) {
        throw error;
      }

      return {
        ok: true,
        snapshot: await getRoomSnapshot({
          code: room.code,
          sessionId: input.sessionId,
        }),
      };
    }

    const questionEndsAt = new Date(
      now.getTime() + settings.questionDurationMs,
    ).toISOString();

    const { error } = await supabaseAdmin
      .from("rooms")
      .update({
        status: "question",
        current_question_index: nextQuestionIndex,
        current_question_id: nextQuestion.id,
        question_started_at: now.toISOString(),
        question_ends_at: questionEndsAt,
        last_activity_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq("id", room.id);

    if (error) {
      throw error;
    }

    return {
      ok: true,
      snapshot: await getRoomSnapshot({
        code: room.code,
        sessionId: input.sessionId,
      }),
    };
  }

  throw new HttpError(409, "This room cannot advance right now.");
}

export async function getRoomSnapshot(input: {
  code: string;
  sessionId?: string | null;
}): Promise<RoomSnapshot> {
  const room = await getRoomByCode(input.code);
  const [host, players] = await Promise.all([getHost(room.id), getPlayers(room.id)]);
  const me =
    input.sessionId?.trim()
      ? players.find((player) => player.session_id === input.sessionId?.trim()) ??
        null
      : null;
  const currentQuestion = room.current_question_id
    ? await getQuestionById(room.current_question_id)
    : null;
  const [answerRows, myAnswerOption] = currentQuestion
    ? await Promise.all([
        getAnswerPlayerIds(currentQuestion.id),
        me ? getPlayerAnswerOption(currentQuestion.id, me.id) : Promise.resolve(null),
      ])
    : [[], null];
  const settings = parseRoomSettings(room.settings);
  const isHost = host?.host_session_id === input.sessionId?.trim();

  const answeredSet = new Set(answerRows.map((answer) => answer.player_id));
  const eligiblePlayers = players.filter(
    (player) => player.eligible_from_question_index <= room.current_question_index,
  );

  return {
    room: {
      id: room.id,
      code: room.code,
      status: room.status,
      currentQuestionIndex: room.current_question_index,
      totalQuestions: settings.questionCount,
      phaseEndsAt: room.question_ends_at,
      settings,
      isHost,
    },
    me: me
      ? {
          id: me.id,
          nickname: me.nickname,
          score: me.score,
        }
      : null,
    players: players.map((player) => ({
      id: player.id,
      nickname: player.nickname,
      score: player.score,
      connected: player.connected,
      isHost: host?.host_session_id === player.session_id,
      eligibleForCurrentQuestion:
        player.eligible_from_question_index <= room.current_question_index,
      answeredCurrentQuestion: answeredSet.has(player.id),
    })),
    currentQuestion: currentQuestion
      ? (() => {
          const options = parseQuestionOptions(currentQuestion.options);

          return {
            id: currentQuestion.id,
            orderIndex: currentQuestion.order_index,
            imagePath: currentQuestion.image_path,
            category: currentQuestion.category,
            commonName: currentQuestion.common_name,
            scientificName: currentQuestion.correct_scientific_name,
            scientificNameSource: options.scientificNameSource,
            verificationStatus: options.verificationStatus,
            rank: options.rank,
            prompt: options.prompt,
            description: options.description,
            questionType: options.questionType,
            accent: options.accent,
            choices: options.choices.map((choice) => ({
              id: choice.id,
              label: choice.label,
            })),
            selectedOption: myAnswerOption,
            correctOption:
              room.status === "question" ? null : options.correctOption,
            responsesCount: answerRows.length,
            eligiblePlayers: eligiblePlayers.length,
          };
        })()
      : null,
  };
}
