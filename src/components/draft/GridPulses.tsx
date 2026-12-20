'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GRID_CELL, pathData, toPixels } from './geometry';
import { docTop } from './dom';
import { generatePulses, PULSE_SEED, type PulseLayout, pulseFrame } from './pulses';
import styles from '@/styles/components/Draft.module.scss';

const MARKER = 6;
const REDUCE = '(prefers-reduced-motion: reduce)';
// Pulses only run where drawings are staged; there is no static version.
const WIDE = '(min-width: 1000px)';

const sameLayout = (a: PulseLayout | null, b: PulseLayout | null) =>
  a === b ||
  (!!a &&
    !!b &&
    a.cols === b.cols &&
    a.rows === b.rows &&
    a.rangeStart === b.rangeStart &&
    a.rangeEnd === b.rangeEnd &&
    a.content?.[0] === b.content?.[0] &&
    a.content?.[1] === b.content?.[1]);

interface GridPulsesProps {
  /** The element whose scroll range the pulses run over: the card grid on /portfolio, the rows on /services. */
  targetId: string;
  seed?: number;
  /** Whether pulses may run in behind the content. Pass false where the content has no background. */
  crossings?: boolean;
}

/**
 * Scroll-linked lines on the fixed grid in the side margins while the element with `targetId` scrolls
 * past. Renders nothing on the server, under reduced motion, and below 1000px.
 */
export default function GridPulses({ targetId, seed = PULSE_SEED, crossings = true }: GridPulsesProps) {
  const [layout, setLayout] = useState<PulseLayout | null>(null);
  const groupRefs = useRef<(SVGGElement | null)[]>([]);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const markerRefs = useRef<(SVGRectElement | null)[]>([]);

  useLayoutEffect(() => {
    const reduce = window.matchMedia(REDUCE);
    const wide = window.matchMedia(WIDE);
    const measure = () => {
      const target = document.getElementById(targetId);
      let next: PulseLayout | null = null;
      if (target && !reduce.matches && wide.matches) {
        const vh = window.innerHeight;
        const top = docTop(target);
        // The content's own columns (its first child: the card grid, or the first service row); pulses run
        // up and down in the margins beside them.
        const cards = (target.firstElementChild as HTMLElement | null) ?? target;
        const { left, right } = cards.getBoundingClientRect();
        // While the content fills the screen: from its top reaching the viewport top (after the header
        // drawing has faded) until its bottom reaches mid-viewport.
        next = {
          cols: Math.floor(document.documentElement.clientWidth / GRID_CELL),
          rows: Math.floor(vh / GRID_CELL),
          rangeStart: Math.round(top),
          rangeEnd: Math.round(top + target.offsetHeight - vh / 2),
          content: [Math.floor(left / GRID_CELL), Math.ceil(right / GRID_CELL)],
        };
      }
      setLayout((prev) => (sameLayout(prev, next) ? prev : next));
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
  }, [targetId]);

  const pulses = useMemo(
    () => (layout ? generatePulses(seed, layout, { crossings }) : []),
    [layout, seed, crossings],
  );

  useLayoutEffect(() => {
    if (pulses.length === 0) return;
    const update = () => {
      const y = window.scrollY;
      pulses.forEach((pulse, i) => {
        const { opacity, route } = pulseFrame(pulse, y);
        const group = groupRefs.current[i];
        const path = pathRefs.current[i];
        const marker = markerRefs.current[i];
        if (group) group.style.opacity = `${opacity}`;
        if (opacity === 0) return;
        if (path) {
          path.style.strokeDasharray = `${route.length}`;
          path.style.strokeDashoffset = `${route.dashOffset}`;
        }
        if (marker) marker.setAttribute('transform', `translate(${route.marker[0]} ${route.marker[1]}) rotate(45)`);
      });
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
      window.removeEventListener('scroll', onScroll);
    };
  }, [pulses]);

  if (!layout || pulses.length === 0) return null;
  return createPortal(
    <svg data-grid-pulses="" aria-hidden="true" focusable="false" className={styles.pulses}>
      {/* Half-pixel offset centers 1px strokes on the fixed grid's 1px lines. */}
      <g transform="translate(0.5 0.5)">
        {pulses.map((pulse, i) => (
          <g
            key={i}
            ref={(el) => {
              groupRefs.current[i] = el;
            }}
            style={{ opacity: 0 }}
          >
            <path
              ref={(el) => {
                pathRefs.current[i] = el;
              }}
              d={pathData(toPixels(pulse.points))}
              className={styles.pulseStroke}
            />
            <rect
              ref={(el) => {
                markerRefs.current[i] = el;
              }}
              className={styles.pulseMarker}
              x={-MARKER / 2}
              y={-MARKER / 2}
              width={MARKER}
              height={MARKER}
            />
          </g>
        ))}
      </g>
    </svg>,
    document.body,
  );
}
