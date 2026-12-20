import { act, render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import ServicesDiagram from '@/components/draft/ServicesDiagram';

// The load tween finishes immediately, so a test can check what happens after it.
const mockTo = jest.fn((target: { value: number }, vars: { value: number; onUpdate?: () => void }) => {
  target.value = vars.value;
  vars.onUpdate?.();
  return { kill: jest.fn() };
});
jest.mock('gsap', () => ({ gsap: { to: (...args: unknown[]) => mockTo(...(args as Parameters<typeof mockTo>)) } }));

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

// A 1440x900-like page: the header placeholder at x 949, seven rows whose text ends at x 1256.
function mount() {
  const utils = render(
    <>
      <header id="services-intro">
        <div data-draft-root="" />
      </header>
      <section id="service-rows">
        {Array.from({ length: 7 }, (_, i) => (
          <article key={i} />
        ))}
      </section>
      <ServicesDiagram introId="services-intro" rowsId="service-rows" />
    </>,
  );
  return utils;
}

const layer = () => document.querySelector('svg[data-services-diagram]');

describe('ServicesDiagram', () => {
  beforeEach(() => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1440 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const left = this.hasAttribute('data-draft-root') ? 949 : 160;
      return { left, right: this.tagName === 'ARTICLE' ? 1256 : left + 100, top: 0, bottom: 0 } as DOMRect;
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it('renders nothing on the server', () => {
    expect(renderToStaticMarkup(<ServicesDiagram introId="services-intro" rowsId="service-rows" />)).toBe('');
  });

  it('stages the header boxes and a chain (a connector and a box per row) in one fixed, decorative layer', () => {
    setMedia();
    mount();
    const svg = layer();
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg!.parentElement).toBe(document.body);
    expect(svg!.querySelectorAll('g[data-part="header"] path')).toHaveLength(3);
    expect(svg!.querySelectorAll('g[data-part="chain"] path')).toHaveLength(14);
    // While staged, the inline header drawing is hidden.
    expect(document.getElementById('services-intro')).toHaveAttribute('data-diagram', 'on');
  });

  it('renders nothing under reduced motion, leaving the inline header drawing visible', () => {
    setMedia({ reduce: true });
    mount();
    expect(layer()).toBeNull();
    expect(document.getElementById('services-intro')).not.toHaveAttribute('data-diagram');
  });

  it('renders nothing below 1000px', () => {
    setMedia({ wide: false });
    mount();
    expect(layer()).toBeNull();
    expect(window.matchMedia).toHaveBeenCalledWith('(min-width: 1000px)');
  });

  it('stages only the header boxes when the right margin is too narrow for a chain', () => {
    setMedia();
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { left: 949, right: this.tagName === 'ARTICLE' ? 1360 : 1049, top: 0, bottom: 0 } as DOMRect;
    });
    mount();
    expect(layer()!.querySelectorAll('g[data-part="header"] path')).toHaveLength(3);
    expect(layer()!.querySelectorAll('g[data-part="chain"] path')).toHaveLength(0);
  });

  it('plays the header load once: a later re-measure does not reset it', async () => {
    setMedia();
    mockTo.mockClear();
    // The rows start well below the header, so nothing has retracted at the top of the page.
    const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
      configurable: true,
      get(this: HTMLElement) {
        return this.id === 'service-rows' ? 2000 : 0;
      },
    });
    mount();
    await act(() => new Promise((r) => setTimeout(r, 0)));
    const box1 = () => layer()!.querySelector<SVGPathElement>('g[data-part="header"] path')!;
    // Load step done: box 1 (window 0 to 0.4 of a 0.75 load step) is fully drafted.
    expect(Number(box1().style.strokeDashoffset)).toBe(0);
    // A resize that changes the measured layout re-runs the drawing effect.
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });
    await act(async () => {
      window.dispatchEvent(new Event('resize'));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockTo).toHaveBeenCalledTimes(1);
    expect(Number(box1().style.strokeDashoffset)).toBe(0);
    Object.defineProperty(HTMLElement.prototype, 'offsetTop', original);
  });
});
