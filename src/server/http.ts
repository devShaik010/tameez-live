import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError } from "./errors";
export { ApiError } from "./errors";
export {
  requireUser,
  requireAdmin,
  rateLimit,
  rateLimit as enforceRateLimit,
} from "./auth";

export function ok(data: unknown, status = 200) {
  return NextResponse.json(
    { data },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const expected = process.env.APP_URL;
  if (process.env.NODE_ENV === "production" && !expected)
    throw new Error("APP_URL must be configured");
  const allowed = new URL(expected || request.url).origin;
  if (
    !origin ||
    origin !== allowed ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    throw new ApiError(403, "Request origin is not allowed", "ORIGIN_REJECTED");
  }
}
export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 1048576) throw new ApiError(413, "Request is too large");
  let text: string;
  try {
    text = await request.text();
  } catch {
    throw new ApiError(400, "Invalid request body");
  }
  if (text.length > 1048576) throw new ApiError(413, "Request is too large");
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new ApiError(400, "Invalid JSON");
  }
  const result = schema.safeParse(input);
  if (!result.success)
    throw new ApiError(
      400,
      result.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; "),
      "VALIDATION_ERROR",
    );
  return result.data;
}
export function handle<T extends unknown[]>(
  fn: (...args: T) => Promise<Response>,
) {
  return async (...args: T): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof ApiError)
        return NextResponse.json(
          { error: error.message, code: error.code },
          { status: error.status },
        );
      const pgError = error as { code?: string };
      if (pgError.code === "23505")
        return NextResponse.json(
          { error: "This record already exists", code: "CONFLICT" },
          { status: 409 },
        );
      if (["23503", "23514", "22P02", "22003"].includes(pgError.code || ""))
        return NextResponse.json(
          { error: "The requested change is invalid", code: "INVALID_CHANGE" },
          { status: 400 },
        );
      console.error("API error", error);
      return NextResponse.json(
        {
          error: "Something went wrong. Please try again.",
          code: "SERVER_ERROR",
        },
        { status: 500 },
      );
    }
  };
}
