import { render, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import Draft from '@/components/draft/Draft';
import { HERO_LOAD_STEP, heroDrawing, servicesDrawing } from '@/components/draft/drawings';

const mockCreate = jest.fn();
const mockTo = jest.fn();
const mockRegister = jest.fn();

jest.mock('gsap', () => ({
  gsap: {
    registerPlugin: (...args: unknown[]) => mockRegister(...args),
    to: (...args: unknown[]) => mockTo(...args),
  },
}));
jest.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: { create: (...args: unknown[]) => mockCreate(...args) },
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

beforeEach(() => {
  mockCreate.mockReset().mockReturnValue({ progress: 0, kill: jest.fn() });
  mockTo.mockReset().mockReturnValue({ kill: jest.fn() });
  mockRegister.mockReset();
  setMedia();
});

const offsets = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('path')).map((p) => p.style.strokeDashoffset);

describe('Draft', () => {
  it('server-renders the finished drawing as decorative SVG', () => {
    const html = renderToStaticMarkup(<Draft drawing={heroDrawing} loadStep={HERO_LOAD_STEP} />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('data-draft');
    expect(html.match(/<path /g)).toHaveLength(heroDrawing.routes.length);
    expect(html.match(/<rect /g)).toHaveLength(heroDrawing.routes.length);
    expect(html).not.toContain('stroke-dashoffset');
  });

  it('stays finished and skips GSAP under reduced motion', async () => {
    setMedia({ reduce: true });
    const { container } = render(<Draft drawing={heroDrawing} loadStep={HERO_LOAD_STEP} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(mockCreate).not.toHaveBeenCalled();
    expect(offsets(container).every((o) => o === '')).toBe(true);
  });

  it('stays finished and skips GSAP below the static breakpoint', async () => {
    setMedia({ narrow: true });
    render(<Draft drawing={servicesDrawing} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('in hero mode, rewinds, drafts the frame on load, and scrolls until the hero is half gone', async () => {
    const { container } = render(<Draft drawing={heroDrawing} loadStep={HERO_LOAD_STEP} />);
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ start: 'top top', end: 'center top' });
    expect(mockTo).toHaveBeenCalledWith(expect.any(Object), expect.objectContaining({ load: 1, duration: 1.4 }));
    expect(offsets(container).every((o) => o !== '' && Number(o) > 0)).toBe(true);
  });

  it('in section mode, scrolls from entry to center and finishes at full progress', async () => {
    const { container } = render(<Draft drawing={servicesDrawing} />);
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    const config = mockCreate.mock.calls[0][0];
    expect(config).toMatchObject({ start: 'top bottom', end: 'center center' });
    expect(mockTo).not.toHaveBeenCalled();

    config.onUpdate({ progress: 1 });
    expect(offsets(container).every((o) => Number(o) === 0)).toBe(true);
  });
});
