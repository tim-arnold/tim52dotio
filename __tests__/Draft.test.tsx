import { act, render, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import Draft from '@/components/draft/Draft';
import { HERO_LOAD_STEP, heroDrawing, servicesDrawing } from '@/components/draft/drawings';

const mockTo = jest.fn();
const mockRegister = jest.fn();

jest.mock('gsap', () => ({
  gsap: {
    registerPlugin: (...args: unknown[]) => mockRegister(...args),
    to: (...args: unknown[]) => mockTo(...args),
  },
}));

function setMedia({ reduce = false, narrow = false } = {}) {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: (query.includes('reduce') && reduce) || (query.includes('max-width') && narrow),
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
}

const setScrollY = (value: number) => Object.defineProperty(window, 'scrollY', { configurable: true, value });

afterEach(() => setScrollY(0));

beforeEach(() => {
  mockTo.mockReset().mockReturnValue({ kill: jest.fn() });
  mockRegister.mockReset();
  setMedia();
});

const svgOf = () => document.querySelector<SVGSVGElement>('svg[data-draft]')!;
const offsets = () => Array.from(svgOf().querySelectorAll('path')).map((p) => p.style.strokeDashoffset);
const flush = () => act(() => new Promise((r) => setTimeout(r, 30)));

describe('Draft', () => {
  it('server-renders the finished drawing inline as decorative SVG, without its own grid', () => {
    const html = renderToStaticMarkup(<Draft drawing={heroDrawing} loadStep={HERO_LOAD_STEP} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('data-draft');
    expect(html).toContain('data-draft-root');
    expect(html.match(/<path /g)).toHaveLength(heroDrawing.routes.length);
    expect(html.match(/<rect /g)).toHaveLength(heroDrawing.routes.length);
    expect(html).not.toContain('stroke-dashoffset');
    expect(html).not.toMatch(/class="[^"]*grid/);
  });

  it('stays finished and inline under reduced motion', async () => {
    setMedia({ reduce: true });
    const { container } = render(<Draft drawing={heroDrawing} loadStep={HERO_LOAD_STEP} />);
    await flush();
    expect(container.querySelector('svg[data-draft]')).not.toBeNull();
    expect(mockTo).not.toHaveBeenCalled();
    expect(offsets().every((o) => o === '')).toBe(true);
  });

  it('stays finished and inline below the static breakpoint, which defaults to 1024', async () => {
    setMedia({ narrow: true });
    const { container } = render(<Draft drawing={servicesDrawing} />);
    await flush();
    expect(container.querySelector('svg[data-draft]')).not.toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-static-below', '1024');
    expect(window.matchMedia).toHaveBeenCalledWith('(max-width: 1023px)');
  });

  it('stays finished and inline on wide screens when stage is false, and still reveals', async () => {
    document.documentElement.classList.add('draft-pending');
    const { container } = render(
      <section>
        <Draft drawing={servicesDrawing} stage={false} />
      </section>,
    );
    await flush();
    expect(container.querySelector('[data-draft-root] svg[data-draft]')).not.toBeNull();
    expect(offsets().every((o) => o === '')).toBe(true);
    expect(document.documentElement.classList.contains('draft-pending')).toBe(false);
  });

  it('moves the drawing onto the fixed stage, snapped to the grid, keeping an empty placeholder', async () => {
    const { container } = render(
      <section>
        <Draft drawing={servicesDrawing} />
      </section>,
    );
    await flush();
    const placeholder = container.querySelector('[data-draft-root]') as HTMLElement;
    expect(placeholder.querySelector('svg')).toBeNull();
    expect(placeholder.style.width).toBe(`${servicesDrawing.cols * 28}px`);
    const svg = svgOf();
    expect(svg.parentElement).toBe(document.body);
    // Grid lines are 1px wide starting on each 28px multiple; strokes sit on their centers.
    expect((parseFloat(svg.style.left) - 0.5) % 28).toBe(0);
    expect((parseFloat(svg.style.top) - 0.5) % 28).toBe(0);
  });

  it('in hero mode, rewinds and drafts the load segment over 1.4s', async () => {
    const { container } = render(
      <section>
        <Draft drawing={heroDrawing} loadStep={HERO_LOAD_STEP} />
      </section>,
    );
    // The hero sits just below the header at load.
    const section = container.querySelector('section')!;
    Object.defineProperty(section, 'offsetTop', { configurable: true, value: 72 });
    Object.defineProperty(section, 'offsetHeight', { configurable: true, value: 820 });
    window.dispatchEvent(new Event('resize'));
    await waitFor(() => expect(mockTo).toHaveBeenCalledTimes(1));
    expect(mockTo).toHaveBeenCalledWith(expect.any(Object), expect.objectContaining({ load: 1, duration: 1.4 }));
    expect(offsets().every((o) => o !== '' && Number(o) > 0)).toBe(true);
    expect(svgOf().style.opacity).toBe('1');
  });

  it('in section mode, is hidden before its section arrives, then eases to finished once it has', async () => {
    jest.useFakeTimers();
    try {
      const { container } = render(
        <section>
          <Draft drawing={servicesDrawing} />
        </section>,
      );
      const section = container.querySelector('section')!;
      Object.defineProperty(section, 'offsetTop', { configurable: true, value: 5000 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
        jest.advanceTimersByTime(50);
      });
      expect(mockTo).not.toHaveBeenCalled();
      expect(svgOf().style.opacity).toBe('0');

      // Scroll the section up to the top of the viewport.
      setScrollY(5000);
      act(() => {
        window.dispatchEvent(new Event('scroll'));
        jest.advanceTimersByTime(100);
      });
      // Opacity follows scroll directly; drafting eases rather than snapping to the target.
      expect(svgOf().style.opacity).toBe('1');
      expect(offsets().some((o) => Number(o) > 0)).toBe(true);

      act(() => {
        jest.advanceTimersByTime(4000);
      });
      expect(offsets().every((o) => Number(o) === 0)).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('snaps drafting to finished once its fade-out has begun', async () => {
    jest.useFakeTimers();
    try {
      const { container } = render(
        <>
          <section id="a">
            <Draft drawing={servicesDrawing} />
          </section>
          <section id="b">
            <Draft drawing={servicesDrawing} />
          </section>
        </>,
      );
      const [a, b] = Array.from(container.querySelectorAll('section'));
      Object.defineProperty(a, 'offsetTop', { configurable: true, value: 5000 });
      Object.defineProperty(b, 'offsetTop', { configurable: true, value: 10000 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
        jest.advanceTimersByTime(50);
      });
      expect(offsets().every((o) => Number(o) > 0)).toBe(true);

      // A fast scroll puts section a at the top with section b already crossing a's stage, so a is fading.
      Object.defineProperty(b, 'offsetTop', { configurable: true, value: 5200 });
      act(() => {
        window.dispatchEvent(new Event('resize'));
        jest.advanceTimersByTime(50);
      });
      setScrollY(5000);
      act(() => {
        window.dispatchEvent(new Event('scroll'));
        jest.advanceTimersByTime(20);
      });
      expect(Number(svgOf().style.opacity)).toBeLessThan(1);
      expect(offsets().every((o) => Number(o) === 0)).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it.each([
    ['stages', {}],
    ['stays static below its breakpoint', { narrow: true }],
  ])('removes draft-pending from <html> once it settles (%s)', (_label, media) => {
    setMedia(media);
    document.documentElement.classList.add('draft-pending');
    render(
      <section>
        <Draft drawing={servicesDrawing} />
      </section>,
    );
    expect(document.documentElement.classList.contains('draft-pending')).toBe(false);
  });

  it('falls back to the finished inline drawing if GSAP fails', async () => {
    mockTo.mockImplementation(() => {
      throw new Error('GSAP failed');
    });
    const { container } = render(
      <section>
        <Draft drawing={heroDrawing} loadStep={HERO_LOAD_STEP} />
      </section>,
    );
    await waitFor(() => expect(container.querySelector('svg[data-draft]')).not.toBeNull());
    expect(offsets().every((o) => o === '')).toBe(true);
    expect(document.documentElement.classList.contains('draft-pending')).toBe(false);
  });
});
