import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import ServicesDiagram from '@/components/draft/ServicesDiagram';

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
});
