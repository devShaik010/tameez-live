import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { query, transaction } from "./db";
import { ApiError } from "./errors";

export type User = {
  id: string;
  email: string;
  name: string;
  role: "customer" | "admin";
};
export const ACCESS_COOKIE = "tameez_access";
export const REFRESH_COOKIE = "tameez_refresh";
const accessSeconds = 15 * 60;
const refreshSeconds = 30 * 86400;
export const hashToken = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function secretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32)
    throw new Error(
      "JWT_SECRET must contain at least 32 characters; generate a random secret",
    );
  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.APP_URL || !process.env.DATABASE_URL)
  )
    throw new Error("Production requires APP_URL and DATABASE_URL");
  if (process.env.APP_URL) {
    const appUrl = new URL(process.env.APP_URL);
    if (!["http:", "https:"].includes(appUrl.protocol))
      throw new Error("APP_URL must be an HTTP(S) URL");
    if (
      process.env.NODE_ENV === "production" &&
      appUrl.protocol !== "https:" &&
      !(
        process.env.ALLOW_INSECURE_LOCAL_HTTP === "true" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(appUrl.hostname)
      )
    )
      throw new Error(
        "Production APP_URL requires HTTPS except explicit localhost development",
      );
  }
  return new TextEncoder().encode(secret);
}
export function cookieValue(request: Request, name: string) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}
function cookieOptions(maxAge: number) {
  const secure =
    process.env.COOKIE_SECURE !== "false" &&
    (process.env.NODE_ENV === "production" ||
      process.env.COOKIE_SECURE === "true");
  if (
    process.env.NODE_ENV === "production" &&
    !secure &&
    process.env.ALLOW_INSECURE_LOCAL_HTTP !== "true"
  )
    throw new Error(
      "Production cookies require HTTPS. For local Docker HTTP only explicitly set ALLOW_INSECURE_LOCAL_HTTP=true",
    );
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}
async function setCookies(
  response: NextResponse,
  user: User,
  sid: string,
  refresh: string,
) {
  const jwt = await new SignJWT({ sid })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuer("tameez-live")
    .setAudience("tameez-store")
    .setIssuedAt()
    .setExpirationTime(`${accessSeconds}s`)
    .sign(secretKey());
  response.cookies.set(ACCESS_COOKIE, jwt, cookieOptions(accessSeconds));
  response.cookies.set(REFRESH_COOKIE, refresh, cookieOptions(refreshSeconds));
  response.headers.set("Cache-Control", "no-store");
}
export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", cookieOptions(0));
  response.cookies.set(REFRESH_COOKIE, "", cookieOptions(0));
}
export async function issueSession(
  response: NextResponse,
  user: User,
  expectedPasswordHash?: string,
) {
  secretKey();
  const sid = randomUUID();
  const token = `${sid}.${randomBytes(32).toString("base64url")}`;
  await transaction(async (client) => {
    const current = await client.query(
      "SELECT password_hash,is_active FROM users WHERE id=$1 FOR UPDATE",
      [user.id],
    );
    if (
      !current.rows[0]?.is_active ||
      (expectedPasswordHash &&
        current.rows[0].password_hash !== expectedPasswordHash)
    ) {
      throw new ApiError(
        401,
        "Credentials changed. Please sign in again.",
        "UNAUTHENTICATED",
      );
    }
    await client.query(
      "INSERT INTO sessions(id,user_id,refresh_token_hash,expires_at) VALUES($1,$2,$3,now()+interval '30 days')",
      [sid, user.id, hashToken(token)],
    );
  });
  await setCookies(response, user, sid, token);
}
export async function requireUser(request: Request): Promise<User> {
  const token = cookieValue(request, ACCESS_COOKIE);
  if (!token) throw new ApiError(401, "Please sign in", "UNAUTHENTICATED");
  let subject: string | undefined;
  let sid: unknown;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
      issuer: "tameez-live",
      audience: "tameez-store",
    });
    subject = payload.sub;
    sid = payload.sid;
  } catch {
    throw new ApiError(
      401,
      "Your session has expired. Please sign in again.",
      "UNAUTHENTICATED",
    );
  }
  if (!subject || typeof sid !== "string")
    throw new ApiError(401, "Invalid session", "UNAUTHENTICATED");
  const { rows } = await query<User>(
    `SELECT u.id,u.email,u.name,u.role FROM users u JOIN sessions s ON s.user_id=u.id
    WHERE u.id=$1 AND s.id=$2 AND u.is_active AND s.revoked_at IS NULL AND s.expires_at>now()`,
    [subject, sid],
  );
  if (!rows[0])
    throw new ApiError(
      401,
      "Your session is no longer active",
      "UNAUTHENTICATED",
    );
  return rows[0];
}
export async function requireAdmin(request: Request) {
  const user = await requireUser(request);
  if (user.role !== "admin")
    throw new ApiError(403, "Administrator access required", "FORBIDDEN");
  return user;
}
export async function rotateSession(request: Request, response: NextResponse) {
  const token = cookieValue(request, REFRESH_COOKIE);
  if (!token || !/^[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/.test(token))
    throw new ApiError(401, "Please sign in again", "UNAUTHENTICATED");
  const sid = token.split(".")[0];
  const oldHash = hashToken(token);
  const nextToken = `${sid}.${randomBytes(32).toString("base64url")}`;
  const result = await transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT s.*,u.email,u.name,u.role,u.is_active FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 FOR UPDATE OF s`,
      [sid],
    );
    const row = rows[0];
    if (
      !row ||
      row.revoked_at ||
      new Date(row.expires_at) <= new Date() ||
      !row.is_active
    )
      return null;
    if (
      !timingSafeEqual(
        Buffer.from(oldHash),
        Buffer.from(row.refresh_token_hash),
      )
    ) {
      const previous = await client.query(
        "SELECT 1 FROM session_refresh_history WHERE token_hash=$1 AND session_id=$2",
        [oldHash, sid],
      );
      if (previous.rowCount)
        await client.query("UPDATE sessions SET revoked_at=now() WHERE id=$1", [
          sid,
        ]);
      return null;
    }
    await client.query(
      "INSERT INTO session_refresh_history(token_hash,session_id) VALUES($1,$2)",
      [oldHash, sid],
    );
    await client.query(
      "UPDATE sessions SET refresh_token_hash=$1 WHERE id=$2",
      [hashToken(nextToken), sid],
    );
    return {
      id: row.user_id,
      email: row.email,
      name: row.name,
      role: row.role,
    } as User;
  });
  if (!result)
    throw new ApiError(401, "Please sign in again", "UNAUTHENTICATED");
  await setCookies(response, result, sid, nextToken);
  return result;
}
export async function revokeSession(request: Request) {
  const raw = cookieValue(request, REFRESH_COOKIE);
  if (raw)
    await query(
      "UPDATE sessions SET revoked_at=now() WHERE refresh_token_hash=$1",
      [hashToken(raw)],
    );
  const token = cookieValue(request, ACCESS_COOKIE);
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secretKey(), {
        algorithms: ["HS256"],
        issuer: "tameez-live",
        audience: "tameez-store",
      });
      await query(
        "UPDATE sessions SET revoked_at=now() WHERE id=$1 AND user_id=$2",
        [payload.sid, payload.sub],
      );
    } catch {
      /* An already expired access token is still cleared. */
    }
  }
}
export async function rateLimit(
  request: Request,
  scope: string,
  limit: number,
  windowSeconds: number,
  identity = "",
) {
  // Proxy headers are trusted only when the deployment explicitly opts in.
  const ip =
    process.env.TRUST_PROXY === "true"
      ? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
        "unknown"
      : "direct";
  const key = hashToken(`${scope}:${ip}:${identity}`);
  const { rows } = await query<{ hits: number }>(
    `INSERT INTO rate_limits(key,hits,expires_at) VALUES($1,1,now()+make_interval(secs=>$2))
    ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN rate_limits.expires_at<=now() THEN 1 ELSE rate_limits.hits+1 END,
    expires_at=CASE WHEN rate_limits.expires_at<=now() THEN now()+make_interval(secs=>$2) ELSE rate_limits.expires_at END RETURNING hits`,
    [key, windowSeconds],
  );
  if (rows[0].hits > limit)
    throw new ApiError(
      429,
      "Too many attempts. Please try again later.",
      "RATE_LIMITED",
    );
}
