import { expect, test } from '@playwright/test';

test('home metadata reflects nonprofit positioning', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Tim Arnold: Technology that works for your mission | tim52.io');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Fractional Director of Technology/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Tim Arnold: Technology that works for your mission',
  );
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1d1a19');
});

test('home JSON-LD names the current role', async ({ page }) => {
  await page.goto('/');
  const json = await page.locator('script[type="application/ld+json"]').textContent();
  const data = JSON.parse(json!);
  expect(data.jobTitle).toBe('Fractional Director of Technology');
});

test('every image has alt text', async ({ page }) => {
  await page.goto('/');
  for (const img of await page.locator('img').all()) {
    await expect(img).toHaveAttribute('alt', /.*/);
  }
  // Client logos are content, so their alt text can't be empty.
  const logos = await page.locator('#work img').all();
  expect(logos.length).toBeGreaterThan(0);
  for (const logo of logos) await expect(logo).toHaveAttribute('alt', /.+/);
});

test('manifest is served with the new theme', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.json');
  const manifest = await (await request.get('/manifest.json')).json();
  expect(manifest.theme_color).toBe('#1d1a19');
  expect(manifest.start_url).toBe('/');
});
