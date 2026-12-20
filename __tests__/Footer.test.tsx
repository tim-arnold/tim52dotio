import { render, screen } from '@testing-library/react';
import Footer from '@/components/Footer';
import { SOCIAL_LINKS } from '@/lib/social';

describe('Footer', () => {
  it('shows the copyright year', () => {
    render(<Footer />);
    expect(screen.getByText(`© ${new Date().getFullYear()} Tim Arnold`)).toBeInTheDocument();
  });

  it('links social profiles in new tabs with announced names', () => {
    render(<Footer />);
    expect(SOCIAL_LINKS.map((s) => s.label)).toEqual(['LinkedIn']);
    expect(screen.queryByRole('link', { name: /Bluesky|Instagram/ })).not.toBeInTheDocument();
    for (const { href, label } of SOCIAL_LINKS) {
      const link = screen.getByRole('link', { name: `${label} (opens in a new tab)` });
      expect(link).toHaveAttribute('href', href);
      expect(link.querySelector('svg[aria-hidden="true"][focusable="false"]')).not.toBeNull();
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('does not link the unlisted fit page', () => {
    const { container } = render(<Footer />);
    expect(container.querySelector('a[href="/fit"]')).toBeNull();
  });
});
