import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import WorkCarousel from '@/components/WorkCarousel';
import { modalScreenshotUrl } from '@/components/ProjectModal';
import type { Project } from '@/lib/sanity.queries';

const make = (n: number): Project => ({
  _id: `p${n}`,
  title: `Project ${n}`,
  slug: { current: `project-${n}` },
  url: `https://example.org/${n}`,
  screenshot: { asset: { _ref: `image-abc${n}-1200x760-png`, _type: 'reference' }, alt: `Project ${n} home page` },
  screenshotPosition: 'center top',
  description: `The full description of project ${n}, which runs long enough that the card clamps it to two lines.`,
  role: ['Full Stack', 'Lead'],
  tech: ['HTML', 'CSS', 'JavaScript', 'GSAP', 'Pantheon'],
  company: 'Outright',
  order: n,
});

const projects = [1, 2, 3, 4].map(make);

// Track metrics: 4 slides 300px apart (280 wide + 20 gap) in a 600px viewport.
const SLIDE_STEP = 300;
const TRACK_WIDTH = 600;
const SCROLL_WIDTH = SLIDE_STEP * 4 - 20;

let reduce = false;
let scrollBy: jest.Mock;

class FakeResizeObserver {
  constructor(private callback: ResizeObserverCallback) {
    resizeObservers.add(this);
  }
  observe() {}
  unobserve() {}
  disconnect() {
    resizeObservers.delete(this);
  }
  trigger() {
    this.callback([], this as unknown as ResizeObserver);
  }
}
const resizeObservers = new Set<FakeResizeObserver>();

beforeAll(() => {
  // jsdom has no <dialog> behavior; mirror the browser's open/close and close event.
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    // Like browsers, the close event is queued, not fired synchronously.
    setTimeout(() => this.dispatchEvent(new Event('close')), 0);
  };
});

beforeEach(() => {
  reduce = false;
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: query.includes('reduce') && reduce,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
  resizeObservers.clear();
  window.ResizeObserver = FakeResizeObserver as unknown as typeof ResizeObserver;
  scrollBy = jest.fn();
  Element.prototype.scrollBy = scrollBy;
  Element.prototype.scrollIntoView = jest.fn();
  jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.dataset.track !== undefined ? TRACK_WIDTH : 0;
  });
  jest.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.dataset.track !== undefined ? SCROLL_WIDTH : 0;
  });
  jest.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (this: HTMLElement) {
    const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
    return this.tagName === 'LI' ? index * SLIDE_STEP : 0;
  });
  document.documentElement.className = '';
});

afterEach(() => {
  jest.restoreAllMocks();
});

const track = () => document.querySelector<HTMLElement>('[data-track]')!;
const scrollTrackTo = (left: number) => {
  track().scrollLeft = left;
  fireEvent.scroll(track());
};

describe('WorkCarousel', () => {
  it('is a labeled carousel of every project, each slide labeled N of M', () => {
    render(<WorkCarousel projects={projects} />);
    const carousel = screen.getByRole('region', { name: 'Projects' });
    expect(carousel).toHaveAttribute('aria-roledescription', 'carousel');
    const slides = within(carousel).getAllByRole('group');
    expect(slides).toHaveLength(4);
    slides.forEach((slide, i) => {
      expect(slide).toHaveAttribute('aria-roledescription', 'slide');
      expect(slide).toHaveAccessibleName(`${i + 1} of 4`);
      expect(within(slide).getByRole('button', { name: `Project ${i + 1}` })).toBeInTheDocument();
    });
  });

  it('server-renders the cards without the Previous and Next controls, which need JS', () => {
    const html = renderToStaticMarkup(<WorkCarousel projects={projects} />);
    expect(html).toContain('Project 1');
    expect(html).not.toContain('Next project');
    expect(html).not.toContain('Previous project');
  });

  it('re-checks the ends when the track resizes', () => {
    render(<WorkCarousel projects={projects} />);
    const next = screen.getByRole('button', { name: 'Next project' });
    expect(next).toHaveAttribute('aria-disabled', 'false');
    // The track grows wide enough to show every slide.
    jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return this.dataset.track !== undefined ? SCROLL_WIDTH : 0;
    });
    act(() => resizeObservers.forEach((ro) => ro.trigger()));
    expect(next).toHaveAttribute('aria-disabled', 'true');
  });

  it('disables Previous at the start and Next at the end', () => {
    render(<WorkCarousel projects={projects} />);
    const previous = screen.getByRole('button', { name: 'Previous project' });
    const next = screen.getByRole('button', { name: 'Next project' });
    expect(previous).toHaveAttribute('aria-disabled', 'true');
    expect(next).toHaveAttribute('aria-disabled', 'false');

    act(() => scrollTrackTo(SLIDE_STEP));
    expect(previous).toHaveAttribute('aria-disabled', 'false');
    expect(next).toHaveAttribute('aria-disabled', 'false');

    act(() => scrollTrackTo(SCROLL_WIDTH - TRACK_WIDTH));
    expect(previous).toHaveAttribute('aria-disabled', 'false');
    expect(next).toHaveAttribute('aria-disabled', 'true');
  });

  it('moves by one slide, smoothly unless reduced motion is on, and does nothing when disabled', () => {
    render(<WorkCarousel projects={projects} />);
    const previous = screen.getByRole('button', { name: 'Previous project' });
    const next = screen.getByRole('button', { name: 'Next project' });

    fireEvent.click(previous);
    expect(scrollBy).not.toHaveBeenCalled();

    fireEvent.click(next);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: SLIDE_STEP, behavior: 'smooth' });

    reduce = true;
    act(() => scrollTrackTo(SLIDE_STEP));
    fireEvent.click(previous);
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -SLIDE_STEP, behavior: 'auto' });
  });

  it('scrolls a slide into view when a card inside it gets focus', () => {
    render(<WorkCarousel projects={projects} />);
    const slide = screen.getAllByRole('group')[3];
    const button = within(slide).getByRole('button', { name: 'Project 4' });
    const scrollIntoView = jest.fn();
    slide.scrollIntoView = scrollIntoView;
    fireEvent.focus(button);
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  });
});

describe('ProjectModal, opened from a card', () => {
  const open = (n = 2) => {
    render(<WorkCarousel projects={projects} />);
    const card = screen.getByRole('button', { name: `Project ${n}` });
    card.focus();
    fireEvent.click(card);
    return { card, dialog: screen.getByRole('dialog', { name: `Project ${n}` }) };
  };

  it('stays open under StrictMode, whose effect double-run must not close it', async () => {
    render(
      <StrictMode>
        <WorkCarousel projects={projects} />
      </StrictMode>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Project 2' }));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    const dialog = screen.getByRole('dialog', { name: 'Project 2' });
    expect(dialog).toHaveAttribute('open');
    expect(document.documentElement).toHaveClass('modal-open');
  });

  it('stays open when the carousel re-renders while the dialog is open', async () => {
    render(<WorkCarousel projects={projects} />);
    fireEvent.click(screen.getByRole('button', { name: 'Project 2' }));
    act(() => scrollTrackTo(SLIDE_STEP));
    act(() => resizeObservers.forEach((ro) => ro.trigger()));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(screen.getByRole('dialog', { name: 'Project 2' })).toHaveAttribute('open');
  });

  it('opens a modal dialog with the full description, all tech, and the visit link', () => {
    const { dialog } = open();
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAttribute('open');
    const d = within(dialog);
    expect(d.getByRole('heading', { level: 2, name: 'Project 2' })).toBeInTheDocument();
    expect(d.getByText('Outright · Full Stack, Lead')).toBeInTheDocument();
    expect(d.getByText(projects[1].description)).toBeInTheDocument();
    expect(d.getAllByRole('listitem').map((li) => li.textContent)).toEqual(projects[1].tech);
    expect(d.getByRole('img', { name: 'Project 2 home page' })).toBeInTheDocument();
    const link = d.getByRole('link', { name: /Visit site.*\(opens in a new tab\)$/ });
    expect(link).toHaveAttribute('href', 'https://example.org/2');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('moves focus into the dialog and locks page scroll while open', () => {
    const { dialog } = open();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toHaveFocus();
    expect(document.documentElement).toHaveClass('modal-open');
  });

  it('closes with the Close button and returns focus to the card', async () => {
    const { card, dialog } = open();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(card).toHaveFocus();
    expect(document.documentElement).not.toHaveClass('modal-open');
  });

  it('closes on Escape and returns focus to the card', async () => {
    const { card, dialog } = open(3);
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(card).toHaveFocus();
  });

  it('closes on a backdrop click but not a click inside the content', async () => {
    const { card, dialog } = open();
    const description = within(dialog).getByText(projects[1].description);
    fireEvent.pointerDown(description);
    fireEvent.click(description);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.pointerDown(dialog);
    fireEvent.pointerUp(dialog);
    fireEvent.click(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(card).toHaveFocus();
  });

  it('stays open when a text-selection drag starts inside and ends on the backdrop', () => {
    const { dialog } = open();
    fireEvent.pointerDown(within(dialog).getByText(projects[1].description));
    // Browsers fire the click on the common ancestor, the dialog itself.
    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('stays open when a press starts on the backdrop and ends inside the panel', () => {
    const { dialog } = open();
    // Browsers fire this click on the common ancestor, the dialog itself.
    fireEvent.pointerDown(dialog);
    fireEvent.pointerUp(within(dialog).getByText(projects[1].description));
    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    // A click with no fresh pointerdown on the backdrop does not reuse the stale one.
    fireEvent.pointerDown(within(dialog).getByText(projects[1].description));
    fireEvent.click(dialog);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('requests a large WebP screenshot from the Sanity CDN', () => {
    const url = modalScreenshotUrl(projects[0]);
    expect(url).toContain('w=1600');
    expect(url).toContain('fm=webp');
  });
});
