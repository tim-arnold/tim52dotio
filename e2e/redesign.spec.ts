import { expect, test } from '@playwright/test';

test('code samples page is gone', async ({ page }) => {
  const response = await page.goto('/code-samples');
  expect(response?.status()).toBe(404);
});

test('/fit is noindex and not linked from the site', async ({ page }) => {
  await page.goto('/fit');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  for (const path of ['/', '/portfolio', '/services']) {
    await page.goto(path);
    await expect(page.locator('a[href="/fit"]')).toHaveCount(0);
  }
});

test('sitemap lists public pages only', async ({ request }) => {
  const body = await (await request.get('/sitemap.xml')).text();
  expect(body).toContain('https://tim52.io/services');
  expect(body).not.toContain('/fit');
  expect(body).not.toContain('/code-samples');
});

test('home sections render proof first', async ({ page }) => {
  await page.goto('/');
  const ids = await page
    .locator('section[id]')
    .evaluateAll((sections) => sections.map((s) => s.id));
  expect(ids).toEqual(['about', 'services', 'work', 'ask', 'contact']);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Technology that works for your mission.');
});

test('nav Contact link reaches the contact section from an inner page', async ({ page }) => {
  await page.goto('/services');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Contact' }).click();
  await expect(page.locator('#contact')).toBeInViewport();
});

test('home service cards deep-link to their services row', async ({ page }) => {
  await page.goto('/');
  const first = page.locator('#services a[href^="/services#"]').first();
  const href = await first.getAttribute('href');
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${href!.replace('#', '\\#')}$`));
  await expect(page.locator(`#${href!.split('#')[1]}`)).toBeInViewport();
});
