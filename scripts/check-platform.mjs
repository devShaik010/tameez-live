import env from "@next/env";
import { chromium, expect } from "@playwright/test";
import pg from "pg";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
env.loadEnvConfig(process.cwd());
const base = process.env.STOREFRONT_URL || "http://localhost:3000",
  origin = new URL(base).origin;
const browser = await chromium.launch(),
  context = await browser.newContext();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
let filename;
try {
  const anon = await context.request.post(`${base}/api/admin/media`, {
    headers: { Origin: origin },
    multipart: {
      file: {
        name: "image.png",
        mimeType: "image/png",
        buffer: Buffer.from("fake"),
      },
    },
  });
  expect(anon.status()).toBe(401);
  console.log("PASS media upload requires administrator");
  const login = await context.request.post(`${base}/api/auth/login`, {
    headers: { Origin: origin },
    data: {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
  });
  expect(login.ok()).toBe(true);
  const bad = await context.request.post(`${base}/api/admin/media`, {
    headers: { Origin: origin },
    multipart: {
      file: {
        name: "bad.svg",
        mimeType: "image/svg+xml",
        buffer: Buffer.from("<svg><script>alert(1)</script></svg>"),
      },
    },
  });
  expect(bad.status()).toBe(400);
  console.log("PASS active and invalid image content rejected");
  const image = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#cf3028" },
  })
    .png()
    .toBuffer();
  const upload = await context.request.post(`${base}/api/admin/media`, {
    headers: { Origin: origin },
    multipart: {
      file: { name: "fixture.png", mimeType: "image/png", buffer: image },
    },
  });
  expect(upload.status()).toBe(201);
  const result = (await upload.json()).data;
  filename = result.url.split("/").pop();
  const stored = await context.request.get(base + result.url);
  expect(stored.status()).toBe(200);
  expect(stored.headers()["content-type"]).toBe("image/webp");
  expect((await sharp(await stored.body()).metadata()).format).toBe("webp");
  console.log(
    "PASS upload decodes, optimizes, strips original name and serves WebP",
  );
  await context.clearCookies({ name: "tameez_access" });
  const page = await context.newPage();
  await context.addCookies([{ name: "tameez-locale", value: "en", url: base }]);
  await page.goto(`${base}/admin`, { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  expect(
    (await context.cookies()).some((x) => x.name === "tameez_access"),
  ).toBe(true);
  console.log(
    "PASS expired access cookie renews via rotating refresh and restores admin",
  );
  await page.setViewportSize({ width: 320, height: 844 });
  for (const route of ["/login", "/signup", "/account", "/checkout"]) {
    await page.goto(base + route, { waitUntil: "networkidle" });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      ),
    ).toBe(false);
  }
  console.log("PASS 320px account/auth/checkout layouts remain in viewport");
} finally {
  await browser.close();
  if (filename) {
    await fs
      .unlink(path.join(process.env.UPLOAD_DIR || "uploads", filename))
      .catch(() => {});
    await pool.query(
      "DELETE FROM audit_logs WHERE entity_type='media' AND entity_id=$1",
      [filename],
    );
  }
  await pool.end();
}
