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
});
