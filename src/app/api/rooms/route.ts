import { NextResponse } from "next/server";
import { z } from "zod";

import {
  assertAllowedOrigin,
  getErrorMessage,
  getErrorStatus,
  logRouteError,
  withNoStoreHeaders,
} from "@/lib/http";
import { MAX_QUESTION_COUNT, MIN_QUESTION_COUNT } from "@/lib/room-settings";
import { createRoom } from "@/lib/rooms";

const createRoomSchema = z.object({
  nickname: z.string().min(1),
  sessionId: z.string().min(1),
  settings: z
    .object({
      questionCount: z
        .number()
        .int()
        .min(MIN_QUESTION_COUNT)
        .max(MAX_QUESTION_COUNT)
        .optional(),
    })
    .partial()
    .optional(),
});

export async function POST(request: Request) {
  try {
    assertAllowedOrigin(request);
    const body = createRoomSchema.parse(await request.json());
    const result = await createRoom(body);
    return NextResponse.json(result, {
      headers: withNoStoreHeaders(),
    });
  } catch (error) {
    logRouteError(error);
    return NextResponse.json(
      { error: getErrorMessage(error) },
      {
        status: getErrorStatus(error),
        headers: withNoStoreHeaders(),
      },
    );
  }
}
