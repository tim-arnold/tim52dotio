'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  approach,
  type Drawing,
  GRID_CELL,
  pathData,
  routeFrame,
  snap,
  stageFrame,
  stageTop,
  timeline,
  toPixels,
} from './geometry';
import { docTop } from './dom';
import { revealDrafts } from './pending';
import styles from '@/styles/components/Draft.module.scss';

interface DraftProps {
  drawing: Drawing;
  side?: 'left' | 'right';
  loadStep?: number;
  staticBelow?: number;
  /** Starts this drawing's fade-out this many px of scroll earlier (the whole fade window shifts). */
  fadeLead?: number;
  /**
   * Set false to keep the drawing inline and finished at every width (the server markup). /services does
   * this for its header and stages the drawing itself, in ServicesDiagram.
   */
  stage?: boolean;
  className?: string;
}

const MARKER = 8;
const LOAD_SECONDS = 1.4;
// The fixed grid draws 1px lines starting on each GRID_CELL multiple; offset strokes onto the line centers.
const LINE_CENTER = 0.5;
const REDUCE = '(prefers-reduced-motion: reduce)';

const markerTransform = ([x, y]: readonly [number, number]) => `translate(${x} ${y}) rotate(45)`;

const narrowQuery = (staticBelow: number) => `(max-width: ${staticBelow - 1}px)`;

const canStage = (staticBelow: number) =>
  !window.matchMedia(REDUCE).matches && !window.matchMedia(narrowQuery(staticBelow)).matches;

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);

/**
 * The content block that follows this drawing's row: the row's next sibling, or the next sibling of the
 * nearest ancestor that has one. Returns null when no later drawing on the page uses the fixed stage,
 * so the last drawing holds. Read from the DOM at measure time, so it works across client navigations.
 */
function nextBlock(root: HTMLElement): HTMLElement | null {
  const laterStaged = Array.from(document.querySelectorAll<HTMLElement>('[data-draft-root]')).some(
    (other) =>
      other !== root &&
      root.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING &&
      canStage(Number(other.dataset.staticBelow)),
  );
  if (!laterStaged) return null;
  let el: Element | null = root.parentElement;
  while (el) {
    let next = el.nextElementSibling;
    while (next && SKIP.has(next.tagName)) next = next.nextElementSibling;
    if (next) return next as HTMLElement;
    el = el.parentElement;
  }
  return null;
}

export default function Draft({
  drawing,
  side = 'right',
  loadStep = 0,
  staticBelow = 1024,
  fadeLead = 0,
  stage = true,
  className,
}: DraftProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const markerRefs = useRef<(SVGRectElement | null)[]>([]);
  const [staged, setStaged] = useState(false);

  const width = drawing.cols * GRID_CELL;
  const height = drawing.rows * GRID_CELL;
  const routes = drawing.routes.map((route) => {
    const px = toPixels(route.points);
    return { d: pathData(px), end: px[px.length - 1] };
  });

  // Upgrade to the fixed stage only with motion allowed and at or above the static breakpoint.
  // Layout effects: staging and the first staged frame both commit before paint, so the finished inline
  // drawing never blanks for a frame while the portaled SVG waits at its CSS opacity of 0.
  useLayoutEffect(() => {
    const reduce = window.matchMedia(REDUCE);
    const narrow = window.matchMedia(narrowQuery(staticBelow));
    const update = () => setStaged(stage && !reduce.matches && !narrow.matches);
    update();
    // Staged or not, this drawing has settled before paint (layout effect), so stop hiding inline drawings.
    revealDrafts();
    reduce.addEventListener?.('change', update);
    narrow.addEventListener?.('change', update);
    return () => {
      reduce.removeEventListener?.('change', update);
      narrow.removeEventListener?.('change', update);
    };
  }, [staticBelow, stage]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const svg = svgRef.current;
    if (!staged || !root || !svg) return;

    // The drawing's own block: its section, or a page header such as /portfolio's.
    const section = root.closest<HTMLElement>('section, header') ?? root;
    const header = document.querySelector<HTMLElement>('[data-site-header]');
    const isHero = loadStep > 0;
    // `target` is the scroll-derived drafting progress; `shown` eases toward it (see approach()).
    const state = { load: isHero ? 0 : 1, target: 0, shown: 0 };

    const measure = () => {
      const headerBottom = header?.offsetHeight ?? 0;
      const ownDocTop = docTop(section);
      const top = stageTop(window.innerHeight, height, headerBottom, docTop(root) - ownDocTop);
      const left = snap(root.getBoundingClientRect().left, GRID_CELL, side === 'left' ? 'floor' : 'ceil');
      svg.style.left = `${left + LINE_CENTER}px`;
      svg.style.top = `${top + LINE_CENTER}px`;
      const next = nextBlock(root);
      return {
        top,
        headerBottom,
        ownDocTop,
        heroHeight: isHero ? section.offsetHeight : undefined,
        nextDocTop: next ? docTop(next) + (parseFloat(getComputedStyle(next).paddingTop) || 0) : null,
      };
    };

    const draw = () => {
      const t = timeline(state.load, state.shown, loadStep);
      drawing.routes.forEach((route, i) => {
        const frame = routeFrame(route, t);
        const path = pathRefs.current[i];
        const marker = markerRefs.current[i];
        if (path) {
          path.style.strokeDasharray = `${frame.length}`;
          path.style.strokeDashoffset = `${frame.dashOffset}`;
        }
        if (marker) {
          marker.setAttribute('transform', markerTransform(frame.marker));
          marker.style.opacity = frame.visible ? '1' : '0';
        }
      });
    };

    // Eases `shown` toward `target` on rAF; runs only while they differ, so nothing ticks while idle.
    let smoothRaf = 0;
    let last = 0;
    const smooth = (stamp: number) => {
      // Fall back to performance.now() if a rAF shim passes no timestamp, so time always advances.
      const now = Number.isFinite(stamp) ? stamp : performance.now();
      state.shown = approach(state.shown, state.target, Math.max(0, now - last) / 1000);
      last = now;
      draw();
      smoothRaf = state.shown === state.target ? 0 : requestAnimationFrame(smooth);
    };

    let m = measure();
    // Snap instead of easing on mount and after layout changes; easing is for scrolling.
    let snapNext = true;
    const update = () => {
      const y = window.scrollY;
      const frame = stageFrame({
        ownTop: m.ownDocTop - y,
        nextTop: m.nextDocTop === null ? null : m.nextDocTop - y,
        stageTop: m.top,
        stageBottom: m.top + height,
        headerBottom: m.headerBottom,
        viewportHeight: window.innerHeight,
        fadeLead,
        heroHeight: m.heroHeight,
      });
      state.target = frame.scroll;
      // Opacity stays directly scroll-linked so crossfades never lag.
      svg.style.opacity = `${frame.opacity}`;
      // Never let a fading drawing look unfinished.
      if (snapNext || frame.fading) {
        snapNext = false;
        state.shown = state.target;
        cancelAnimationFrame(smoothRaf);
        smoothRaf = 0;
        draw();
      } else if (state.shown !== state.target && !smoothRaf) {
        last = performance.now();
        smoothRaf = requestAnimationFrame(smooth);
      }
    };
    update();

    let raf = 0;
    const schedule = (remeasure: boolean) => () => {
      if (remeasure) {
        m = measure();
        snapNext = true;
      }
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
    };
    const onScroll = schedule(false);
    const onResize = schedule(true);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    // Content above can grow (fonts, images, the Ask answer); refresh measurements when the page resizes.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onResize);
    observer?.observe(document.body);

    let cancelled = false;
    let tween: { kill: () => void } | null = null;
    if (isHero) {
      import('gsap')
        .then(({ gsap }) => {
          if (cancelled) return;
          tween = gsap.to(state, { load: 1, duration: LOAD_SECONDS, ease: 'power3.out', onUpdate: draw });
        })
        .catch(() => {
          // If GSAP fails, fall back to the finished inline drawing, and make sure it isn't hidden.
          if (!cancelled) setStaged(false);
          revealDrafts();
        });
    }

    return () => {
      cancelled = true;
      tween?.kill();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(smoothRaf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [staged, drawing, height, loadStep, side, fadeLead]);

  const svg = (
    <svg
      ref={svgRef}
      data-draft=""
      aria-hidden="true"
      focusable="false"
      className={staged ? `${styles.svg} ${styles.staged}` : styles.svg}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      {routes.map((route, i) => (
        <path
          key={`p${i}`}
          ref={(el) => {
            pathRefs.current[i] = el;
          }}
          d={route.d}
          className={styles.stroke}
        />
      ))}
      {routes.map((route, i) => (
        <rect
          key={`m${i}`}
          ref={(el) => {
            markerRefs.current[i] = el;
          }}
          className={styles.marker}
          x={-MARKER / 2}
          y={-MARKER / 2}
          width={MARKER}
          height={MARKER}
          transform={markerTransform(route.end)}
        />
      ))}
    </svg>
  );

  return (
    <div
      ref={rootRef}
      data-draft-root=""
      data-static-below={staticBelow}
      className={[styles.draft, styles[side], className ?? ''].join(' ').trim()}
      style={{ width, height }}
    >
      {/* Portaled to <body> when staged so no transformed ancestor (ScrollReveal) can break position: fixed. */}
      {staged ? createPortal(svg, document.body) : svg}
    </div>
  );
}
