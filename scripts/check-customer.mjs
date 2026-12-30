import nextEnv from "@next/env";
const { loadEnvConfig } = nextEnv;
import { chromium, expect } from "@playwright/test";
import pg from "pg";
import fs from "node:fs";
import crypto from "node:crypto";
loadEnvConfig(process.cwd());
const base = process.env.STOREFRONT_URL || "http://localhost:3000";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
await context.addCookies([{ name: "tameez-locale", value: "en", url: base }]);
const suffix = crypto.randomUUID().slice(0, 8),
  email = `journey-${suffix}@example.test`,
  password = crypto.randomBytes(18).toString("base64url");
const checks = [],
  errors = [];
let userId, productId, variantId, orderId;
page.on("pageerror", (e) => errors.push(e.message));
const done = (s) => {
  checks.push(s);
  console.log("PASS " + s);
};
try {
  const product = await pool.query(
    "INSERT INTO products(slug,name,description,category,sport,price_paise,image,images,features) VALUES($1,$2,$3,'Gloves','Boxing',129900,'/images/catalog/intro-01.webp','[\"/images/catalog/intro-01.webp\"]','[\"Browser test fixture\"]') RETURNING id",
    [
      `journey-${suffix}`,
      "Journey Test Gloves",
      "Isolated customer browser verification product",
    ],
  );
  productId = product.rows[0].id;
  const variant = await pool.query(
    "INSERT INTO variants(product_id,sku,size,color,color_hex,stock) VALUES($1,$2,'12 oz','Forest','#244b39',3) RETURNING id",
    [productId, `JOURNEY-${suffix}`],
  );
  variantId = variant.rows[0].id;
  await page.goto(`${base}/products/journey-${suffix}`, {
    waitUntil: "networkidle",
  });
  await expect(
    page.getByRole("heading", { name: "Journey Test Gloves", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await expect(page.locator("#size-error")).toContainText("Choose a size");
  await page.getByRole("button", { name: "12 oz", exact: true }).click();
  await page.getByRole("button", { name: "Add to bag", exact: true }).click();
  await page.getByRole("link", { name: "Review your bag" }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in to checkout." }),
  ).toBeVisible();
  done("Live product stock, size feedback and authenticated checkout entry");
  await page.getByRole("link", { name: "Create account", exact: true }).click();
  await page.getByLabel("Full name").fill("Journey Customer");
  await page.getByLabel("Email address", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.waitForURL("**/checkout");
  await expect(
    page.getByRole("heading", { name: "Checkout.", exact: true }),
  ).toBeVisible();
  userId = (await pool.query("SELECT id FROM users WHERE email=$1", [email]))
    .rows[0].id;
  done("Signup creates a customer and restores the saved bag into the account");
  await page.getByLabel("Recipient name").fill("Journey Customer");
  await page.getByLabel("Phone number").fill("9999999999");
  await page.getByLabel("Address line 1").fill("123 Test Training Street");
  await page.getByLabel("City", { exact: true }).fill("Mumbai");
  await page.getByLabel("State", { exact: true }).fill("Maharashtra");
  await page.getByLabel("PIN code").fill("400001");
  await page.getByRole("button", { name: "Save delivery address" }).click();
  await expect(page.locator(".checkout-address.selected")).toContainText(
    "123 Test Training Street",
  );
  await page.getByRole("checkbox", { name: "I understand payment" }).check();
  await expect(
    page.getByRole("button", { name: "Place order", exact: false }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Place order", exact: false }).click();
  await page.waitForURL("**/account/orders/*");
  orderId = page.url().split("/").pop();
  await expect(
    page.getByText(
      "Payment pending. Online payments are not connected yet. This order has not been charged.",
    ),
  ).toBeVisible();
  const stored = (
    await pool.query("SELECT * FROM orders WHERE id=$1", [orderId])
  ).rows[0];
  expect(stored.total_paise).toBe(129900);
  expect(stored.payment_status).toBe("unpaid");
  expect(
    (await pool.query("SELECT stock FROM variants WHERE id=$1", [variantId]))
      .rows[0].stock,
  ).toBe(2);
  done(
    "Saved address, authoritative quote and unpaid order creation reserve exactly one unit",
  );
  await page.goto(`${base}/track-order`, { waitUntil: "networkidle" });
  await page
    .getByLabel("Order number", { exact: true })
    .fill(stored.order_number);
  await page.getByRole("button", { name: "Track order", exact: true }).click();
  await page.waitForURL(`**/account/orders/${orderId}`);
  await expect(
    page.getByRole("heading", { name: stored.order_number, exact: true }),
  ).toBeVisible();
  done("Authenticated order-number tracking opens the owned order timeline");
  expect(
    (await context.request.get(`${base}/api/admin/overview`)).status(),
  ).toBe(403);
  const cross = await context.request.post(`${base}/api/addresses`, {
    headers: { Origin: "https://other.example" },
    data: {},
  });
  expect(cross.status()).toBe(403);
  done(
    "Customer cannot access admin APIs and cross-origin mutation is rejected",
  );
  await page.getByRole("button", { name: "Request cancellation" }).click();
  await page.getByRole("button", { name: "Cancel order", exact: true }).click();
  await expect(page.locator(".account-page-heading .order-status")).toHaveText(
    "cancelled",
  );
  expect(
    (await pool.query("SELECT stock FROM variants WHERE id=$1", [variantId]))
      .rows[0].stock,
  ).toBe(3);
  done("Customer cancellation updates the timeline and restores stock");
  fs.mkdirSync("docs/research/customer", { recursive: true });
  await page.screenshot({
    path: "docs/research/customer/order-desktop.png",
    fullPage: true,
  });
  await page.goto(`${base}/account`, { waitUntil: "networkidle" });
  await expect(page.locator(".order-summary-card").first()).toContainText(
    stored.order_number,
  );
  await page.getByRole("button", { name: "Addresses", exact: true }).click();
  await expect(page.locator(".address-grid")).toContainText(
    "123 Test Training Street",
  );
  await page.screenshot({
    path: "docs/research/customer/account-desktop.png",
    fullPage: true,
  });
  done("Account order history and saved addresses display database records");
  // A separate device starts without localStorage and must recover its server-side bag.
  await context.request.put(`${base}/api/cart`, {
    headers: { Origin: new URL(base).origin },
    data: {
      items: [{ id: productId, size: "12 oz", color: "Forest", quantity: 1 }],
    },
  });
  const second = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await second.addCookies(await context.cookies());
  const mobile = await second.newPage();
  mobile.on("pageerror", (e) => errors.push(e.message));
  await mobile.goto(`${base}/checkout`, { waitUntil: "networkidle" });
  await expect(
    mobile.getByRole("heading", { name: "Checkout.", exact: true }),
  ).toBeVisible();
  await expect(mobile.locator(".checkout-order-card")).toContainText(
    "Journey Test Gloves",
  );
  expect(
    await mobile.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 1,
    ),
  ).toBe(false);
  await mobile.screenshot({
    path: "docs/research/customer/checkout-mobile.png",
    fullPage: true,
  });
  await second.close();
  done(
    "Fresh-device checkout hydrates the server bag without localStorage and fits mobile",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL(/\/login(?:\?|$)/);
  expect((await context.request.get(`${base}/api/auth/me`)).status()).toBe(401);
  done("Sign out revokes the session");
  expect(errors).toEqual([]);
  done("No customer browser runtime errors");
  fs.writeFileSync(
    "docs/research/customer/verification.json",
    JSON.stringify(
      { origin: base, checks, errors, checkedAt: new Date().toISOString() },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  if (userId) {
    await pool.query("DELETE FROM mail_outbox WHERE recipient=$1", [email]);
    const ids = (
      await pool.query("SELECT id FROM orders WHERE user_id=$1", [userId])
    ).rows.map((x) => x.id);
    await pool.query(
      "DELETE FROM ledger_entries WHERE order_id=ANY($1::text[])",
      [ids],
    );
    await pool.query(
      "DELETE FROM order_events WHERE order_id=ANY($1::text[])",
      [ids],
    );
    await pool.query("DELETE FROM order_items WHERE order_id=ANY($1::text[])", [
      ids,
    ]);
    await pool.query(
      "DELETE FROM audit_logs WHERE actor_id=$1 OR entity_id=ANY($2::text[])",
      [userId, ids],
    );
    await pool.query(
      "DELETE FROM stock_movements WHERE actor_id=$1 OR variant_id=$2",
      [userId, variantId],
    );
    await pool.query("DELETE FROM orders WHERE user_id=$1", [userId]);
    await pool.query("DELETE FROM cart_items WHERE user_id=$1", [userId]);
    await pool
      .query("DELETE FROM cart_merge_keys WHERE user_id=$1", [userId])
      .catch(() => {});
    await pool.query("DELETE FROM wishlist WHERE user_id=$1", [userId]);
    await pool.query("DELETE FROM addresses WHERE user_id=$1", [userId]);
    await pool.query(
      "DELETE FROM session_refresh_history WHERE session_id IN(SELECT id FROM sessions WHERE user_id=$1)",
      [userId],
    );
    await pool.query("DELETE FROM sessions WHERE user_id=$1", [userId]);
    await pool.query("DELETE FROM password_reset_tokens WHERE user_id=$1", [
      userId,
    ]);
    await pool.query("DELETE FROM users WHERE id=$1", [userId]);
  }
  if (productId) {
    await pool.query("DELETE FROM stock_movements WHERE variant_id=$1", [
      variantId,
    ]);
    await pool.query("DELETE FROM variants WHERE product_id=$1", [productId]);
    await pool.query("DELETE FROM products WHERE id=$1", [productId]);
  }
  await pool.end();
}
