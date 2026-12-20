'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Next's default scroll restoration only jumps to the new page when the target segment isn't
 * already in the viewport, and it ignores sticky/fixed elements such as the header, so a click from
 * partway down one page can land partway down the next.
 *
 * Forcing a `scrollTo(0,0)` here isn't enough by itself. Immediately after this effect runs, Next's
 * router calls `.focus()` on the new page's root (`<main tabIndex={-1}>`, for a11y, so screen readers
 * announce the new page) — and the browser's own focus handling then scrolls the page to pull that
 * focused element out from under the fixed header, landing a header's-height below the top instead of
 * at 0. Traced with monkey-patched `scrollTo`/`scrollIntoView`/`scrollTop` and confirmed by disabling
 * `focus()` outright (which keeps scrollY at 0): this isn't a call we can see or intercept at the JS
 * level (no `scrollIntoView()` call, no `scrollTop` assignment observed) — it's internal to the
 * browser, and it's animated by this site's global `scroll-behavior: smooth` (confirmed by forcing
 * `scroll-behavior: auto`, which made the drift disappear entirely).
 *
 * So instead of fighting it synchronously, this issues the first jump immediately (so the very first
 * paint is already at the top), then one more corrective jump two animation frames later. By then,
 * Next's `.focus()` call has already happened (same task) and its scroll animation is underway; our
 * explicit `scrollTo(..., { behavior: 'instant' })` interrupts that in-flight animation and re-pins the
 * page at 0 for good — an explicit scroll call always wins over an in-progress smooth one. Confirmed
 * empirically (traced with performance marks) that a single corrective call one frame after the focus
 * call is enough; two frames is used here for margin on slower devices, without resorting to a longer
 * fixed-length polling loop.
 *
 * Left alone:
 *   - same-page hash links (e.g. "#contact"): the pathname doesn't change, so this never runs.
 *   - cross-page links with a hash (e.g. "/services#consulting"): Next scrolls to that element itself.
 *   - a real scroll/key/touch from the person before the corrective frame cancels it, so this never
 *     fights someone who starts scrolling right after the page changes. (Relies on the browser's
 *     focus-driven scroll actually starting within our two-frame window; if it were ever delayed
 *     past that, the corrective jump would fire too early and the drift would win. Confirmed empirically
 *     that it doesn't take that long — see above — but it's a timing assumption, not a guarantee.)
 * Back/forward navigation is left entirely to the browser's native scroll restoration. Detected via a
 * `popstate` listener (registered once, on mount) that records `location.href` at the moment popstate
 * fires. The pathname-change effect below then only treats the navigation as back/forward if the
 * current `location.href` still matches what was recorded — not just "a popstate happened at some
 * point". That guards against a stale flag: a same-page hash link (e.g. "#contact") doesn't change the
 * pathname, so pressing Back afterwards fires popstate without ever running this effect (it only runs
 * on pathname changes) to consume a plain boolean flag; a subsequent, unrelated real navigation would
 * then wrongly read that leftover flag as "this is back/forward" and skip the top-jump. Comparing hrefs
 * instead means a later, different navigation's href simply won't match the stale recorded one.
 * Mounted high in the layout, before `{children}`, and using a layout effect, so the first jump runs
 * before any page content measures `window.scrollY`. (The mobile nav menu's `html.menu-open` class is
 * released in `Navigation.tsx` synchronously on link click, in the commit that follows the click,
 * before the actual pathname change commits — so by the time this effect's jump runs, the menu is
 * already closed and `overflow: hidden` already lifted; nothing here needs to wait on that.)
 */
const CANCEL_EVENTS = ['wheel', 'touchstart', 'keydown'] as const;

export default function ScrollToTop() {
  const pathname = usePathname();
  const isFirstRender = useRef(true);
  const popStateHref = useRef<string | null>(null);

  useEffect(() => {
    const onPopState = () => {
      popStateHref.current = window.location.href;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const wasPopState = popStateHref.current === window.location.href;
    popStateHref.current = null;
    if (wasPopState) return;
    if (window.location.hash) return;

    let raf = 0;

    const stop = () => {
      cancelAnimationFrame(raf);
      for (const event of CANCEL_EVENTS) window.removeEventListener(event, stop);
    };

    for (const event of CANCEL_EVENTS) window.addEventListener(event, stop, { passive: true });

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });

    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        stop();
      });
    });

    return stop;
  }, [pathname]);

  return null;
}
