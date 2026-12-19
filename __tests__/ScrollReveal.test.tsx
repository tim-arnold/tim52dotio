import { render } from '@testing-library/react';
import ScrollReveal from '@/components/ScrollReveal';

jest.mock('next/navigation', () => ({ usePathname: () => '/' }));

function setReducedMotion(reduce: boolean) {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
}

function mountPage() {
  document.body.innerHTML = '<main><section id="s"></section></main><section id="contact"></section>';
  // Simulate elements starting below the fold, as they would for most content.
  for (const el of document.querySelectorAll<HTMLElement>('section')) {
    el.getBoundingClientRect = () => ({ top: window.innerHeight + 100 } as DOMRect);
  }
}

describe('ScrollReveal', () => {
  it('hides sections and the contact section until they scroll into view', () => {
    setReducedMotion(false);
    mountPage();
    render(<ScrollReveal />);
    expect(document.getElementById('s')!.style.opacity).toBe('0');
    expect(document.getElementById('contact')!.style.opacity).toBe('0');
  });

  it('leaves everything visible under reduced motion', () => {
    setReducedMotion(true);
    mountPage();
    render(<ScrollReveal />);
    expect(document.getElementById('s')!.style.opacity).toBe('');
    expect(document.getElementById('contact')!.style.opacity).toBe('');
  });

  it('never hides an element already in the viewport at mount', () => {
    setReducedMotion(false);
    mountPage();
    const aboveFold = document.getElementById('s')!;
    aboveFold.getBoundingClientRect = () => ({ top: 0 } as DOMRect);
    const belowFold = document.getElementById('contact')!;
    belowFold.getBoundingClientRect = () => ({ top: window.innerHeight + 100 } as DOMRect);

    render(<ScrollReveal />);

    expect(aboveFold.style.opacity).toBe('');
    expect(belowFold.style.opacity).toBe('0');
  });
});
