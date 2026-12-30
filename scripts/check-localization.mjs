import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
const base = process.env.LOCALE_TEST_URL || "http://localhost:3000";
const output = "output/i18n";
await fs.mkdir(`${output}/screenshots`, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({ locale: "en-US" });
const page = await context.newPage();
page.setDefaultTimeout(15000);
const errors = [],
  checks = [];
page.on("pageerror", (error) => errors.push(error.message));
const routes = [
  "/",
  "/collections/all",
  "/products/strike-boxing-gloves",
  "/pages/our-story",
  "/pages/size-guide",
  "/pages/care-guide",
  "/pages/shipping-returns",
  "/pages/privacy",
  "/pages/terms",
  "/pages/faq",
  "/pages/contact",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/checkout",
  "/track-order",
  "/wishlist",
  "/missing-page",
];
async function untranslated() {
  return page.evaluate(() => {
    const found = new Set();
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    while (walker.nextNode()) {
      const node = walker.currentNode,
        el = node.parentElement;
      if (!el || el.closest('script,style,nextjs-portal,bdi,[translate="no"]'))
        continue;
      const r = el.getBoundingClientRect(),
        text = node.textContent.trim();
      if (r.width && r.height && /[A-Za-z]{3}/.test(text)) found.add(text);
    }
    return [...found];
  });
}
async function geometry(locale) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  expect(
    await page
      .locator("h1,h2,h3,.button")
      .evaluateAll((elements) =>
        elements.every(
          (e) => !e.clientWidth || e.scrollWidth <= e.clientWidth + 2,
        ),
      ),
  ).toBe(true);
  await expect(page.locator("html")).toHaveAttribute("lang", locale);
  await expect(page.locator("html")).toHaveAttribute(
    "dir",
    locale === "ar" ? "rtl" : "ltr",
  );
  if (locale === "ar") expect(await untranslated()).toEqual([]);
}
async function menu(locale) {
  const small = page.viewportSize().width <= 1050;
  await page
    .getByRole("button", {
      name: small
        ? locale === "ar"
          ? "افتح القائمة"
          : "Open navigation"
        : locale === "ar"
          ? "اللغة والقائمة"
          : "Language and navigation",
      exact: true,
    })
    .click();
}
try {
  const noScript = await browser.newContext({
    javaScriptEnabled: false,
    locale: "en-US",
  });
  const initial = await noScript.newPage();
  await initial.goto(base);
  await expect(initial.locator("html")).toHaveAttribute("lang", "ar");
  await expect(initial.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(initial.locator("h1")).toContainText("ابدأ جولتك");
  await noScript.close();
  checks.push(
    "Arabic is server-rendered before JavaScript, even for an English browser",
  );
  for (const locale of ["ar", "en"]) {
    await context.addCookies([
      { name: "tameez-locale", value: locale, url: base },
    ]);
    for (const width of [320, 390, 701, 768, 1051, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of [390, 1440].includes(width) ? routes : ["/"]) {
        await page.goto(base + route, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await geometry(locale);
        if (route === "/") {
          await expect(page.locator("body")).toHaveCSS(
            "font-family",
            new RegExp(locale === "ar" ? "Noto Sans Arabic" : "Poppins"),
          );
          await expect(page.locator(".product-image img").first()).toHaveCSS(
            "transform",
            "none",
          );
        }
        if (route === "/" || (route === "/login" && width === 1440))
          await page.screenshot({
            path: `${output}/screenshots/${locale}-${width}-${route.replaceAll("/", "_")}.png`,
            fullPage: true,
          });
        checks.push(`${locale} ${width}px ${route}`);
      }
    }
  }
  await context.addCookies([{ name: "tameez-locale", value: "ar", url: base }]);
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(base, { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "ابحث عن المنتجات", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "ابحث عن المنتجات" })
    .fill("سْتَرَايْك");
  await expect(page.locator(".search-results a")).toHaveCount(1);
  await expect(page.locator(".search-results")).toContainText("قفازات سترايك");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", {
      name: "إضافة سريعة: قفازات سترايك للملاكمة",
      exact: true,
    })
    .click();
  await page.locator(".size-options button").first().click();
  await page
    .getByRole("button", { name: "أضف إلى الحقيبة", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("قفازات سترايك");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("tameez-cart"))[0].size,
    ),
  ).toBe("10 oz");
  await page.keyboard.press("Escape");
  await menu("ar");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "EN", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("h1")).toContainText("BRING YOUR");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("tameez-cart")).length,
    ),
  ).toBe(1);
  await page.keyboard.press("Escape");
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.goto(`${base}/pages/faq`, { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(
    (await context.cookies()).find((c) => c.name === "tameez-locale").httpOnly,
  ).toBe(true);
  checks.push(
    "Arabic search, canonical cart values, language switch, navigation and reload persistence",
  );
  await page.goto(`${base}/login`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "العربية", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  expect(
    await page
      .locator("input[name=email]")
      .evaluate((e) => e.validationMessage),
  ).toBe("يُرجى ملء هذا الحقل.");
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({
      status: 401,
      json: {
        error: "Email or password is incorrect",
        code: "INVALID_CREDENTIALS",
      },
    }),
  );
  await page.locator("input[name=email]").fill("review@example.test");
  await page.locator("input[name=password]").fill("test-password");
  await expect(page.locator("input[name=email]")).toHaveCSS("direction", "ltr");
  await page.getByRole("button", { name: "تسجيل الدخول", exact: true }).click();
  await expect(page.locator(".account-error[role=alert]")).toContainText(
    "البريد الإلكتروني أو كلمة المرور غير صحيحة",
  );
  await page.getByRole("button", { name: "EN", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("input[name=email]")).toHaveValue(
    "review@example.test",
  );
  await expect(page.locator(".account-error[role=alert]")).toContainText(
    "Email or password is incorrect",
  );
  checks.push(
    "Arabic native validation and API error; English switch retains entered form values",
  );
  const invalid = await browser.newContext();
  await invalid.addCookies([{ name: "tameez-locale", value: "fr", url: base }]);
  const invalidPage = await invalid.newPage();
  await invalidPage.goto(base);
  await expect(invalidPage.locator("html")).toHaveAttribute("lang", "ar");
  await invalid.close();
  expect(errors).toEqual([]);
  const report = { base, checks, pageErrors: errors };
  await fs.writeFile(
    `${output}/verification.json`,
    JSON.stringify(report, null, 2),
  );
  console.log(`PASS ${checks.length} localization checks; no page exceptions`);
} finally {
  await browser.close();
}
