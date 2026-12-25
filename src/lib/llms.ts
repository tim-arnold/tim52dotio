import type { Project, ServiceCard } from '@/lib/sanity.queries';

const SITE = 'https://tim52.io';

/** Builds /llms.txt (llmstxt.org format) from the same Sanity content the pages render. */
export function buildLlmsTxt(services: ServiceCard[], projects: Project[]): string {
  const lines = [
    '# Tim Arnold (tim52.io)',
    '',
    '> Fractional Director of Technology for nonprofits and advocacy organizations: technology leadership, websites, audits, and tech stack evaluations. 20+ years in nonprofit tech.',
    '',
    'Tim started as a developer, then led technology as Director and VP at Beaconfire and Allegiance Group + Pursuant, building websites, donor platforms, and advocacy tools for large nonprofits. Today he is Fractional Director of Technology at Outright, consults for agencies and nonprofit organizations, and serves as a board member and CTO of Unruled Masses.',
    '',
    `Currently available for fractional and project work. Contact: tim@tim52.io or the contact form at ${SITE}/#contact. Pricing and availability are discussed directly.`,
  ];

  if (services.length > 0) {
    lines.push('', '## Services', '');
    for (const service of services) {
      const bullets = (service.bulletPoints ?? []).filter(Boolean);
      const summary = [service.tagline?.trim(), bullets.length > 0 ? `Includes: ${bullets.join('; ')}.` : '']
        .filter(Boolean)
        .join(' ');
      lines.push(`- [${service.title}](${SITE}/services#${service.slug.current})${summary ? `: ${summary}` : ''}`);
    }
  }

  if (projects.length > 0) {
    lines.push('', '## Selected work', '');
    for (const project of projects) {
      const meta = [project.company, project.role?.join(', ')].filter(Boolean).join(', ');
      const detail = [meta, project.description].filter(Boolean).join('. ');
      lines.push(`- [${project.title}](${project.url})${detail ? `: ${detail}` : ''}`);
    }
  }

  lines.push(
    '',
    '## Pages',
    '',
    `- [Home](${SITE}/): About, services summary, organizations Tim has worked with, and an AI assistant that answers questions about working with Tim`,
    `- [Services](${SITE}/services): Full service descriptions`,
    '',
    '## Optional',
    '',
    '- [LinkedIn](https://linkedin.com/in/timarnold/): Professional profile',
    '',
  );

  return lines.join('\n');
}
