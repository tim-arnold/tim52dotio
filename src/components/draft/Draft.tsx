'use client';

import { useEffect, useRef } from 'react';
import { type Drawing, GRID_CELL, pathData, routeFrame, timeline, toPixels } from './geometry';
import styles from '@/styles/components/Draft.module.scss';

interface DraftProps {
  drawing: Drawing;
  side?: 'left' | 'right';
  loadStep?: number;
  showGrid?: boolean;
  staticBelow?: number;
  className?: string;
}

const MARKER = 8;
const LOAD_SECONDS = 1.4;

const markerTransform = ([x, y]: readonly [number, number]) => `translate(${x} ${y}) rotate(45)`;

export default function Draft({
  drawing,
  side = 'right',
  loadStep = 0,
  showGrid = true,
  staticBelow = 768,
  className,
}: DraftProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pathRefs = useRef<(SVGPathElement | null)[]>([]);
  const markerRefs = useRef<(SVGRectElement | null)[]>([]);

  const width = drawing.cols * GRID_CELL;
  const height = drawing.rows * GRID_CELL;
  const routes = drawing.routes.map((route) => {
    const px = toPixels(route.points);
    return { d: pathData(px), end: px[px.length - 1] };
  });

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const narrow = window.matchMedia(`(max-width: ${staticBelow - 1}px)`).matches;
    if (reduce || narrow) return;

    const isHero = loadStep > 0;
    const state = { load: isHero ? 0 : 1, scroll: 0 };

    const apply = () => {
      const t = timeline(state.load, state.scroll, loadStep);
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

    apply();

    let cancelled = false;
    let teardown = () => {};

    (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);

      const trigger = ScrollTrigger.create({
        trigger: root.closest('section') ?? root,
        start: isHero ? 'top top' : 'top bottom',
        end: isHero ? 'center top' : 'center center',
        onUpdate: (self: { progress: number }) => {
          state.scroll = self.progress;
          apply();
        },
      });
      state.scroll = trigger.progress;
      apply();

      const tween = isHero
        ? gsap.to(state, { load: 1, duration: LOAD_SECONDS, ease: 'power3.out', onUpdate: apply })
        : null;

      teardown = () => {
        trigger.kill();
        tween?.kill();
      };
    })().catch(() => {
      // If GSAP fails to load, show the finished drawing rather than a partial one.
      state.load = 1;
      state.scroll = 1;
      apply();
    });

    return () => {
      cancelled = true;
      teardown();
    };
  }, [drawing, loadStep, staticBelow]);

  return (
    <div
      ref={rootRef}
      className={[styles.draft, styles[side], showGrid ? styles.grid : '', className ?? ''].join(' ').trim()}
      style={{ width, height }}
    >
      <svg
        data-draft=""
        aria-hidden="true"
        focusable="false"
        className={styles.svg}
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
    </div>
  );
}
