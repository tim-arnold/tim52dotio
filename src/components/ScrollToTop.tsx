'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Next's default scroll restoration only jumps to the new page when the target segment isn't
 * already in the viewport, and it ignores sticky/fixed elements such as the header, so a click from
 * partway down one page can land partway down the next. Worse: once we force the jump ourselves,
 * Next still calls `.focus()` on the new page's root (for a11y, so screen readers announce it), and
 * the browser's own focus handling then nudges the scroll back down over the next few frames to pull
 * the focused element out from under the fixed header, landing a header's-height below the top. That
 * nudge isn't driven by a JS API we can intercept (no `scrollIntoView` call, no `scrollTop` set we can
 * observe); it's internal to the browser's focus handling. So this re-asserts scrollY 0 on every
 * animation frame for a short window after each cross-page navigation, which wins the race regardless
 * of how the browser schedules its correction, while leaving three cases alone:
 *   - same-page hash links (e.g. "#contact"): the pathname doesn't change, so this never runs.
 *   - cross-page links with a hash (e.g. "/services#consulting"): Next scrolls to that element itself.
 *   - a real scroll/key/touch from the person during that window cancels the correction immediately,
 *     so it never fights a user who starts scrolling right after the page changes.
 * Back/forward navigation is detected via a `popstate` listener and left to the browser's native
 * scroll restoration. This is a heuristic: it assumes our `popstate` listener (registered once, on
 * mount) fires before the pathname-change effect below for the same navigation, which holds in
 * practice but isn't guaranteed by the DOM spec. Mounted high in the layout, before `{children}`, and
 * using a layout effect, so the first correction runs before any page content measures `window.scrollY`.
 */
const CORRECTION_FRAMES = 24;
const CANCEL_EVENTS = ['wheel', 'touchstart', 'keydown'] as const;

export default function ScrollToTop() {
  const pathname = usePathname();
  const isFirstRender = useRef(true);
  const isPopState = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      isPopState.current = true;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useLayoutEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const wasPopState = isPopState.current;
    isPopState.current = false;
    if (wasPopState) return;
    if (window.location.hash) return;

    let frame = 0;
    let raf = 0;

    const stop = () => {
      cancelAnimationFrame(raf);
      for (const event of CANCEL_EVENTS) window.removeEventListener(event, stop);
    };

    const tick = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      frame += 1;
      if (frame < CORRECTION_FRAMES) {
        raf = requestAnimationFrame(tick);
      } else {
        stop();
      }
    };

    for (const event of CANCEL_EVENTS) window.addEventListener(event, stop, { passive: true });
    tick();

    return stop;
  }, [pathname]);

  return null;
}
