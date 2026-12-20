import { buildLlmsTxt } from '@/lib/llms';
import type { Project, ServiceCard } from '@/lib/sanity.queries';

const service: ServiceCard = {
  _id: 's1',
  title: 'Website Audits',
  slug: { current: 'website-audits' },
  tagline: 'A clear-eyed report card before you redesign, not after.',
  bulletPoints: ['SEO and structured data review', 'Accessibility (WCAG 2.2) testing'],
  order: 30,
};

const project = {
  _id: 'p1',
  title: 'Unruled Masses',
  slug: { current: 'unruled-masses' },
  url: 'https://unruledmasses.org',
  description: 'A civic engagement platform.',
  role: ['Full Stack'],
  tech: ['React'],
  company: 'Unruled Masses',
  order: 1,
} as unknown as Project;

describe('buildLlmsTxt', () => {
  const text = buildLlmsTxt([service], [project]);

  it('follows the llms.txt layout: H1, summary blockquote, then sections', () => {
    const lines = text.split('\n');
    expect(lines[0]).toBe('# Tim Arnold (tim52.io)');
    expect(lines[2].startsWith('> ')).toBe(true);
    expect(text).toMatch(/^## Services$/m);
    expect(text).toMatch(/^## Selected work$/m);
    expect(text).toMatch(/^## Optional$/m);
  });

  it('links each service to its row on /services with its tagline and bullets', () => {
    expect(text).toContain(
      '- [Website Audits](https://tim52.io/services#website-audits): A clear-eyed report card before you redesign, not after. Includes: SEO and structured data review; Accessibility (WCAG 2.2) testing.',
    );
  });

  it('links each project to its live site with company, role, and description', () => {
    expect(text).toContain('- [Unruled Masses](https://unruledmasses.org): Unruled Masses, Full Stack. A civic engagement platform.');
  });

  it('omits empty sections and contains no em dashes or removed pages', () => {
    const empty = buildLlmsTxt([], []);
    expect(empty).not.toMatch(/## Services|## Selected work/);
    expect(text).not.toContain('—');
    expect(text).not.toMatch(/portfolio|code-samples|instagram|bsky/i);
  });
});
