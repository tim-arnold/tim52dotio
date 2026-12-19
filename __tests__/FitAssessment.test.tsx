import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import FitAssessment from '@/components/FitAssessment';

describe('FitAssessment', () => {
  it('moves focus to the result and uses h2 headings when the assessment arrives', async () => {
    const assessment = {
      verdict: 'strong_fit',
      summary: 'Good match.',
      strengths: ['Nonprofit experience'],
      gaps: ['No gaps'],
      recommendation: 'Reach out.',
    };
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ assessment }),
    }) as unknown as typeof fetch;

    render(<FitAssessment />);

    fireEvent.change(screen.getByRole('textbox', { name: 'Job description' }), {
      target: { value: 'A'.repeat(60) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Assess Fit' }));

    await waitFor(() => expect(screen.getByText('Good match.')).toBeInTheDocument());

    const heading = screen.getByRole('heading', { level: 2, name: 'Where Tim Would Add Value' });
    expect(heading).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Gaps to Consider' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Recommendation' })).toBeInTheDocument();

    const resultContainer = heading.closest('[tabindex="-1"]');
    expect(resultContainer).toHaveFocus();
  });
});
