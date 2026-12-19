import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

  it('renders a conversation log region before any message is sent', () => {
    render(<AskAI />);
    const log = screen.getByRole('log', { name: 'Conversation' });
    expect(log).toBeInTheDocument();
    expect(log).toHaveAttribute('tabindex', '0');
  });

  it('keeps focus on the input after a mocked fetch resolves', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Here is the reply.' }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    render(<AskAI />);
    const input = screen.getByRole('textbox', { name: 'Ask a question about working with Tim' });

    fireEvent.change(input, { target: { value: 'Tell me more.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    await waitFor(() => expect(screen.getByText('Here is the reply.')).toBeInTheDocument());
    await waitFor(() => expect(input).toHaveFocus());
  });
});
