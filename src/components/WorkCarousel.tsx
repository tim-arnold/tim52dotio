'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ProjectCard from '@/components/ProjectCard';
import ProjectModal from '@/components/ProjectModal';
import type { Project } from '@/lib/sanity.queries';
import styles from '@/styles/components/WorkCarousel.module.scss';

const REDUCE = '(prefers-reduced-motion: reduce)';
const scrollBehavior = (): ScrollBehavior => (window.matchMedia?.(REDUCE).matches ? 'auto' : 'smooth');

/**
 * The home page's Selected work carousel (WAI-ARIA APG carousel, no autoplay). The track is a native
 * horizontal scroller with scroll snap, so swipe, trackpad, and Tab all work; Previous and Next move it by
 * one slide. Server-rendered, so without JS it is still a scrollable list of cards with working links.
 */
export default function WorkCarousel({ projects }: { projects: Project[] }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [active, setActive] = useState<Project | null>(null);

  const update = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setAtStart(track.scrollLeft <= 1);
    setAtEnd(track.scrollLeft + track.clientWidth >= track.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    update();
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      track.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update]);

  const move = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track || (direction < 0 ? atStart : atEnd)) return;
    const slides = track.children as HTMLCollectionOf<HTMLElement>;
    // One slide's width plus the gap.
    const step = slides.length > 1 ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth;
    track.scrollBy({ left: direction * step, behavior: scrollBehavior() });
  };

  const open = useCallback((project: Project, trigger: HTMLButtonElement) => {
    triggerRef.current = trigger;
    setActive(project);
  }, []);

  const close = useCallback(() => {
    setActive(null);
    triggerRef.current?.focus();
  }, []);

  const count = projects.length;

  return (
    <div className={styles.carousel} role="region" aria-roledescription="carousel" aria-label="Projects">
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.control}
          aria-label="Previous project"
          aria-controls="work-track"
          aria-disabled={atStart}
          onClick={() => move(-1)}
        >
          <span aria-hidden="true">←</span>
        </button>
        <button
          type="button"
          className={styles.control}
          aria-label="Next project"
          aria-controls="work-track"
          aria-disabled={atEnd}
          onClick={() => move(1)}
        >
          <span aria-hidden="true">→</span>
        </button>
      </div>
      <ul id="work-track" ref={trackRef} className={styles.track} data-track="">
        {projects.map((project, i) => (
          <li key={project._id} className={styles.slide}>
            <div
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              className={styles.slideInner}
              onFocus={(e) =>
                e.currentTarget.scrollIntoView({
                  block: 'nearest',
                  inline: 'nearest',
                  behavior: scrollBehavior(),
                })
              }
            >
              <ProjectCard project={project} onOpen={open} />
            </div>
          </li>
        ))}
      </ul>
      {active && <ProjectModal project={active} onClose={close} />}
    </div>
  );
}
