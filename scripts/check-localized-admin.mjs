// Isolated browser fixtures: renders the real components; no database or customer records are changed.
import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
import net from "node:net";
import { spawn } from "node:child_process";
const root = process.cwd(),
  directory = path.join(root, "output/i18n/component-fixture");
const serverSocket = net.createServer();
await new Promise((resolve) => serverSocket.listen(0, "127.0.0.1", resolve));
const port = serverSocket.address().port;
await new Promise((resolve) => serverSocket.close(resolve));
const base = `http://127.0.0.1:${port}`;
await fs.mkdir(path.join(directory, "app"), { recursive: true });
await fs.writeFile(
  path.join(directory, "package.json"),
  JSON.stringify({ name: "locale-component-fixtures", private: true }),
);
await fs.writeFile(
  path.join(directory, "tsconfig.json"),
  JSON.stringify({
    extends: "../../../tsconfig.json",
    compilerOptions: { paths: { "@/*": ["../../../src/*"] } },
    include: [
      "next-env.d.ts",
      "**/*.tsx",
      ".next/types/**/*.ts",
      ".next/dev/types/**/*.ts",
    ],
    exclude: ["node_modules"],
  }),
);
await fs.writeFile(
  path.join(directory, "next.config.mjs"),
  `export default {devIndicators:false,turbopack:{root:${JSON.stringify(root)}}};`,
);
await fs
  .symlink(path.join(root, "public"), path.join(directory, "public"))
  .catch((error) => {
    if (error.code !== "EEXIST") throw error;
  });
await fs.writeFile(
  path.join(directory, "app/layout.tsx"),
  `import '@/components/admin/admin.css'; export {default,generateMetadata} from ${JSON.stringify("../../../../src/app/layout")};`,
);
await fs.writeFile(
  path.join(directory, "app/page.tsx"),
  `
import AdminShell from '@/components/admin/AdminShell';
import AdminApp from '@/components/admin/AdminApp';
import AccountLayout from '@/components/account/AccountLayout';
import AccountDashboard from '@/components/account/AccountDashboard';
import OrderView from '@/components/account/OrderView';
export default async function Fixture({searchParams}:{searchParams:Promise<{section?:string}>}) {
 const {section='overview'}=await searchParams;
 if(section==='customer')return <AccountLayout><AccountDashboard/></AccountLayout>;
 if(section==='customer-order')return <AccountLayout><OrderView id="fixture-order"/></AccountLayout>;
 return <AdminShell name="Review User"><AdminApp section={section}/></AdminShell>;
}`,
);
const server = spawn(
  process.execPath,
  [
    path.join(root, "node_modules/next/dist/bin/next"),
    "dev",
    directory,
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
);
let logs = "";
server.stdout.on("data", (d) => {
  logs += d.toString();
});
server.stderr.on("data", (d) => {
  logs += d.toString();
});
const now = "2026-12-29T12:00:00Z";
const variant = {
  id: "fixture-variant",
  productId: "fixture-product",
  productName: "Strike Boxing Gloves",
  sku: "TMZ-REVIEW-12",
  size: "12 oz",
  color: "Red / Blue",
  colorHex: "#a82129",
  stock: 5,
  lowStockThreshold: 5,
  active: true,
};
const product = {
  id: "fixture-product",
  slug: "strike-boxing-gloves",
  name: "Strike Boxing Gloves",
  description:
    "Built for the work you put in. A balanced training glove with a secure wrist fit and a signature Tameez finish. From your first round to your last, show up with intent.",
  category: "Gloves",
  sport: "Boxing",
  pricePaise: 399900,
  compareAtPaise: 499900,
  image: "/images/studio/strike-pair.webp",
  images: ["/images/studio/strike-pair.webp"],
  features: ["Layered foam padding"],
  featured: true,
  active: true,
  variants: [variant],
};
const address = {
  id: "fixture-address",
  name: "Review Customer",
  phone: "9999999999",
  line1: "123 Review Street",
  line2: "",
  city: "Mumbai",
  state: "Maharashtra",
  postalCode: "400001",
  country: "IN",
  isDefault: true,
};
const order = {
  id: "fixture-order",
  orderNumber: "TMZ-REVIEW-42",
  userId: "fixture-user",
  status: "pending",
  paymentStatus: "unpaid",
  subtotalPaise: 399900,
  shippingPaise: 0,
  totalPaise: 399900,
  shippingAddress: address,
  customerNote: "",
  trackingNumber: "",
  carrier: "",
  createdAt: now,
  updatedAt: now,
  items: [
    {
      id: "fixture-line",
      productId: product.id,
      variantId: variant.id,
      name: product.name,
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      image: product.image,
      quantity: 1,
      unitPricePaise: 399900,
      totalPaise: 399900,
    },
  ],
  events: [
    { id: "fixture-event", status: "pending", note: "", createdAt: now },
  ],
};
const pageData = (items) => ({
  items,
  total: items.length,
  page: 1,
  pageSize: 20,
});
let browser;
const checks = [],
  errors = [],
  requests = [];
try {
  const started = Date.now();
  while (true) {
    try {
      const response = await fetch(base, { signal: AbortSignal.timeout(1500) });
      if (response.ok) break;
    } catch {}
    if (Date.now() - started > 60000)
      throw new Error("Fixture server failed to start: " + logs.slice(-2500));
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url()),
      resource = url.pathname;
    requests.push({
      path: resource,
      query: url.search,
      method: route.request().method(),
      body: route.request().postData(),
    });
    let data = [];
    if (resource === "/api/auth/me")
      data = {
        id: "fixture-user",
        name: "Review Customer",
        email: "review@example.test",
        role: "admin",
      };
    else if (resource === "/api/cart") data = { items: [] };
    else if (resource === "/api/admin/overview")
      data = {
        stats: {
          revenuePaise: 399900,
          orders: 1,
          customers: 1,
          lowStock: 1,
          pendingOrders: 1,
          creditsPaise: 399900,
          debitsPaise: 0,
        },
        revenue: [{ date: now, creditPaise: 399900, debitPaise: 0 }],
        recentOrders: [order],
        lowStockVariants: [variant],
        topProducts: [
          { name: product.name, quantity: 1, revenuePaise: 399900 },
        ],
      };
    else if (resource.startsWith("/api/admin/products"))
      data = resource.endsWith("fixture-product")
        ? product
        : pageData([product]);
    else if (resource.startsWith("/api/admin/inventory"))
      data = resource.endsWith("movements") ? [] : pageData([variant]);
    else if (resource.startsWith("/api/admin/orders"))
      data = resource.endsWith("fixture-order") ? order : pageData([order]);
    else if (resource === "/api/admin/customers")
      data = pageData([
        {
          id: "fixture-user",
          name: "Review Customer",
          email: "review@example.test",
          role: "customer",
          isActive: true,
          createdAt: now,
          orderCount: 1,
        },
      ]);
    else if (resource === "/api/admin/ledger")
      data = pageData([
        {
          id: "fixture-entry",
          type: "credit",
          amountPaise: 399900,
          category: "Manual entry",
          note: "",
          createdAt: now,
        },
      ]);
    else if (resource === "/api/admin/audit") data = pageData([]);
    else if (resource.startsWith("/api/orders"))
      data = resource.includes("fixture-order") ? order : pageData([order]);
    else if (resource.startsWith("/api/addresses")) data = [address];
    else if (resource.startsWith("/api/products")) data = pageData([product]);
    await route.fulfill({ json: { data } });
  });
  for (const locale of ["ar", "en"]) {
    await context.addCookies([
      { name: "tameez-locale", value: locale, url: base },
    ]);
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const section of [
        "overview",
        "products",
        "inventory",
        "orders",
        "customers",
        "finance",
        "audit",
        "customer",
        "customer-order",
      ]) {
        await page.goto(`${base}/?section=${section}`, {
          waitUntil: "networkidle",
        });
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        ).toBe(true);
        if (!section.startsWith("customer") && locale === "ar")
          await expect(page.locator(".adm-sidebar nav a")).toHaveText([
            "نظرة عامة",
            "المنتجات",
            "المخزون",
            "الطلبات",
            "العملاء",
            "المالية",
            "سجل التدقيق",
          ]);
        if (section === "products")
          await expect(page.locator(".adm-table")).toContainText(
            locale === "ar" ? "قفازات سترايك" : "Strike Boxing Gloves",
          );
        if (section === "customer-order")
          await expect(page.locator("h1")).toContainText("TMZ-REVIEW-42");
        if (section === "overview")
          await expect(page.locator("canvas")).toHaveAttribute(
            "aria-label",
            locale === "ar"
              ? "المبالغ الدائنة والمدينة اليومية المسجّلة بالروبية الهندية"
              : "Recorded daily credits and debits in INR",
          );
        if (width === 1440 && ["overview", "customer"].includes(section))
          await page.screenshot({
            path: `output/i18n/screenshots/${locale}-fixture-${section}.png`,
            fullPage: true,
          });
        checks.push(`${locale} ${width}px ${section}`);
      }
    }
  }
  await context.addCookies([{ name: "tameez-locale", value: "ar", url: base }]);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`${base}/?section=products`, { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "تعديل", exact: true })
    .first()
    .click();
  await page
    .getByRole("textbox", { name: "الفئة", exact: true })
    .fill("Accessories");
  await expect(
    page.getByRole("textbox", { name: "الفئة", exact: true }),
  ).toHaveValue("Accessories");
  await expect(
    page.getByRole("textbox", { name: "اسم المنتج", exact: true }),
  ).toHaveValue("Strike Boxing Gloves");
  await page.keyboard.press("Escape");
  await page.goto(`${base}/?section=orders`, { waitUntil: "networkidle" });
  await page
    .getByRole("combobox", { name: "حالة الدفع", exact: true })
    .selectOption("paid");
  await expect
    .poll(() =>
      requests.some(
        (r) =>
          r.path === "/api/admin/orders" &&
          r.query.includes("paymentStatus=paid"),
      ),
    )
    .toBe(true);
  checks.push(
    "Arabic product/category and status controls retain canonical English values",
  );
  await page.goto(`${base}/?section=customer`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "العناوين", exact: true }).click();
  await page.getByRole("button", { name: "تعديل", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "الدولة", exact: true }),
  ).toHaveValue("الهند");
  await page.getByRole("button", { name: "احفظ العنوان", exact: true }).click();
  await expect
    .poll(() =>
      requests.some(
        (r) =>
          r.path === "/api/addresses/fixture-address" &&
          r.method === "PATCH" &&
          JSON.parse(r.body).country === "IN",
      ),
    )
    .toBe(true);
  checks.push("Arabic country display preserves IN in address submissions");
  expect(errors).toEqual([]);
  await fs.writeFile(
    "output/i18n/protected-verification.json",
    JSON.stringify({ checks, pageErrors: errors, mockedData: true }, null, 2),
  );
  console.log(
    `PASS ${checks.length} protected-screen fixture checks; no real database writes`,
  );
} finally {
  await browser?.close();
  server.kill("SIGTERM");
  await new Promise((resolve) => {
    if (server.exitCode !== null) return resolve();
    server.once("exit", resolve);
    setTimeout(() => {
      server.kill("SIGKILL");
      resolve();
    }, 3000).unref();
  });
  await fs.rm(directory, { recursive: true, force: true });
}
