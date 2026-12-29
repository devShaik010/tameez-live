import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ok, readJson, assertSameOrigin, ApiError } from "./http";
import { query, transaction } from "./db";
import {
  clearAuthCookies,
  hashToken,
  issueSession,
  rateLimit,
  requireUser,
  revokeSession,
  rotateSession,
  type User,
} from "./auth";

const email = z.string().trim().toLowerCase().email().max(254);
const password = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(72)
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be at most 72 UTF-8 bytes",
  );
const name = z.string().trim().min(2).max(100);
const userFields = "id,email,name,role";
const publicUser = (u: User): User => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
});
// A fixed valid cost-12 hash equalizes missing-account password comparison work.
const dummyHash =
  "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxJGVaQpeY0x2xYIuT5TtHkGZ2W";

export async function signup(request: Request) {
  assertSameOrigin(request);
  await rateLimit(request, "signup", 10, 3600);
  const data = await readJson(
    request,
    z.object({ name, email, password }).strict(),
  );
  const hash = await bcrypt.hash(data.password, 12);
  const { rows } = await query<User>(
    `INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING ${userFields}`,
    [data.name, data.email, hash],
  );
  const response = ok(rows[0], 201);
  await issueSession(response, rows[0], hash);
  return response;
}
export async function login(request: Request) {
  assertSameOrigin(request);
  await rateLimit(request, "login", 50, 900);
  const data = await readJson(
    request,
    z.object({ email, password: z.string().min(1).max(72) }).strict(),
  );
  await rateLimit(request, "login-account", 10, 900, data.email);
  const { rows } = await query<
    User & { password_hash: string; is_active: boolean }
  >(
    "SELECT id,email,name,role,password_hash,is_active FROM users WHERE email=$1",
    [data.email],
  );
  const user = rows[0];
  const valid = await bcrypt.compare(
    data.password,
    user?.password_hash || dummyHash,
  );
  if (!user || !valid || !user.is_active)
    throw new ApiError(
      401,
      "Email or password is incorrect",
      "INVALID_CREDENTIALS",
    );
  const response = ok(publicUser(user));
  await issueSession(response, user, user.password_hash);
  return response;
}
export async function logout(request: Request) {
  assertSameOrigin(request);
  await revokeSession(request);
  const response = ok({ message: "Signed out" });
  clearAuthCookies(response);
  return response;
}
export async function refresh(request: Request) {
  assertSameOrigin(request);
  await rateLimit(request, "refresh", 120, 900);
  const response = ok({ refreshed: true });
  await rotateSession(request, response);
  return response;
}
export async function me(request: Request) {
  const response = ok(await requireUser(request));
  response.headers.set("Cache-Control", "no-store");
  return response;
}
export async function updateMe(request: Request) {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const data = await readJson(request, z.object({ name }).strict());
  const { rows } = await query<User>(
    `UPDATE users SET name=$1,updated_at=now() WHERE id=$2 RETURNING ${userFields}`,
    [data.name, user.id],
  );
  return ok(rows[0]);
}
export async function changePassword(request: Request) {
  assertSameOrigin(request);
  const user = await requireUser(request);
  await rateLimit(request, "password-change", 8, 900, user.id);
  const data = await readJson(
    request,
    z
      .object({
        currentPassword: z.string().min(1).max(72),
        newPassword: password,
      })
      .strict(),
  );
  const newHash = await bcrypt.hash(data.newPassword, 12);
  await transaction(async (client) => {
    const { rows } = await client.query(
      "SELECT password_hash FROM users WHERE id=$1 FOR UPDATE",
      [user.id],
    );
    if (!(await bcrypt.compare(data.currentPassword, rows[0].password_hash)))
      throw new ApiError(400, "Current password is incorrect");
    await client.query(
      "UPDATE users SET password_hash=$1,updated_at=now() WHERE id=$2",
      [newHash, user.id],
    );
    // Revoke every existing credential, then issue a fresh session after commit.
    await client.query(
      "UPDATE sessions SET revoked_at=now() WHERE user_id=$1",
      [user.id],
    );
    await client.query(
      "UPDATE password_reset_tokens SET used_at=now() WHERE user_id=$1 AND used_at IS NULL",
      [user.id],
    );
    await client.query(
      "DELETE FROM mail_outbox WHERE recipient=$1 AND subject='Reset your Tameez password'",
      [user.email],
    );
  });
  const response = ok({ message: "Password updated" });
  await issueSession(response, user, newHash);
  return response;
}
export async function forgotPassword(request: Request) {
  assertSameOrigin(request);
  await rateLimit(request, "password-reset", 10, 3600);
  const data = await readJson(request, z.object({ email }).strict());
  await rateLimit(request, "password-reset-account", 3, 3600, data.email);
  const token = randomBytes(32).toString("base64url");
  await transaction(async (client) => {
    const { rows } = await client.query(
      "SELECT id FROM users WHERE email=$1 AND is_active FOR UPDATE",
      [data.email],
    );
    if (!rows[0]) return;
    await client.query(
      "UPDATE password_reset_tokens SET used_at=now() WHERE user_id=$1 AND used_at IS NULL",
      [rows[0].id],
    );
    await client.query(
      "INSERT INTO password_reset_tokens(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '30 minutes')",
      [rows[0].id, hashToken(token)],
    );
    const base = process.env.APP_URL;
    if (!base)
      throw new Error("APP_URL is required for password reset delivery");
    const url = new URL("/reset-password", base);
    url.searchParams.set("token", token);
    await client.query(
      "DELETE FROM mail_outbox WHERE recipient=$1 AND subject='Reset your Tameez password'",
      [data.email],
    );
    await client.query(
      "INSERT INTO mail_outbox(recipient,subject,body,expires_at) VALUES($1,$2,$3,now()+interval '30 minutes')",
      [
        data.email,
        "Reset your Tameez password",
        `Reset your password within 30 minutes: ${url.toString()}`,
      ],
    );
  });
  return ok({
    message:
      "If an active account exists, password reset instructions have been queued.",
  });
}
export async function resetPassword(request: Request) {
  assertSameOrigin(request);
  await rateLimit(request, "password-reset-submit", 15, 900);
  const data = await readJson(
    request,
    z.object({ token: z.string().min(40).max(100), password }).strict(),
  );
  const tokenHash = hashToken(data.token);
  const hash = await bcrypt.hash(data.password, 12);
  await transaction(async (client) => {
    const candidate = await client.query(
      "SELECT user_id FROM password_reset_tokens WHERE token_hash=$1",
      [tokenHash],
    );
    if (!candidate.rows[0])
      throw new ApiError(400, "This reset link is invalid or expired");
    const user = await client.query(
      "SELECT id,email FROM users WHERE id=$1 AND is_active FOR UPDATE",
      [candidate.rows[0].user_id],
    );
    if (!user.rows[0])
      throw new ApiError(400, "This reset link is invalid or expired");
    const { rows } = await client.query(
      "SELECT * FROM password_reset_tokens WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE",
      [tokenHash],
    );
    if (!rows[0])
      throw new ApiError(400, "This reset link is invalid or expired");
    await client.query(
      "UPDATE users SET password_hash=$1,updated_at=now() WHERE id=$2",
      [hash, rows[0].user_id],
    );
    await client.query(
      "UPDATE password_reset_tokens SET used_at=now() WHERE user_id=$1 AND used_at IS NULL",
      [rows[0].user_id],
    );
    await client.query(
      "UPDATE sessions SET revoked_at=now() WHERE user_id=$1",
      [rows[0].user_id],
    );
    await client.query(
      "DELETE FROM mail_outbox WHERE recipient=$1 AND subject='Reset your Tameez password'",
      [user.rows[0].email],
    );
  });
  const response = ok({
    message: "Password reset. Please sign in with your new password.",
  });
  clearAuthCookies(response);
  return response;
}
