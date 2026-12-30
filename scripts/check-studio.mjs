import { chromium, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const base = process.env.STUDIO_TEST_URL || 'http://localhost:3000';
await page.context().addCookies([{ name: 'tameez-locale', value: 'en', url: base }]);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const checks = [];
try {
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('heading', { name: 'BRING YOUR OWN FIGHT.' })).toBeVisible();
  await page.screenshot({ path: 'docs/research/studio/home-desktop.png', fullPage: true });
  await page.locator('.strike-feature').scrollIntoViewIfNeeded();
  await page.waitForTimeout(850);
  await page.locator('.strike-feature').screenshot({ path: 'docs/research/studio/strike-feature.png' });
  const box = await page.locator('.glove-stage').boundingBox();
  await page.mouse.move(box.x + box.width * .8, box.y + box.height * .2);
  await expect.poll(() => page.locator('.glove-stage').evaluate((e) => e.style.getPropertyValue('--turn-y'))).not.toBe('');
  await page.mouse.move(0, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.mouse.move(box.x + box.width * .8, box.y + box.height * .2);
  await expect(page.locator('.stage-glove')).toHaveCSS('transform', 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('link', { name: 'Meet Strike', exact: false }).click();
  await expect(page.locator('.image-thumbnails button')).toHaveCount(4);
  await page.getByRole('button', { name: 'View product image 3', exact: true }).click();
  await expect(page.locator('.main-product-image')).toHaveAttribute('src', '/images/studio/strike-white.webp');
  checks.push('Desktop campaign, pointer perspective, reduced motion and Strike gallery');
  await page.goto(`${base}/collections/all`, { waitUntil: 'networkidle' });
  await expect(page.locator('.product-card')).toHaveCount(9);
  await page.getByRole('button', { name: 'Accessories', exact: true }).click();
  await expect(page.locator('.product-card')).toHaveCount(1);
  await expect(page.locator('.product-card img')).toHaveAttribute('src', '/images/studio/wraps-pair.webp');
  await page.getByRole('link', { name: 'Everyday Hand Wraps', exact: true }).first().click();
  await expect(page.locator('.image-thumbnails button')).toHaveCount(3);
  await page.getByRole('button', { name: 'View product image 2', exact: true }).click();
  await expect(page.locator('.main-product-image')).toHaveAttribute('src', '/images/studio/model-wraps.webp');
  await page.screenshot({ path: 'docs/research/studio/wraps-product.png', fullPage: true });
  checks.push('All nine listings, accessory filtering and hand-wrap model gallery');
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(await page.locator('img').evaluateAll((imgs) => imgs.every((im) => im.complete && im.naturalWidth > 0))).toBe(true);
    await page.screenshot({ path: `docs/research/studio/home-${width}.png`, fullPage: true });
    if (width === 390) {
      await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Open navigation', exact: true })).toBeFocused();
    }
    checks.push(`${width}px responsive layout, loaded images and mobile navigation`);
  }
  expect(errors).toEqual([]);
  await fs.writeFile('docs/research/studio/verification.json', JSON.stringify({ checks, pageErrors: errors }, null, 2));
  console.log(JSON.stringify({ checks, pageErrors: errors }, null, 2));
} finally {
  await browser.close();
}
