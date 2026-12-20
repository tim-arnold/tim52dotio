'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { chainOpacity, type ChainPlan, chainTarget, planChain } from './chain';
import { docTop } from './dom';
import { SERVICES_INTRO_ANCHOR, servicesIntroDrawing } from './drawings/servicesIntro';
import { approach, GRID_CELL, pathData, routeFrame, snap, stageTop, toPixels } from './geometry';
import styles from '@/styles/components/Draft.module.scss';

const MARKER = 8;
const REDUCE = '(prefers-reduced-motion: reduce)';
// Matches the header drawing's staticBelow (1000): no chain where the header drawing isn't staged.
const WIDE = '(min-width: 1000px)';
// Each row's box drafts as the row's top moves from 60% to 30% of the way down the viewport, after the
// header boxes have mostly drafted.
const ROW_START = 0.6;
const ROW_END = 0.3;

interface ChainState {
  plan: ChainPlan;
  /** Page scroll windows, one per placed box. */
  windows: [number, number][];
  /** Document top of the contact section's content. */
  contactTop: number | null;
}

const markerTransform = ([x, y]: readonly [number, number]) => `translate(${x} ${y}) rotate(45)`;

/**
 * The /services margin chain (see chain.ts). It continues from the header drawing's second box, so it
 * repeats the header Draft's stage placement from the same pure functions. Renders nothing on the server,
 * under reduced motion, below 1000px, or when the right margin is too narrow.
 */
export default function ServiceChain({ introId, rowsId }: { introId: string; rowsId: string }) {
  const [chain, setChain] = useState<ChainState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const markerRefs = useRef<(SVGRectElement | null)[]>([]);

  useLayoutEffect(() => {
    const reduce = window.matchMedia(REDUCE);
    const wide = window.matchMedia(WIDE);
    let last = '';
    const measure = () => {
      const intro = document.getElementById(introId);
      const root = intro?.querySelector<HTMLElement>('[data-draft-root]');
      const rows = document.getElementById(rowsId);
      const first = rows?.firstElementChild as HTMLElement | null | undefined;
      let next: ChainState | null = null;
      if (intro && root && rows && first && !reduce.matches && wide.matches) {
        const vh = window.innerHeight;
        const headerBottom = document.querySelector<HTMLElement>('[data-site-header]')?.offsetHeight ?? 0;
        // Same placement as the header Draft's fixed stage (Draft.tsx), so the chain meets its second box.
        const top = stageTop(vh, servicesIntroDrawing.rows * GRID_CELL, headerBottom, docTop(root) - docTop(intro));
        const left = snap(root.getBoundingClientRect().left, GRID_CELL, 'ceil');
        const plan = planChain({
          cols: Math.floor(document.documentElement.clientWidth / GRID_CELL),
          rows: Math.floor(vh / GRID_CELL),
          contentRight: Math.ceil(first.getBoundingClientRect().right / GRID_CELL),
          anchor: {
            row: top / GRID_CELL + SERVICES_INTRO_ANCHOR.row,
            left: left / GRID_CELL + SERVICES_INTRO_ANCHOR.left,
            right: left / GRID_CELL + SERVICES_INTRO_ANCHOR.right,
          },
          count: rows.children.length,
        });
        if (plan) {
          const windows = (Array.from(rows.children) as HTMLElement[])
            .slice(0, plan.count)
            .map((el): [number, number] => [docTop(el) - vh * ROW_START, docTop(el) - vh * ROW_END]);
          const contact = document.getElementById('contact');
          const contactTop = contact ? docTop(contact) + (parseFloat(getComputedStyle(contact).paddingTop) || 0) : null;
          next = { plan, windows, contactTop };
        }
      }
      const key = JSON.stringify(next);
      if (key !== last) {
        last = key;
        setChain(next);
      }
    };
    measure();
    reduce.addEventListener?.('change', measure);
    wide.addEventListener?.('change', measure);
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(document.body);
    return () => {
      reduce.removeEventListener?.('change', measure);
      wide.removeEventListener?.('change', measure);
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [introId, rowsId]);

  const paths = useMemo(() => chain?.plan.routes.map((r) => pathData(toPixels(r.points))) ?? [], [chain]);

  // Same scroll, smoothing, and cleanup pattern as Draft: drafting eases toward the scroll position on rAF
  // only while catching up; opacity follows scroll directly; a fading chain snaps to its scroll position.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!chain || !svg) return;
    const { plan, windows, contactTop } = chain;
    const state = { target: 0, shown: 0 };

    const draw = () => {
      plan.routes.forEach((route, i) => {
        const frame = routeFrame(route, state.shown, GRID_CELL);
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

    let smoothRaf = 0;
    let last = 0;
    const smooth = (stamp: number) => {
      const now = Number.isFinite(stamp) ? stamp : performance.now();
      state.shown = approach(state.shown, state.target, Math.max(0, now - last) / 1000);
      last = now;
      draw();
      smoothRaf = state.shown === state.target ? 0 : requestAnimationFrame(smooth);
    };

    let snapNext = true;
    const update = () => {
      const y = window.scrollY;
      state.target = chainTarget(y, windows);
      const opacity =
        contactTop === null ? 1 : chainOpacity(contactTop - y, plan.top * GRID_CELL, plan.bottom * GRID_CELL);
      svg.style.opacity = `${opacity}`;
      if (snapNext || opacity < 1) {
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
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        update();
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(smoothRaf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [chain]);

  if (!chain) return null;
  return createPortal(
    <svg ref={svgRef} data-service-chain="" aria-hidden="true" focusable="false" className={styles.layer}>
      {/* Half-pixel offset centers strokes on the fixed grid's 1px lines. */}
      <g transform="translate(0.5 0.5)">
        {paths.map((d, i) => (
          <path
            key={`p${i}`}
            ref={(el) => {
              pathRefs.current[i] = el;
            }}
            d={d}
            className={styles.stroke}
          />
        ))}
        {paths.map((_, i) => (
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
    </svg>,
    document.body,
  );
}
