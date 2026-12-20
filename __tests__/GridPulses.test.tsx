import { act, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import GridPulses from '@/components/draft/GridPulses';

function setMedia({ reduce = false, wide = true } = {}) {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: (query.includes('reduce') && reduce) || (query.includes('min-width') && wide),
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
}

function mount() {
  return render(
    <section id="projects">
      <GridPulses targetId="projects" />
    </section>,
  );
}

const layer = () => document.querySelector('svg[data-grid-pulses]');

describe('GridPulses', () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 2000 });
  });
  afterEach(() => {
    delete (HTMLElement.prototype as unknown as { offsetHeight?: number }).offsetHeight;
  });

  it('renders nothing on the server', () => {
    expect(renderToStaticMarkup(<GridPulses targetId="projects" />)).toBe('');
  });

  it('renders a hidden, decorative fixed layer on wide screens with motion allowed', () => {
    setMedia();
    mount();
    const svg = layer();
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg!.parentElement).toBe(document.body);
    expect(svg!.querySelectorAll('path').length).toBeGreaterThan(0);
  });

  it('renders nothing under reduced motion', () => {
    setMedia({ reduce: true });
    mount();
    expect(layer()).toBeNull();
  });

  it('renders nothing below 1000px', () => {
    setMedia({ wide: false });
    mount();
    expect(layer()).toBeNull();
    expect(window.matchMedia).toHaveBeenCalledWith('(min-width: 1000px)');
  });

  it('shows a pulse only while scrolling through its window, and rewinds on the way back', () => {
    jest.useFakeTimers();
    try {
      setMedia();
      mount();
      const visible = () =>
        (Array.from(layer()!.querySelectorAll('g > g')) as SVGGElement[]).filter((g) => Number(g.style.opacity) > 0)
          .length;
      const scrollTo = (y: number) => {
        Object.defineProperty(window, 'scrollY', { configurable: true, value: y });
        act(() => {
          window.dispatchEvent(new Event('scroll'));
          jest.advanceTimersByTime(20);
        });
        return visible();
      };
      expect(visible()).toBe(0);
      // The grid is at 0 and 2000 tall in jsdom's 768px viewport, so pulses run over scroll 0..1616.
      const counts = [];
      for (let y = 0; y <= 1700; y += 10) counts.push(scrollTo(y));
      expect(Math.max(...counts)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...counts)).toBeLessThanOrEqual(2);
      expect(scrollTo(5000)).toBe(0);
      // Scrolling back brings the same pulse state back.
      const index = counts.findIndex((c) => c > 0);
      expect(scrollTo(index * 10)).toBe(counts[index]);
    } finally {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
      jest.useRealTimers();
    }
  });
});
