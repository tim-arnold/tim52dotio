import { render } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import ServiceChain from '@/components/draft/ServiceChain';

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

// A 1440x900-like page: the header placeholder at x 949, seven rows ending at x 1280.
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
      <ServiceChain introId="services-intro" rowsId="service-rows" />
    </>,
  );
  return utils;
}

const layer = () => document.querySelector('svg[data-service-chain]');

describe('ServiceChain', () => {
  beforeEach(() => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1425 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const left = this.hasAttribute('data-draft-root') ? 949 : 160;
      return { left, right: this.tagName === 'ARTICLE' ? 1280 : left + 100, top: 0, bottom: 0 } as DOMRect;
    });
  });
  afterEach(() => jest.restoreAllMocks());

  it('renders nothing on the server', () => {
    expect(renderToStaticMarkup(<ServiceChain introId="services-intro" rowsId="service-rows" />)).toBe('');
  });

  it('renders a fixed, decorative chain with a connector and a box per row on wide screens', () => {
    setMedia();
    mount();
    const svg = layer();
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg!.parentElement).toBe(document.body);
    expect(svg!.querySelectorAll('path')).toHaveLength(14);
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

  it('renders nothing when the right margin is too narrow', () => {
    setMedia();
    jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { left: 949, right: this.tagName === 'ARTICLE' ? 1360 : 1049, top: 0, bottom: 0 } as DOMRect;
    });
    mount();
    expect(layer()).toBeNull();
  });
});
