import { expect, type Locator, type Page, test } from '@playwright/test';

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

test('contact section closes inner pages without a nav link', async ({ page }) => {
  await page.goto('/services');
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Contact' })).toHaveCount(0);
  await expect(page.locator('#contact')).toHaveCount(1);
});

test('home service cards deep-link to their services row', async ({ page }) => {
  await page.goto('/');
  const first = page.locator('#services a[href^="/services#"]').first();
  const href = await first.getAttribute('href');
  await first.click();
  await expect(page).toHaveURL(new RegExp(`${href!.replace('#', '\\#')}$`));
  await expect(page.locator(`#${href!.split('#')[1]}`)).toBeInViewport();
});

test.describe('fixed plan-paper grid and staged drawings', () => {
  const opacityOf = (locator: Locator) => () =>
    locator.evaluate((el) => Number(getComputedStyle(el).opacity));
  const positions = (page: Page) =>
    page.locator('svg[data-draft]').evaluateAll((els) => els.map((el) => getComputedStyle(el).position));

  test('at 1440x900, drawings stay put on the fixed grid and crossfade', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('.plan-grid')).toHaveCSS('position', 'fixed');

    // Staged drawings are portaled to <body> in document order: hero first, then services.
    const hero = page.locator('body > svg[data-draft]').nth(0);
    const services = page.locator('body > svg[data-draft]').nth(1);
    await expect(hero).toHaveCSS('position', 'fixed');
    const before = await hero.boundingBox();
    await page.evaluate(() => window.scrollBy({ top: 300, behavior: 'instant' }));
    await page.waitForTimeout(200);
    expect(await hero.boundingBox()).toEqual(before);

    await page.evaluate(() => {
      const section = document.querySelector('#services')!;
      window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - 80, behavior: 'instant' });
    });
    await expect.poll(opacityOf(hero)).toBeLessThan(0.05);
    await expect.poll(opacityOf(services)).toBeGreaterThan(0.95);
  });

  test('/portfolio stages one drawing besides the contact one at 1440', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/portfolio');
    const drawings = page.locator('body > svg[data-draft]');
    await expect(drawings).toHaveCount(2);
    await expect(page.locator('svg[data-draft]')).toHaveCount(2);
  });

  test('/portfolio shows scroll-linked grid pulses behind the cards at 1440', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/portfolio');
    const pulses = page.locator('svg[data-grid-pulses]');
    await expect(pulses).toHaveCount(1);
    await expect(pulses).toHaveCSS('position', 'fixed');
    const seen = await page.evaluate(async () => {
      const grid = document.getElementById('projects')!;
      const top = grid.getBoundingClientRect().top + window.scrollY;
      for (let y = top - innerHeight / 2; y < top + grid.offsetHeight; y += 40) {
        window.scrollTo({ top: y, behavior: 'instant' });
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const shown = Array.from(document.querySelectorAll<SVGGElement>('svg[data-grid-pulses] g > g')).some(
          (g) => Number(getComputedStyle(g).opacity) > 0 && Number(g.querySelector('path')!.style.strokeDashoffset) < Number(g.querySelector('path')!.style.strokeDasharray),
        );
        if (shown) return true;
      }
      return false;
    });
    expect(seen).toBe(true);
  });

  test('/portfolio has no grid pulses at 375 or under reduced motion', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/portfolio');
    await page.waitForTimeout(300);
    await expect(page.locator('svg[data-grid-pulses]')).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/portfolio');
    await page.waitForTimeout(300);
    await expect(page.locator('svg[data-grid-pulses]')).toHaveCount(0);
  });

  test('the finished hero drawing is not visible before hydration at 1440', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const svg = document.querySelector('[data-draft-root] svg[data-draft][width="504"]');
        // Inline means not yet staged; it must be hidden. Already staged (portaled) is fine.
        (window as unknown as { __heroInline: string }).__heroInline = svg ? getComputedStyle(svg).visibility : 'staged';
      });
    });
    await page.goto('/');
    expect(await page.evaluate(() => (window as unknown as { __heroInline: string }).__heroInline)).not.toBe('visible');
  });

  test('if the app JS never runs, the finished drawings appear after the fallback', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route('**/_next/static/chunks/**', (route) => route.abort());
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const svg = document.querySelector('[data-draft-root] svg[data-draft][width="504"]');
        (window as unknown as { __heroInline: string }).__heroInline = svg ? getComputedStyle(svg).visibility : 'missing';
      });
    });
    await page.goto('/');
    expect(await page.evaluate(() => (window as unknown as { __heroInline: string }).__heroInline)).toBe('hidden');
    const hero = page.locator('[data-draft-root] svg[data-draft][width="504"]');
    await expect(hero).toBeVisible({ timeout: 5000 });
    await expect(page.locator('html')).not.toHaveClass(/draft-pending/);
  });

  test('/services stages its header boxes and grows a margin chain through the rows at 1440', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/services');
    // The header boxes and the contact drawing are staged.
    await expect(page.locator('body > svg[data-draft]')).toHaveCount(2);
    await expect(page.locator('body > svg[data-draft]').first()).toHaveCSS('position', 'fixed');
    const chain = page.locator('svg[data-service-chain]');
    await expect(chain).toHaveCount(1);
    await expect(chain).toHaveCSS('position', 'fixed');

    // Share of the chain's stroke length drawn, once smoothing settles.
    const drawn = async (y: number) => {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      let previous = -1;
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(150);
        const value = await chain.evaluate((svg) => {
          const paths = Array.from(svg.querySelectorAll('path'));
          const total = paths.reduce((sum, p) => sum + Number(p.style.strokeDasharray), 0);
          const left = paths.reduce((sum, p) => sum + Number(p.style.strokeDashoffset), 0);
          return 1 - left / total;
        });
        if (value === previous) return value;
        previous = value;
      }
      return previous;
    };
    const rowsTop = await page.evaluate(
      () => document.getElementById('service-rows')!.getBoundingClientRect().top + window.scrollY,
    );
    const early = await drawn(rowsTop - 600);
    const middle = await drawn(rowsTop + 300);
    const late = await drawn(rowsTop + 900);
    expect(early).toBeLessThan(middle);
    expect(middle).toBeLessThan(late);
    // Scrolling back rewinds.
    expect(await drawn(rowsTop - 600)).toBeCloseTo(early, 2);
    // Never over the rows: every chain box is right of the rows' content.
    const overlap = await page.evaluate(() => {
      const rows = document.getElementById('service-rows')!.firstElementChild!.getBoundingClientRect();
      return Array.from(document.querySelectorAll('svg[data-service-chain] path')).some(
        (p) => p.getBoundingClientRect().left < rows.right,
      );
    });
    expect(overlap).toBe(false);
  });

  test('/services chain fades out as the contact section arrives', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/services');
    const chain = page.locator('svg[data-service-chain]');
    await expect(chain).toHaveCount(1);
    await page.evaluate(() => {
      const rows = document.getElementById('service-rows')!;
      window.scrollTo({ top: rows.getBoundingClientRect().top + window.scrollY + rows.offsetHeight / 2, behavior: 'instant' });
    });
    await expect.poll(() => chain.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    await page.evaluate(() => {
      const contact = document.getElementById('contact')!;
      window.scrollTo({ top: contact.getBoundingClientRect().top + window.scrollY - 60, behavior: 'instant' });
    });
    await expect.poll(() => chain.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.05);
  });

  test('/services has no chain at 375 or under reduced motion', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/services');
    await page.waitForTimeout(300);
    await expect(page.locator('svg[data-service-chain]')).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/services');
    await page.waitForTimeout(300);
    await expect(page.locator('svg[data-service-chain]')).toHaveCount(0);
    await expect(page.locator('#services-intro svg[data-draft]')).toBeVisible();
  });

  test('at 375 wide, drawings stay inline', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/');
    await page.waitForTimeout(300);
    expect(await positions(page)).not.toContain('fixed');
  });

  test('under reduced motion, drawings stay inline', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(300);
    expect(await positions(page)).not.toContain('fixed');
  });
});

test.describe('every page navigation lands at the top of the new page', () => {
  const VIEWPORTS = [
    { name: '1440x900', width: 1440, height: 900 },
    { name: '375x812', width: 375, height: 812 },
  ] as const;

  async function scrollPartway(page: Page) {
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight * 0.6, behavior: 'instant' }));
    await page.waitForTimeout(100);
  }

  async function openMobileMenuIfPresent(page: Page) {
    const toggle = page.getByRole('button', { name: /Open menu/ });
    if (await toggle.isVisible()) await toggle.click();
  }

  for (const vp of VIEWPORTS) {
    test.describe(vp.name, () => {
      test.use({ viewport: { width: vp.width, height: vp.height } });

      test('nav Work link lands at the top', async ({ page }) => {
        await page.goto('/');
        await scrollPartway(page);
        await openMobileMenuIfPresent(page);
        await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Work' }).click();
        await page.waitForURL('**/portfolio');
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      });

      test('nav Services link lands at the top', async ({ page }) => {
        await page.goto('/');
        await scrollPartway(page);
        await openMobileMenuIfPresent(page);
        await page
          .getByRole('navigation', { name: 'Main navigation' })
          .getByRole('link', { name: 'Services' })
          .click();
        await page.waitForURL('**/services');
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      });

      test('wordmark/home link lands at the top', async ({ page }) => {
        await page.goto('/portfolio');
        await scrollPartway(page);
        await page.locator('a[href="/"]').first().click();
        await page.waitForURL(/\/$/);
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      });

      test('/services#slug deep link lands on that row, not the top', async ({ page }) => {
        await page.goto('/');
        await scrollPartway(page);
        const first = page.locator('#services a[href^="/services#"]').first();
        const href = await first.getAttribute('href');
        await first.click();
        await page.waitForURL(new RegExp(`${href!.replace('#', '\\#')}$`));
        const slug = href!.split('#')[1];
        await expect(page.locator(`#${slug}`)).toBeInViewport();
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      });

      test('same-page #contact link still scrolls to the contact section', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('link', { name: /Start a conversation/ }).click();
        await page.waitForTimeout(500);
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
        await expect(page.locator('#contact')).toBeInViewport();
      });

      test('back button restores roughly the previous scroll position, not the top', async ({ page }) => {
        // Exact pixel parity isn't the contract here: the browser's own history scroll restoration is
        // what's being left alone (not forced to 0), and content layout can shift slightly (drawings
        // re-measuring, fonts) between leaving and returning to the page. What matters is that back
        // navigation is not caught by our "jump to top" correction and lands substantially back where
        // the person was, not at scrollY 0.
        await page.goto('/');
        await scrollPartway(page);
        const before = await page.evaluate(() => Math.round(window.scrollY));
        await openMobileMenuIfPresent(page);
        await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Work' }).click();
        await page.waitForURL('**/portfolio');
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
        await page.goBack();
        await page.waitForURL(/\/$/);
        await page.waitForTimeout(300);
        const after = await page.evaluate(() => Math.round(window.scrollY));
        expect(after).toBeGreaterThan(before * 0.3);
      });
    });
  }

  test('hero drawing is back in its load state after arriving at / from another page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/portfolio');
    await page.getByRole('link', { name: 'tim52, home' }).click();
    await page.waitForURL(/\/$/);
    // Match the hero drawing by its known width (504, same as in the crossfade test above), not
    // document position: other pages' staged drawings can still be present (portaled to <body>) while
    // their React trees finish unmounting, so index 0 isn't reliably the hero.
    const hero = page.locator('body > svg[data-draft][width="504"]');
    await expect(hero).toHaveCSS('position', 'fixed');
    await expect.poll(() => hero.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0.95);
  });

  test('a popstate with no pathname change does not leave a stale flag that skips the next real nav', async ({ page }) => {
    // Failing sequence: visit / -> click "Start a conversation" (#contact, no pathname change) ->
    // browser Back (popstate fires, pathname still '/', so nothing consumes a naive flag) -> click nav
    // "Work". Without the href-based popstate check, the leftover flag wrongly makes that last, entirely
    // unrelated navigation look like a back/forward one and skips the top-jump.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.getByRole('link', { name: /Start a conversation/ }).click();
    await page.waitForTimeout(300);
    await page.goBack();
    await page.waitForTimeout(300);
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Work' }).click();
    await page.waitForURL('**/portfolio');
    // Settled value, not an immediate read: this navigation's corrective jump (two rAFs after the
    // initial one) needs a moment to land, same as the focus-driven drift it's correcting for.
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 1000 }).toBe(0);
  });
});
