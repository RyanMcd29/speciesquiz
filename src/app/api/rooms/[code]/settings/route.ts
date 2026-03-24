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
import { updateRoomSettings } from "@/lib/rooms";

const updateRoomSettingsSchema = z.object({
  sessionId: z.string().min(1),
  settings: z.object({
    questionCount: z.number().int().min(MIN_QUESTION_COUNT).max(MAX_QUESTION_COUNT),
  }),
});

type RouteContext = {
  params: Promise<{
    code: string;
  }>;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    assertAllowedOrigin(request);
    const { code } = await context.params;
    const body = updateRoomSettingsSchema.parse(await request.json());
    const result = await updateRoomSettings({
      code,
      sessionId: body.sessionId,
      settings: body.settings,
    });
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
