import { NextResponse } from "next/server";

import {
  getErrorMessage,
  getErrorStatus,
  logRouteError,
  withNoStoreHeaders,
} from "@/lib/http";
import { getRoomSnapshot } from "@/lib/rooms";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    code: string;
  }>;
};

export async function GET(request: Request, context: RouteContext) {
  try {
    const { code } = await context.params;
    const searchParams = new URL(request.url).searchParams;
    const sessionId = searchParams.get("sessionId");
    const snapshot = await getRoomSnapshot({ code, sessionId });
    return NextResponse.json(snapshot, {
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
