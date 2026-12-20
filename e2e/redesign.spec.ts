import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';

test('code samples page is gone', async ({ page }) => {
  const response = await page.goto('/code-samples');
  expect(response?.status()).toBe(404);
});

test('/fit is noindex and not linked from the site', async ({ page }) => {
  await page.goto('/fit');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  for (const path of ['/', '/services']) {
    await page.goto(path);
    await expect(page.locator('a[href="/fit"]')).toHaveCount(0);
  }
});

test('/portfolio is gone from the static build and redirects to the home work section', () => {
  // Reads out/ on disk, so it only means something when the run serves that build (E2E_STATIC=1).
  test.skip(!process.env.E2E_STATIC, 'Needs the static build in out/, served by this run');
  const out = join(process.cwd(), 'out');
  expect(existsSync(join(out, 'index.html'))).toBe(true);
  expect(existsSync(join(out, 'portfolio.html'))).toBe(false);
  expect(existsSync(join(out, 'portfolio'))).toBe(false);
  expect(readFileSync(join(out, '_redirects'), 'utf8')).toMatch(/^\/portfolio \/#work 301$/m);
});

test('sitemap lists public pages only', async ({ request }) => {
  const body = await (await request.get('/sitemap.xml')).text();
  expect(body).toContain('https://tim52.io/services');
  expect(body).not.toContain('/fit');
  expect(body).not.toContain('/portfolio');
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

  test('/services stages its header boxes, un-draws box 1 as the rows arrive, and runs a rolling margin chain at 1440', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/services');
    const diagram = page.locator('svg[data-services-diagram]');
    await expect(diagram).toHaveCount(1);
    await expect(diagram).toHaveCSS('position', 'fixed');
    // The inline header drawing is hidden while the diagram stages it; contact is the only staged Draft.
    await expect(page.locator('#services-intro svg[data-draft]')).toBeHidden();
    await expect(page.locator('body > svg[data-draft]')).toHaveCount(1);

    // Share of each part's stroke length drawn, once smoothing settles.
    const settle = async (y: number) => {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      let previous = '';
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(150);
        const value = await diagram.evaluate((svg) => {
          const share = (selector: string) => {
            const paths = Array.from(svg.querySelectorAll<SVGPathElement>(selector));
            return paths.map((p) => {
              const parts = p.style.strokeDasharray.split(/[ ,]+/).map(Number);
              const total = parts.length > 1 ? parts[3] : parts[0];
              const drawn = parts.length > 1 ? parts[2] : total - Number(p.style.strokeDashoffset);
              return Math.round((drawn / total) * 100) / 100;
            });
          };
          return JSON.stringify({ header: share('g[data-part="header"] path'), chain: share('g[data-part="chain"] path') });
        });
        if (value === previous) return JSON.parse(value) as { header: number[]; chain: number[] };
        previous = value;
      }
      return JSON.parse(previous) as { header: number[]; chain: number[] };
    };
    const rowsTop = await page.evaluate(
      () => document.getElementById('service-rows')!.getBoundingClientRect().top + window.scrollY,
    );

    // Before the rows reach the drawing: box 1 and the connector are fully drawn.
    const before = await settle(150);
    expect(before.header.slice(0, 2)).toEqual([1, 1]);
    // Once the first row's text has reached the drawing: box 1 and the connector have un-drawn.
    const after = await settle(rowsTop - 200);
    expect(after.header.slice(0, 2)).toEqual([0, 0]);
    // The chain moves down the margin: boxes draft as their rows arrive and un-draw behind the scroll, with
    // at most 3 boxes on screen at once.
    const boxesShown = (state: { chain: number[] }) =>
      state.chain.map((v, i) => (i % 2 === 1 && v > 0 ? (i - 1) / 2 : -1)).filter((i) => i >= 0);
    const middle = await settle(rowsTop + 300);
    const late = await settle(rowsTop + 900);
    expect(Math.max(-1, ...boxesShown(middle))).toBeGreaterThan(Math.max(-1, ...boxesShown(after)));
    expect(boxesShown(middle).length).toBeLessThanOrEqual(3);
    expect(boxesShown(late).length).toBeLessThanOrEqual(3);
    expect(Math.max(...boxesShown(late))).toBeGreaterThan(Math.max(...boxesShown(middle)));
    expect(boxesShown(late)).not.toContain(0);
    // Scrolling back up redraws box 1.
    expect((await settle(150)).header.slice(0, 2)).toEqual([1, 1]);
  });

  for (const [width, height] of [
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`/services diagram never draws over row text at ${width}x${height}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width, height });
      await page.goto('/services');
      await expect(page.locator('svg[data-services-diagram]')).toHaveCount(1);
      const [from, to] = await page.evaluate(() => {
        const rows = document.getElementById('service-rows')!;
        const top = rows.getBoundingClientRect().top + window.scrollY;
        return [top - innerHeight, top + rows.offsetHeight];
      });
      for (let y = from; y <= to; y += 150) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
        await page.waitForTimeout(1800); // let drafting smoothing settle
        const hit = await page.evaluate(() => {
          // The same text measurement the component uses: every line box of row text.
          const lines: DOMRect[] = [];
          const walker = document.createTreeWalker(document.getElementById('service-rows')!, NodeFilter.SHOW_TEXT);
          const range = document.createRange();
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            if (!n.textContent?.trim()) continue;
            range.selectNodeContents(n);
            lines.push(...Array.from(range.getClientRects()));
          }
          const paths = Array.from(document.querySelectorAll<SVGPathElement>('svg[data-services-diagram] path'));
          for (const path of paths) {
            if (path.style.opacity === '0') continue;
            const box = path.getBoundingClientRect();
            const over = lines.find(
              (l) => box.left < l.right && box.right > l.left && box.top < l.bottom && box.bottom > l.top,
            );
            if (over) return { path: path.getAttribute('d'), line: [over.left, over.top, over.right, over.bottom] };
          }
          return null;
        });
        expect(hit, `at scroll ${y}`).toBeNull();
      }
    });
  }

  test('/services diagram clears out as the contact section arrives', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/services');
    const diagram = page.locator('svg[data-services-diagram]');
    await expect(diagram).toHaveCount(1);
    await page.evaluate(() => {
      const rows = document.getElementById('service-rows')!;
      window.scrollTo({ top: rows.getBoundingClientRect().top + window.scrollY + rows.offsetHeight / 2, behavior: 'instant' });
    });
    await expect.poll(() => diagram.evaluate((el) => Number(getComputedStyle(el).opacity))).toBe(1);
    await page.evaluate(() => {
      const contact = document.getElementById('contact')!;
      window.scrollTo({ top: contact.getBoundingClientRect().top + window.scrollY - 60, behavior: 'instant' });
    });
    await expect.poll(() => diagram.evaluate((el) => Number(getComputedStyle(el).opacity))).toBeLessThan(0.05);
  });

  test('/services has no diagram at 375 or under reduced motion, and shows the inline header drawing', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/services');
    await page.waitForTimeout(300);
    await expect(page.locator('svg[data-services-diagram]')).toHaveCount(0);
    await expect(page.locator('#services-intro svg[data-draft]')).toBeVisible();

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/services');
    await page.waitForTimeout(300);
    await expect(page.locator('svg[data-services-diagram]')).toHaveCount(0);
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

      test('nav Work link from another page lands on the home work section, below the header', async ({ page }) => {
        await page.goto('/services');
        await scrollPartway(page);
        await openMobileMenuIfPresent(page);
        await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Work' }).click();
        await page.waitForURL(/\/#work$/);
        const work = page.locator('#work');
        await expect(work).toBeInViewport();
        const headerBottom = await page.locator('[data-site-header]').evaluate((el) => el.getBoundingClientRect().bottom);
        // scroll-margin-top lands the section's top just below the sticky header: not under it, and within
        // two grid cells of it.
        const sectionTop = () => work.evaluate((el) => Math.round(el.getBoundingClientRect().top));
        await expect.poll(sectionTop).toBeGreaterThanOrEqual(Math.floor(headerBottom));
        expect(await sectionTop()).toBeLessThanOrEqual(headerBottom + 56);
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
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
        await page.goto('/services');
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
        await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Services' }).click();
        await page.waitForURL('**/services');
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
    await page.goto('/services');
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
    // "Services". Without the href-based popstate check, the leftover flag wrongly makes that last, entirely
    // unrelated navigation look like a back/forward one and skips the top-jump.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.getByRole('link', { name: /Start a conversation/ }).click();
    await page.waitForTimeout(300);
    await page.goBack();
    await page.waitForTimeout(300);
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Services' }).click();
    await page.waitForURL('**/services');
    // Settled value, not an immediate read: this navigation's corrective jump (two rAFs after the
    // initial one) needs a moment to land, same as the focus-driven drift it's correcting for.
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 1000 }).toBe(0);
  });
});

test.describe('home work carousel and project modal', () => {
  const carousel = (page: Page) => page.getByRole('region', { name: 'Projects' });
  const track = (page: Page) => page.locator('#work-track');

  test('Next moves the track by one slide', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.locator('#work').scrollIntoViewIfNeeded();
    const slides = carousel(page).getByRole('group');
    expect(await slides.count()).toBeGreaterThanOrEqual(2);
    await expect(slides.first()).toHaveAccessibleName(`1 of ${await slides.count()}`);
    const previous = page.getByRole('button', { name: 'Previous project' });
    await expect(previous).toHaveAttribute('aria-disabled', 'true');
    const step = await track(page).evaluate((el) => {
      const [a, b] = Array.from(el.children) as HTMLElement[];
      return b.offsetLeft - a.offsetLeft;
    });
    await page.getByRole('button', { name: 'Next project' }).click();
    await expect.poll(() => track(page).evaluate((el) => Math.round(el.scrollLeft))).toBe(step);
    await expect(previous).toHaveAttribute('aria-disabled', 'false');
  });

  test('the modal stays open after opening (dev StrictMode effect double-run included)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await carousel(page).getByRole('group').first().getByRole('button').click();
    await page.waitForTimeout(500);
    await expect(page.locator('dialog[open]')).toHaveCount(1);
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('cards have no visit link with JS; the modal has it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(carousel(page).getByRole('link')).toHaveCount(0);
    await expect(carousel(page).getByText('Visit site')).toHaveCount(0);
  });

  test('without JS, each card offers a visit link that announces the new tab', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    await page.goto('/');
    const links = carousel(page).getByRole('link', { name: /^Visit site.*\(opens in a new tab\)$/ });
    expect(await links.count()).toBe(await carousel(page).getByRole('group').count());
    await expect(links.first()).toHaveAttribute('target', '_blank');
    await expect(page.getByRole('button', { name: 'Next project' })).toHaveCount(0);
    await context.close();
  });

  test('a card opens the project modal, Escape closes it, and focus returns to the card', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const card = carousel(page).getByRole('group').first().getByRole('button');
    const title = (await card.textContent())!.trim();
    await card.click();
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
    await expect(dialog.getByRole('link', { name: /Visit site.*\(opens in a new tab\)/ })).toHaveAttribute('target', '_blank');
    expect(await page.evaluate(() => document.documentElement.classList.contains('modal-open'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(card).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.classList.contains('modal-open'))).toBe(false);
  });

  test('opening the modal locks scroll without shifting the page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const card = carousel(page).getByRole('group').first().getByRole('button');
    await card.scrollIntoViewIfNeeded();
    const before = await page.locator('#work-heading').boundingBox();
    await card.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe('hidden');
    expect((await page.locator('#work-heading').boundingBox())!.x).toBe(before!.x);
  });

  test('a text-selection drag from the description onto the backdrop leaves the modal open', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await carousel(page).getByRole('group').first().getByRole('button').click();
    const dialog = page.getByRole('dialog');
    const text = (await dialog.locator('p').nth(1).boundingBox())!;
    await page.mouse.move(text.x + 20, text.y + 5);
    await page.mouse.down();
    await page.mouse.move(10, 10, { steps: 5 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();
  });

  test('a backdrop click closes the modal', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const card = carousel(page).getByRole('group').first().getByRole('button');
    await card.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.mouse.click(10, 10);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(card).toBeFocused();
  });

  test('at 375 the track scrolls but the page never scrolls sideways', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await page.locator('#work').scrollIntoViewIfNeeded();
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    expect(await track(page).evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await track(page).evaluate((el) => el.scrollBy({ left: 300, behavior: 'instant' }));
    await expect.poll(() => track(page).evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    expect(await overflow()).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => window.scrollX)).toBe(0);
  });

  test('at 375 the modal fits inside the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/');
    await carousel(page).getByRole('group').first().getByRole('button').click();
    const box = await page.getByRole('dialog').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(box!.height).toBeLessThanOrEqual(667);
    // Scrolled to the end of the content, Close is still on screen.
    await page.getByRole('dialog').locator('> div').evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: 'instant' }));
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
  });
});
