import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = ['/', '/services', '/fit'];

for (const path of PAGES) {
  test.describe(`page ${path}`, () => {
    test.beforeEach(async ({ page }) => {
      // Reduced motion keeps ScrollReveal from hiding sections mid-scan.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
    });

    test('has no WCAG 2.2 AA axe violations', async ({ page }) => {
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .exclude('#turnstile-container-global')
        .analyze();
      expect(results.violations).toEqual([]);
    });

    test('has exactly one h1', async ({ page }) => {
      await expect(page.locator('h1')).toHaveCount(1);
    });
  });
}

// Selected work is off the home page for now (see SelectedWork.tsx); unskip if it comes back.
test.skip('home has no WCAG 2.2 AA axe violations with the project modal open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('region', { name: 'Projects' }).getByRole('group').first().getByRole('button').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .exclude('#turnstile-container-global')
    .analyze();
  expect(results.violations).toEqual([]);
});

test('skip link moves focus to main content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test.describe('header LinkedIn logo at 375', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('sits beside the wordmark on one row, with a 24px or larger target and no overflow', async ({ page }) => {
    await page.goto('/');
    const header = page.getByRole('banner');
    await expect(header.getByRole('button')).toHaveCount(0);
    const links = page.getByRole('navigation', { name: 'Social' }).getByRole('link');
    await expect(links).toHaveCount(1);
    await expect(links.first()).toHaveAccessibleName('LinkedIn (opens in a new tab)');
    const wordmark = (await header.getByRole('link', { name: 'tim52, home' }).boundingBox())!;
    const box = (await links.first().boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(24);
    expect(box.height).toBeGreaterThanOrEqual(24);
    // Same row: the logo's vertical center falls within the wordmark's height.
    expect(box.y + box.height / 2).toBeGreaterThan(wordmark.y);
    expect(box.y + box.height / 2).toBeLessThan(wordmark.y + wordmark.height);
    expect(box.x).toBeGreaterThan(wordmark.x + wordmark.width);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test('the LinkedIn logo is the only social link in the header and footer, and turns accent on focus', async ({ page }) => {
  await page.goto('/');
  for (const region of [page.getByRole('banner'), page.getByRole('contentinfo')]) {
    await expect(region.getByRole('link', { name: /Bluesky|Instagram/ })).toHaveCount(0);
    await expect(region.getByRole('link', { name: 'LinkedIn (opens in a new tab)' })).toHaveCount(1);
  }
  const link = page.getByRole('banner').getByRole('link', { name: 'LinkedIn (opens in a new tab)' });
  const box = (await link.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(32);
  expect(box.height).toBeGreaterThanOrEqual(32);
  await link.focus();
  await expect(link).toHaveCSS('color', 'rgb(47, 213, 138)');
  await expect(link).toHaveCSS('outline-style', 'solid');
});

test('drawings render finished under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const offsets = await page
    .locator('svg[data-draft] path')
    .evaluateAll((paths) => paths.map((p) => (p as SVGPathElement).style.strokeDashoffset));
  expect(offsets.length).toBeGreaterThan(0);
  for (const offset of offsets) {
    expect(['', '0', '0px']).toContain(offset);
  }
});
