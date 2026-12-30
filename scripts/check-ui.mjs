import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";

const base = process.env.STOREFRONT_URL || "http://localhost:3000";
const unavailable = "This feature will be available when the backend is connected.";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
await context.addCookies([{ name: "tameez-locale", value: "en", url: base }]);
const page = await context.newPage();
const errors = [], apiRequests = [], checks = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("request", (request) => {
  if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url());
});
const done = (label) => { checks.push(label); console.log(`PASS ${label}`); };
try {
  await page.goto(base, { waitUntil: "networkidle" });
  await expect(page.locator("h1")).toContainText("BRING YOUR");
  await expect(page.locator(".product-card").first()).toBeVisible();
  expect(await page.locator("img").evaluateAll((images) => images.filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.src))).toEqual([]);
  done("Bundled storefront renders without a database and with loaded images");
  await page.getByRole("button", { name: "Search products", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search products" }).fill("Strike");
  await expect(page.locator(".search-results a")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save Strike Boxing Gloves", exact: true }).first().click();
  await page.goto(`${base}/wishlist`, { waitUntil: "networkidle" });
  await expect(page.locator(".product-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Quick add Strike Boxing Gloves", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "10 oz", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add to bag", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Your shopping bag" })).toContainText("Strike Boxing Gloves");
  await page.keyboard.press("Escape");
  await page.reload({ waitUntil: "networkidle" });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("tameez-cart")).length)).toBe(1);
  done("Search, wishlist and sized bag interactions remain local and persist");
  await page.goto(`${base}/checkout`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Sign in to checkout." })).toBeVisible();
  for (const route of ["/login", "/signup", "/forgot-password", "/reset-password"]) {
    await page.goto(base + route, { waitUntil: "networkidle" });
    const name = page.locator('input[name="name"]');
    if (await name.count()) await name.fill("UI Review");
    const email = page.locator('input[name="email"]');
    if (await email.count()) await email.fill("ui-review@example.test");
    const password = page.locator('input[name="password"]');
    if (await password.count()) await password.fill("ui-only-password-2026");
    await page.locator('button[type="submit"]').click();
    await expect(page.locator(".account-error[role=alert]")).toHaveText(unavailable);
    expect(await page.evaluate(() => JSON.stringify(localStorage).includes("ui-only-password-2026"))).toBe(false);
  }
  done("Authentication forms retain their UI and submit without processing or storing credentials");
  await page.goto(base, { waitUntil: "networkidle" });
  await page.locator("#newsletter-email").fill("ui-review@example.test");
  await page.locator('.newsletter button[type="submit"]').click();
  await expect(page.getByText(unavailable, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("tameez-launch-email"))).toBeNull();
  done("Newsletter form makes no subscription request and does not claim success");
  await page.setViewportSize({ width: 320, height: 844 });
  for (const route of ["/", "/collections/all", "/products/strike-boxing-gloves", "/login", "/signup", "/checkout", "/track-order"]) {
    await page.goto(base + route, { waitUntil: "networkidle" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), route).toBe(false);
  }
  done("Customer screens remain within the 320px viewport");
  for (const route of ["/api/products", "/api/auth/login", "/api/orders", "/api/health", "/admin", "/session/renew", "/media/00000000-0000-0000-0000-000000000000.webp"]) {
    expect((await context.request.get(base + route)).status(), route).toBe(404);
  }
  expect((await context.request.post(`${base}/api/auth/login`, { data: {} })).status()).toBe(404);
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
  done("Backend routes are absent; the UI makes zero API requests and has no browser exceptions");
  await fs.mkdir("output/ui", { recursive: true });
  await fs.writeFile("output/ui/verification.json", JSON.stringify({ base, checks, apiRequests, errors }, null, 2));
} finally {
  await browser.close();
}
