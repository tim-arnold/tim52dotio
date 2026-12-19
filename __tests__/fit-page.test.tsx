import { render, screen } from '@testing-library/react';
import FitPage, { metadata } from '@/app/fit/page';

describe('/fit page', () => {
  it('is excluded from search indexing', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it('introduces the fit assessment for hiring managers', () => {
    render(<FitPage />);
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content');
    expect(screen.getByRole('heading', { level: 1, name: 'Is Tim the right fit for your role?' })).toBeInTheDocument();
    expect(screen.getByText('For hiring managers')).toBeInTheDocument();
  });
});
