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

  it('links the social profiles in new tabs with announced names, inside a Social landmark', () => {
    render(<Navigation />);
    const social = screen.getByRole('navigation', { name: 'Social' });
    const links = within(social).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual(['LinkedIn', 'Bluesky', 'Instagram']);
    SOCIAL_LINKS.forEach(({ href, label }, i) => {
      expect(links[i]).toHaveAccessibleName(`${label} (opens in a new tab)`);
      expect(links[i]).toHaveAttribute('href', href);
      expect(links[i]).toHaveAttribute('target', '_blank');
      expect(links[i]).toHaveAttribute('rel', 'noopener noreferrer');
    });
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
