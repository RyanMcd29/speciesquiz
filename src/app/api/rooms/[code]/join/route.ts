import { NextResponse } from "next/server";
import { z } from "zod";

import {
  assertAllowedOrigin,
  getErrorMessage,
  getErrorStatus,
  logRouteError,
  withNoStoreHeaders,
} from "@/lib/http";
import { joinRoom } from "@/lib/rooms";

const joinRoomSchema = z.object({
  nickname: z.string().min(1),
  sessionId: z.string().min(1),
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
    const body = joinRoomSchema.parse(await request.json());
    const result = await joinRoom({ code, ...body });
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
