import fs from 'fs';
import path from 'path';
import { SYSTEM_PROMPT, TIM_CONTEXT } from '../functions/lib/ai-context';

describe('AI context', () => {
  it('embeds the background context exactly once in the chat system prompt', () => {
    const first = SYSTEM_PROMPT.indexOf(TIM_CONTEXT);
    expect(first).toBeGreaterThan(-1);
    expect(SYSTEM_PROMPT.indexOf(TIM_CONTEXT, first + 1)).toBe(-1);
  });

  it('sends SYSTEM_PROMPT from the chat endpoint without appending the context again', () => {
    const source = fs.readFileSync(path.join(__dirname, '../functions/api/chat.ts'), 'utf8');
    expect(source).not.toMatch(/Detailed Context/);
    expect(source).toMatch(/system: SYSTEM_PROMPT/);
  });

  it('frames the assistant for prospective nonprofit clients', () => {
    expect(SYSTEM_PROMPT).toMatch(/prospective clients/i);
    expect(SYSTEM_PROMPT).toMatch(/contact form/i);
    expect(SYSTEM_PROMPT).toMatch(/fit for their project/i);
  });

  it('lists client services, including the new ones', () => {
    for (const service of ['Fractional Director of Technology', 'Website Audits', 'Technology Stack Evaluations']) {
      expect(TIM_CONTEXT).toContain(service);
    }
  });

  it('uses the tim52.io contact email', () => {
    expect(TIM_CONTEXT).toContain('tim@tim52.io');
    expect(TIM_CONTEXT).not.toContain('tim.arnold@gmail.com');
  });
});
