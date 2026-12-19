import { render, screen } from '@testing-library/react';
import Footer from '@/components/Footer';

describe('Footer', () => {
  it('shows the copyright year', () => {
    render(<Footer />);
    expect(screen.getByText(`© ${new Date().getFullYear()} Tim Arnold`)).toBeInTheDocument();
  });

  it('links social profiles in new tabs with announced names', () => {
    render(<Footer />);
    for (const name of ['LinkedIn', 'Bluesky', 'Instagram']) {
      const link = screen.getByRole('link', { name: `${name} (opens in a new tab)` });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('does not link the unlisted fit page', () => {
    const { container } = render(<Footer />);
    expect(container.querySelector('a[href="/fit"]')).toBeNull();
  });
});
