import { chromium, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const base = process.env.RESPONSIVE_TEST_URL || 'http://localhost:3000';
const output = 'output/ui-audit';
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.context().addCookies([{ name: 'tameez-locale', value: 'en', url: base }]);
page.setDefaultTimeout(10000);
const failures = [], checks = [];
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
try {
  for (const width of [320, 360, 390, 700, 701, 768, 938, 1024, 1051, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const routes = [320, 768, 1440].includes(width)
      ? ['/', '/collections/all', '/products/strike-boxing-gloves', '/login', '/signup', '/checkout', '/pages/size-guide', '/pages/contact', '/wishlist']
      : ['/'];
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const issues = await page.evaluate(() => {
        const visible = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width && r.height && s.visibility !== 'hidden' && s.display !== 'none'; };
        const result = [];
        if (document.documentElement.scrollWidth > innerWidth + 1) result.push('Document overflows horizontally');
        document.querySelectorAll('h1,h2,h3,p,.button,.header-inner').forEach((e) => {
          if (visible(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).textOverflow !== 'ellipsis') result.push(`Clipped text: ${e.textContent.trim().slice(0, 50)}`);
        });
        if (innerWidth <= 700) document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]),select,textarea').forEach((e) => {
          if (visible(e) && parseFloat(getComputedStyle(e).fontSize) < 16) result.push(`Small form text: ${e.name || e.tagName}`);
        });
        const hero = document.querySelector('.studio-hero'), content = document.querySelector('.hero-content');
        if (hero && content && content.getBoundingClientRect().bottom > hero.getBoundingClientRect().bottom + 1) result.push('Hero content extends beyond section');
        return result;
      });
      if (issues.length) failures.push({ width, route, issues });
      if ([320, 768, 1440].includes(width)) await page.screenshot({ path: `${output}/after-${width}-${route.replaceAll('/', '_')}.png`, fullPage: true });
      checks.push(`${width}px ${route}`);
    }
  }
  expect(failures).toEqual([]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/collections/all`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Accessories', exact: true }).click();
  await expect(page.locator('.product-card')).toHaveCount(1);
  await page.getByRole('link', { name: 'Boxing gloves', exact: true }).first().click();
  await expect(page.locator('.product-card')).toHaveCount(8);
  await page.goto(`${base}/collections/new`, { waitUntil: 'networkidle' });
  await expect(page.locator('.product-card')).toHaveCount(3);
  await expect(page.locator('.product-card-label')).toHaveText(['New', 'New', 'New']);
  checks.push('Collection navigation clears stale filters; new arrivals shows only New products');
  for (const [width, height] of [[320, 640], [812, 375], [768, 600]]) {
    await page.setViewportSize({ width, height });
    await page.goto(base, { waitUntil: 'networkidle' });
    for (const name of ['Open navigation', 'Search products', 'Shopping bag, 0 items', 'Quick add Strike Boxing Gloves']) {
      const trigger = page.getByRole('button', { name, exact: true });
      await trigger.click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().bottom <= innerHeight + 1)).toBe(true);
      if (name === 'Open navigation') {
        const last = dialog.getByRole('link', { name: 'Help & contact' });
        await last.scrollIntoViewIfNeeded();
        await expect(last).toBeInViewport();
      }
      if (name.startsWith('Shopping bag')) {
        const action = dialog.getByRole('link', { name: 'Explore the collection' });
        await action.scrollIntoViewIfNeeded();
        await expect(action).toBeInViewport();
      }
      if (name === 'Search products') {
        await page.getByRole('searchbox', { name: 'Search products' }).fill('wraps');
        await expect(dialog.locator('.search-results a')).toHaveCount(1);
      }
      await page.screenshot({ path: `${output}/after-dialog-${width}-${name.split(' ')[0]}.png` });
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
    }
    checks.push(`${width}×${height} menu, search, bag and quick-add remain reachable with focus return`);
  }
  expect(pageErrors).toEqual([]);
  const result = { base, checks, failures, pageErrors };
  await fs.writeFile(`${output}/verification.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
