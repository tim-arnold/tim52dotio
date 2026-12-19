import { render, screen } from '@testing-library/react';
import Wordmark from '@/components/Wordmark';

describe('Wordmark', () => {
  it('links home with an accessible name', () => {
    render(<Wordmark />);
    const link = screen.getByRole('link', { name: 'tim52, home' });
    expect(link).toHaveAttribute('href', '/');
    expect(link).toHaveTextContent('tim52');
  });

  it('accepts an extra class', () => {
    render(<Wordmark className="extra" />);
    expect(screen.getByRole('link', { name: 'tim52, home' })).toHaveClass('extra');
  });
});
