import { fireEvent, render, screen, within } from '@testing-library/react';
import { usePathname } from 'next/navigation';
import Navigation, { NAV_LINKS } from '@/components/Navigation';

jest.mock('next/navigation', () => ({ usePathname: jest.fn() }));

const mockPathname = usePathname as jest.Mock;

beforeEach(() => {
  mockPathname.mockReturnValue('/');
  document.documentElement.className = '';
});

describe('Navigation', () => {
  it('renders the landmark, skip link, and wordmark', () => {
    render(<Navigation />);
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('link', { name: 'tim52, home' })).toBeInTheDocument();
  });

  it('links to Work, Services, and Contact only', () => {
    render(<Navigation />);
    expect(NAV_LINKS.map((l) => l.label)).toEqual(['Work', 'Services', 'Contact']);
    expect(screen.getByRole('link', { name: 'Work' })).toHaveAttribute('href', '/portfolio');
    expect(screen.getByRole('link', { name: 'Services' })).toHaveAttribute('href', '/services');
    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '#contact');
    expect(screen.queryByRole('link', { name: /code/i })).not.toBeInTheDocument();
  });

  it('marks the current page', () => {
    mockPathname.mockReturnValue('/services');
    render(<Navigation />);
    expect(screen.getByRole('link', { name: 'Services' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Work' })).not.toHaveAttribute('aria-current');
  });

  it('opens the mobile menu and focuses the first link', () => {
    render(<Navigation />);
    const toggle = screen.getByRole('button', { name: 'Open menu' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.getElementById('mobile-menu')).not.toBeVisible();

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAccessibleName('Close menu');
    const panel = document.getElementById('mobile-menu')!;
    expect(panel).toBeVisible();
    expect(within(panel).getByRole('link', { name: 'Work' })).toHaveFocus();
    expect(document.documentElement).toHaveClass('menu-open');
  });

  it('closes on Escape and returns focus to the toggle', () => {
    render(<Navigation />);
    const toggle = screen.getByRole('button', { name: 'Open menu' });
    fireEvent.click(toggle);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
    expect(document.documentElement).not.toHaveClass('menu-open');
  });

  it('wraps Tab focus inside the open menu', () => {
    render(<Navigation />);
    const toggle = screen.getByRole('button', { name: 'Open menu' });
    fireEvent.click(toggle);
    const panel = document.getElementById('mobile-menu')!;
    within(panel).getByRole('link', { name: 'Contact' }).focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(toggle).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(within(panel).getByRole('link', { name: 'Contact' })).toHaveFocus();
  });

  it('closes the menu when a link is chosen', () => {
    render(<Navigation />);
    const toggle = screen.getByRole('button', { name: 'Open menu' });
    fireEvent.click(toggle);
    const panel = document.getElementById('mobile-menu')!;
    fireEvent.click(within(panel).getByRole('link', { name: 'Contact' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});
