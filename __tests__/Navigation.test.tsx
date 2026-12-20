import { render, screen, within } from '@testing-library/react';
import Navigation from '@/components/Navigation';
import { SOCIAL_LINKS } from '@/lib/social';

describe('Navigation (site header)', () => {
  beforeEach(() => {
    document.documentElement.className = '';
  });

  it('renders the banner with the skip link and wordmark', () => {
    render(<Navigation />);
    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content');
    expect(within(banner).getByRole('link', { name: 'tim52, home' })).toHaveAttribute('href', '/');
  });

  it('links LinkedIn as a logo in a new tab, with an announced name, inside a Social landmark', () => {
    render(<Navigation />);
    const social = screen.getByRole('navigation', { name: 'Social' });
    const links = within(social).getAllByRole('link');
    expect(links).toHaveLength(1);
    const [link] = links;
    expect(link).toHaveAccessibleName('LinkedIn (opens in a new tab)');
    expect(link).toHaveAttribute('href', SOCIAL_LINKS[0].href);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link).toHaveTextContent('');
    const svg = link.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg.querySelector('path')).toHaveAttribute('fill', 'currentColor');
  });

  it('has no page links, menu toggle, or main navigation landmark', () => {
    render(<Navigation />);
    expect(screen.queryByRole('link', { name: 'Work' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Services' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Contact' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(document.getElementById('mobile-menu')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('navigation')).toHaveLength(1);
  });
});
