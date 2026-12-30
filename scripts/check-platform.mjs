import env from "@next/env";
import { chromium, expect } from "@playwright/test";
import pg from "pg";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

env.loadEnvConfig(process.cwd());
const base = process.env.STOREFRONT_URL || "http://localhost:3000";
const origin = new URL(base).origin;
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const browser = await chromium.launch();
const context = await browser.newContext({ extraHTTPHeaders: { Origin: origin } });
const id = crypto.randomUUID();
const email = `platform-${id}@example.test`;
const password = crypto.randomBytes(18).toString("base64url");
const pages = ["/admin", ...["products", "inventory", "orders", "customers", "finance", "audit"].map((section) => `/admin/${section}`)];
const endpoints = [
  ["overview", ["GET"]],
  ["products", ["GET", "POST"]],
  [`products/${id}`, ["PATCH"]],
  ["inventory", ["GET", "POST"]],
  ["orders", ["GET"]],
  [`orders/${id}`, ["PATCH"]],
  [`orders/${id}/payment`, ["POST"]],
  ["customers", ["GET"]],
  [`customers/${id}`, ["PATCH"]],
  ["ledger", ["GET", "POST"]],
  ["audit", ["GET"]],
  ["media", ["POST"]],
];
async function checkRemovedRoutes() {
  for (const route of pages) {
    expect((await context.request.get(base + route)).status(), route).toBe(404);
  }
  for (const [route, methods] of endpoints) {
    for (const method of methods) {
      const response = await context.request.fetch(`${base}/api/admin/${route}`, { method });
      expect(response.status(), `${method} /api/admin/${route}`).toBe(404);
    }
  }
}
try {
  await checkRemovedRoutes();
  console.log("PASS all former admin pages and API methods return 404 anonymously");
  await pool.query(
    "INSERT INTO users(id,email,name,password_hash,role) VALUES($1,$2,'Platform Customer',$3,'admin')",
    [id, email, await bcrypt.hash(password, 12)],
  );
  const login = await context.request.post(`${base}/api/auth/login`, { data: { email, password } });
  expect(login.ok()).toBe(true);
  await checkRemovedRoutes();
  console.log("PASS legacy administrator sessions cannot restore removed admin routes");
  await context.addCookies([{ name: "tameez-locale", value: "en", url: base }]);
  await context.clearCookies({ name: "tameez_access" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/account`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Good to see you, Platform." })).toBeVisible();
  expect((await context.cookies()).some((cookie) => cookie.name === "tameez_access")).toBe(true);
  await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  console.log("PASS rotating refresh restores customer account without admin navigation");
  await page.setViewportSize({ width: 320, height: 844 });
  for (const route of ["/login", "/signup", "/account", "/checkout"]) {
    await page.goto(base + route, { waitUntil: "domcontentloaded" });
    await expect(page.locator(".account-loading")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  }
  expect(errors).toEqual([]);
  console.log("PASS 320px account/auth/checkout layouts and browser runtime");
} finally {
  await browser.close();
  await pool.query("DELETE FROM session_refresh_history WHERE session_id IN (SELECT id FROM sessions WHERE user_id=$1)", [id]);
  await pool.query("DELETE FROM sessions WHERE user_id=$1", [id]);
  await pool.query("DELETE FROM users WHERE id=$1", [id]);
  await pool.end();
}
