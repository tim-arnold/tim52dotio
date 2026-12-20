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

test('home has no WCAG 2.2 AA axe violations with the project modal open', async ({ page }) => {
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

test.describe('header social links at 375', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('fit beside the wordmark on one row, with 24px targets and no overflow', async ({ page }) => {
    await page.goto('/');
    const header = page.getByRole('banner');
    await expect(header.getByRole('button')).toHaveCount(0);
    const links = page.getByRole('navigation', { name: 'Social' }).getByRole('link');
    await expect(links).toHaveCount(3);
    const wordmark = (await header.getByRole('link', { name: 'tim52, home' }).boundingBox())!;
    const boxes = await Promise.all((await links.all()).map(async (l) => (await l.boundingBox())!));
    for (const box of boxes) {
      expect(box.width).toBeGreaterThanOrEqual(24);
      expect(box.height).toBeGreaterThanOrEqual(24);
      expect(Math.abs(box.y - boxes[0].y)).toBeLessThan(1);
      expect(box.x).toBeGreaterThan(wordmark.x + wordmark.width);
      expect(box.x + box.width).toBeLessThanOrEqual(375);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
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
