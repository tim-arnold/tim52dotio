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

test.describe('mobile menu', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('opens, focuses the first link, and closes on Escape', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('button[aria-controls="mobile-menu"]');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#mobile-menu').getByRole('link', { name: 'Work' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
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
