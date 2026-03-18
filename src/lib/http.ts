import { ZodError } from "zod";

export class HttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

export function assertAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin");

  if (!origin) {
    return;
  }

  if (origin !== new URL(request.url).origin) {
    throw new HttpError(403, "Invalid request origin.");
  }
}

export function withNoStoreHeaders(headers?: HeadersInit) {
  const nextHeaders = new Headers(headers);
  nextHeaders.set("Cache-Control", "no-store, max-age=0");
  return nextHeaders;
}

export function getErrorMessage(error: unknown) {
  if (error instanceof HttpError) {
    return error.message;
  }

  if (error instanceof ZodError) {
    return "Invalid request payload.";
  }

  return "Unexpected server error.";
}

export function getErrorStatus(error: unknown) {
  if (error instanceof HttpError) {
    return error.status;
  }

  if (error instanceof ZodError) {
    return 400;
  }

  return 500;
}

export function logRouteError(error: unknown) {
  if (error instanceof HttpError || error instanceof ZodError) {
    return;
  }

  console.error(error);
}
