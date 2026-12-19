import { render, screen } from '@testing-library/react';
import AskAI, { SUGGESTED_QUESTIONS } from '@/components/AskAI';

describe('AskAI', () => {
  it('suggests client-oriented questions', () => {
    expect(SUGGESTED_QUESTIONS).toEqual([
      'What does a fractional technology director do for a nonprofit?',
      'Have you worked with advocacy organizations?',
      'What happens in a website audit?',
    ]);
    render(<AskAI />);
    for (const question of SUGGESTED_QUESTIONS) {
      expect(screen.getByRole('button', { name: question })).toBeInTheDocument();
    }
  });

  it('labels the input for working with Tim', () => {
    render(<AskAI />);
    expect(screen.getByRole('textbox', { name: 'Ask a question about working with Tim' })).toBeInTheDocument();
  });
});
