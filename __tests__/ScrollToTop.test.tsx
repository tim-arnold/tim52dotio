import { render } from '@testing-library/react';
import ScrollToTop from '@/components/ScrollToTop';

let pathname = '/';
jest.mock('next/navigation', () => ({ usePathname: () => pathname }));

describe('ScrollToTop', () => {
  beforeEach(() => {
    pathname = '/';
    window.location.hash = '';
    window.scrollTo = jest.fn();
  });

  it('does not scroll on first mount', () => {
    render(<ScrollToTop />);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('jumps to the top instantly when the pathname changes', () => {
    const { rerender } = render(<ScrollToTop />);
    pathname = '/portfolio';
    rerender(<ScrollToTop />);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('does not force the top when the new URL has a hash', () => {
    const { rerender } = render(<ScrollToTop />);
    window.location.hash = '#consulting';
    pathname = '/services';
    rerender(<ScrollToTop />);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('does not force the top after a popstate (back/forward) navigation', () => {
    const { rerender } = render(<ScrollToTop />);
    window.dispatchEvent(new PopStateEvent('popstate'));
    pathname = '/portfolio';
    rerender(<ScrollToTop />);
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('resumes forcing the top on the next ordinary navigation after a popstate', () => {
    const { rerender } = render(<ScrollToTop />);
    window.dispatchEvent(new PopStateEvent('popstate'));
    pathname = '/portfolio';
    rerender(<ScrollToTop />);
    pathname = '/services';
    rerender(<ScrollToTop />);
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('issues a second, corrective jump two animation frames later, to win against the ' +
    'delayed browser focus-scroll that nudges the page out from under the fixed header', async () => {
    const { rerender } = render(<ScrollToTop />);
    pathname = '/portfolio';
    rerender(<ScrollToTop />);
    expect((window.scrollTo as jest.Mock).mock.calls.length).toBe(1);
    await new Promise((r) => setTimeout(r, 50));
    expect((window.scrollTo as jest.Mock).mock.calls.length).toBe(2);
    expect(window.scrollTo).toHaveBeenNthCalledWith(2, { top: 0, left: 0, behavior: 'instant' });
  });

  it('does not leave a stale popstate flag after a popstate with no pathname change, so the ' +
    'next real navigation still forces the top (e.g. Back from a same-page #contact link, then a nav click)', () => {
    const { rerender } = render(<ScrollToTop />);

    // A same-page hash link (e.g. "#contact") doesn't change the pathname, so pushes /#contact without
    // this component re-rendering. Pressing Back then fires popstate while the pathname (from Next's
    // router) is still '/' — the pathname-watching effect below never reruns, so a stale flag set here
    // must not survive to the next, unrelated navigation.
    window.history.pushState({}, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));

    // An ordinary nav click now changes the pathname for real.
    window.history.pushState({}, '', '/portfolio');
    pathname = '/portfolio';
    rerender(<ScrollToTop />);

    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('skips the corrective jump if the person scrolls on their own first', async () => {
    const { rerender } = render(<ScrollToTop />);
    pathname = '/portfolio';
    rerender(<ScrollToTop />);
    expect((window.scrollTo as jest.Mock).mock.calls.length).toBe(1);
    window.dispatchEvent(new Event('wheel'));
    await new Promise((r) => setTimeout(r, 50));
    expect((window.scrollTo as jest.Mock).mock.calls.length).toBe(1);
  });
});
