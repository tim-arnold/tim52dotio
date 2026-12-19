import { render, screen } from '@testing-library/react';
import ContactSection from '@/components/ContactSection';

jest.mock('@/components/draft/Draft', () => ({
  __esModule: true,
  default: () => <div data-testid="draft" />,
}));

describe('ContactSection', () => {
  it('is the #contact landmark with a pitch, email, availability, form, and drawing', () => {
    const { container } = render(<ContactSection />);
    expect(container.querySelector('section#contact')).toHaveAttribute('aria-labelledby', 'contact-heading');
    expect(screen.getByRole('heading', { level: 2, name: 'Let’s talk about your mission.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'tim@tim52.io' })).toHaveAttribute('href', 'mailto:tim@tim52.io');
    expect(screen.getByText('Currently available for fractional and project work.')).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
    expect(screen.getByTestId('draft')).toBeInTheDocument();
  });

  it('does not render the old form heading', () => {
    render(<ContactSection />);
    expect(screen.queryByText(/Ready to Stop Wrestling/i)).not.toBeInTheDocument();
  });
});
