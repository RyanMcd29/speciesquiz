import { NextResponse } from "next/server";
import { z } from "zod";

import {
  assertAllowedOrigin,
  getErrorMessage,
  getErrorStatus,
  logRouteError,
  withNoStoreHeaders,
} from "@/lib/http";
import { createRoom } from "@/lib/rooms";

const createRoomSchema = z.object({
  nickname: z.string().min(1),
  sessionId: z.string().min(1),
  settings: z
    .object({
      questionCount: z.number().int().min(4).max(112).optional(),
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
