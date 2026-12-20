'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { chainOpacity, type ChainPlan, chainState, planChain, rowWindows } from './chain';
import { docTop } from './dom';
import { SERVICES_INTRO_ANCHOR, SERVICES_INTRO_LOAD_STEP, servicesIntroDrawing } from './drawings/servicesIntro';
import { approach, GRID_CELL, pathData, snap, stageTop, timeline, toPixels, windowProgress } from './geometry';
import {
  INTRO_RETRACT_FROM,
  introProgress,
  introRetract,
  introRetractWindows,
  type IntroTiming,
  partialFrame,
  retractFrame,
  shouldClearBox2,
} from './introRetract';
import styles from '@/styles/components/Draft.module.scss';

const MARKER = 8;
const LOAD_SECONDS = 1.4;
const REDUCE = '(prefers-reduced-motion: reduce)';
// Matches the header Draft's staticBelow (1000): below it the header drawing stays static and faint.
const WIDE = '(min-width: 1000px)';
const HEADER_HEIGHT = servicesIntroDrawing.rows * GRID_CELL;

interface DiagramState {
  /** The header drawing's stage position, viewport px. */
  left: number;
  top: number;
  timing: IntroTiming;
  clearBox2: boolean;
  chain: ChainPlan | null;
  /** Page scroll draft windows, one per chain box. */
  windows: [number, number][];
  /** Largest page scroll, for smoothing a normalized scroll position. */
  maxScroll: number;
  /** Document top of the contact section's content, and the band (viewport px) it clears. */
  contactTop: number | null;
  band: [number, number];
}

const markerTransform = ([x, y]: readonly [number, number]) => `translate(${x} ${y}) rotate(45)`;

/** Rightmost edge of any line of text inside `el`, viewport px. */
function textRight(el: HTMLElement): number {
  let right = 0;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  if (typeof range.getClientRects !== 'function') return right;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const rect of Array.from(range.getClientRects())) right = Math.max(right, rect.right);
  }
  return right;
}

/** Document top of the first line of text inside `el`. */
function textTop(el: HTMLElement): number {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  if (typeof range.getBoundingClientRect !== 'function') return docTop(el);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    const rect = range.getBoundingClientRect();
    if (rect.height > 0) return rect.top + window.scrollY;
  }
  return docTop(el);
}

/**
 * The /services diagram, staged in one fixed layer: the header's two flow-chart boxes (drafted on load,
 * finished on scroll, then box 1 and its connector un-draw as the first row arrives; see introRetract.ts)
 * and the margin chain (chain.ts), one box per service row. The header Draft stays inline (`stage={false}`)
 * for no-JS, reduced motion, and below 1000px; while this is active it hides that inline copy.
 * Renders nothing on the server, under reduced motion, or below 1000px.
 */
export default function ServicesDiagram({ introId, rowsId }: { introId: string; rowsId: string }) {
  const [diagram, setDiagram] = useState<DiagramState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const markerRefs = useRef<(SVGRectElement | null)[]>([]);
  // The header's load step plays once per page visit. Its progress, the tween, and the current draw
  // function live outside the drawing effect, which re-runs on every re-measure (resize, zoom, fonts).
  const load = useRef({ value: 0, started: false });
  const tweenRef = useRef<{ kill: () => void } | null>(null);
  const drawRef = useRef<(() => void) | null>(null);
  const unmounted = useRef(false);
  useLayoutEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      tweenRef.current?.kill();
    };
  }, []);

  useLayoutEffect(() => {
    const reduce = window.matchMedia(REDUCE);
    const wide = window.matchMedia(WIDE);
    let last = '';
    const measure = () => {
      const intro = document.getElementById(introId);
      const root = intro?.querySelector<HTMLElement>('[data-draft-root]');
      const rows = document.getElementById(rowsId);
      const first = rows?.firstElementChild as HTMLElement | null | undefined;
      let next: DiagramState | null = null;
      if (intro && root && rows && first && !reduce.matches && wide.matches) {
        const vh = window.innerHeight;
        const headerBottom = document.querySelector<HTMLElement>('[data-site-header]')?.offsetHeight ?? 0;
        // Placed like a staged Draft with side="right" (the header placeholder is right-anchored in
        // services.module.scss): its left edge snapped outward to the right, on the shared stage line.
        const top = stageTop(vh, HEADER_HEIGHT, headerBottom, docTop(root) - docTop(intro));
        const left = snap(root.getBoundingClientRect().left, GRID_CELL, 'ceil');
        const box2Left = left + SERVICES_INTRO_ANCHOR.left * GRID_CELL;
        // The rightmost line of row text (any bullet, title, or tagline), not the container edge. Falls back
        // to the rows' edge where text can't be measured.
        const rowTextRight = textRight(rows) || first.getBoundingClientRect().right;
        const chain = planChain({
          cols: Math.floor(document.documentElement.clientWidth / GRID_CELL),
          rows: Math.floor(vh / GRID_CELL),
          // Snapped up to a cell, plus a cell of clearance.
          minCol: Math.ceil(rowTextRight / GRID_CELL) + 1,
          anchor: {
            row: top / GRID_CELL + SERVICES_INTRO_ANCHOR.row,
            left: left / GRID_CELL + SERVICES_INTRO_ANCHOR.left,
            right: left / GRID_CELL + SERVICES_INTRO_ANCHOR.right,
          },
          count: rows.children.length,
        });
        const windows = chain
          ? rowWindows(
              (Array.from(rows.children) as HTMLElement[]).slice(0, chain.count).map((el) => docTop(el)),
              vh,
            )
          : [];
        // Contact is the next content block after the last service row (the root layout renders it after
        // <main>), and its drawing is what the diagram makes way for.
        const contact = document.getElementById('contact');
        const contactTop = contact ? docTop(contact) + (parseFloat(getComputedStyle(contact).paddingTop) || 0) : null;
        const clearBox2 = shouldClearBox2(box2Left, rowTextRight);
        // What is still on screen when contact arrives: box 2 (if it stays) and the chain.
        const bandTop = clearBox2 && chain ? chain.top * GRID_CELL : top;
        const bandBottom = Math.max(top + HEADER_HEIGHT, chain ? chain.bottom * GRID_CELL : 0);
        next = {
          left,
          top,
          timing: { stageTop: top, stageBottom: top + HEADER_HEIGHT, textTop: textTop(rows) },
          clearBox2,
          chain,
          windows,
          maxScroll: Math.max(1, document.documentElement.scrollHeight - vh),
          contactTop,
          band: [bandTop, bandBottom],
        };
        intro.dataset.diagram = 'on';
      } else if (intro) {
        delete intro.dataset.diagram;
      }
      const key = JSON.stringify(next);
      if (key !== last) {
        last = key;
        setDiagram(next);
      }
    };
    measure();
    // Re-measure once web fonts settle (a late Archivo swap moves the text and the page height). The load
    // step lives outside the drawing effect, so this can't replay it.
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) measure();
    });
    reduce.addEventListener?.('change', measure);
    wide.addEventListener?.('change', measure);
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(document.body);
    return () => {
      alive = false;
      reduce.removeEventListener?.('change', measure);
      wide.removeEventListener?.('change', measure);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
      const intro = document.getElementById(introId);
      if (intro) delete intro.dataset.diagram;
    };
  }, [introId, rowsId]);

  const headerPaths = useMemo(() => servicesIntroDrawing.routes.map((r) => pathData(toPixels(r.points))), []);
  const chainPaths = useMemo(
    () => diagram?.chain?.routes.map((r) => pathData(toPixels(r.points))) ?? [],
    [diagram],
  );

  // Same scroll, smoothing, and cleanup pattern as Draft: drafting and un-drafting ease toward the scroll
  // position on rAF only while catching up; opacity follows scroll directly; a fading diagram snaps.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!diagram || !svg) return;
    const { timing, clearBox2, chain, windows, maxScroll, contactTop, band } = diagram;
    const retractWindows = introRetractWindows(clearBox2);
    const headerCount = servicesIntroDrawing.routes.length;
    // Smoothing eases a normalized scroll position; drafting, un-drafting, and the chain all follow it.
    const target = { u: 0 };
    const shown = { u: 0 };

    const paint = (i: number, frame: { dashArray: string; dashOffset: number; marker: readonly [number, number]; visible: boolean }) => {
      const path = pathRefs.current[i];
      const marker = markerRefs.current[i];
      if (path) {
        path.style.strokeDasharray = frame.dashArray;
        path.style.strokeDashoffset = `${frame.dashOffset}`;
        // A fully retracted route leaves a zero-length dash, which square line caps would draw as a dot.
        path.style.opacity = frame.visible ? '' : '0';
      }
      if (marker) {
        marker.setAttribute('transform', markerTransform(frame.marker));
        marker.style.opacity = frame.visible ? '1' : '0';
      }
    };

    const draw = () => {
      const y = shown.u * maxScroll;
      const t = timeline(load.current.value, introProgress(y, timing), SERVICES_INTRO_LOAD_STEP);
      const retract = introRetract(y, timing);
      const state = chain ? chainState(y, windows, chain.count) : null;
      servicesIntroDrawing.routes.forEach((route, i) => {
        // Box 2 stays as the chain's root unless it would sit over row text; then it un-draws in the chain
        // sequence instead of with box 1.
        const frame =
          i === 2 && !clearBox2
            ? partialFrame(route, windowProgress(route.window, t), state?.root ?? 0, 'end')
            : retractFrame(route, t, retract, retractWindows[i], INTRO_RETRACT_FROM[i]);
        paint(i, frame);
      });
      chain?.routes.forEach((route, j) => {
        const r = state!.routes[j];
        // Boxes retract from their end; links from their start, toward the next box.
        paint(headerCount + j, partialFrame(route, r.draw, r.retract, j % 2 === 0 ? 'start' : 'end'));
      });
    };

    let smoothRaf = 0;
    let lastStamp = 0;
    const smooth = (stamp: number) => {
      const now = Number.isFinite(stamp) ? stamp : performance.now();
      shown.u = approach(shown.u, target.u, Math.max(0, now - lastStamp) / 1000);
      lastStamp = now;
      draw();
      smoothRaf = shown.u === target.u ? 0 : requestAnimationFrame(smooth);
    };

    let snapNext = true;
    const update = () => {
      const y = window.scrollY;
      target.u = y / maxScroll;
      const opacity = contactTop === null ? 1 : chainOpacity(contactTop - y, band[0], band[1]);
      svg.style.opacity = `${opacity}`;
      if (snapNext || opacity < 1) {
        snapNext = false;
        shown.u = target.u;
        cancelAnimationFrame(smoothRaf);
        smoothRaf = 0;
        draw();
      } else if (shown.u !== target.u && !smoothRaf) {
        lastStamp = performance.now();
        smoothRaf = requestAnimationFrame(smooth);
      }
    };
    update();

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    drawRef.current = draw;
    // The header's load step drafts once, over 1.4s, like the other staged drawings. Re-measures keep its
    // progress and the running tween, which draws through drawRef.
    if (!load.current.started) {
      load.current.started = true;
      import('gsap')
        .then(({ gsap }) => {
          if (unmounted.current) return;
          tweenRef.current = gsap.to(load.current, {
            value: 1,
            duration: LOAD_SECONDS,
            ease: 'power3.out',
            onUpdate: () => drawRef.current?.(),
          });
        })
        .catch(() => {
          // If GSAP fails, show the load step finished rather than not at all.
          load.current.value = 1;
          drawRef.current?.();
        });
    }

    return () => {
      if (drawRef.current === draw) drawRef.current = null;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(smoothRaf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [diagram]);

  if (!diagram) return null;
  const pathCount = headerPaths.length + chainPaths.length;
  const pathAt = (i: number) => (i < headerPaths.length ? headerPaths[i] : chainPaths[i - headerPaths.length]);
  return createPortal(
    <svg ref={svgRef} data-services-diagram="" aria-hidden="true" focusable="false" className={styles.layer}>
      {/* Half-pixel offset centers strokes on the fixed grid's 1px lines. */}
      {[
        { key: 'header', from: 0, to: headerPaths.length, x: diagram.left, y: diagram.top },
        { key: 'chain', from: headerPaths.length, to: pathCount, x: 0, y: 0 },
      ].map((group) => (
        <g key={group.key} data-part={group.key} transform={`translate(${group.x + 0.5} ${group.y + 0.5})`}>
          {Array.from({ length: group.to - group.from }, (_, k) => group.from + k).map((i) => (
            <path
              key={`p${i}`}
              ref={(el) => {
                pathRefs.current[i] = el;
              }}
              d={pathAt(i)}
              className={styles.stroke}
            />
          ))}
          {Array.from({ length: group.to - group.from }, (_, k) => group.from + k).map((i) => (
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
              style={{ opacity: 0 }}
            />
          ))}
        </g>
      ))}
    </svg>,
    document.body,
  );
}
