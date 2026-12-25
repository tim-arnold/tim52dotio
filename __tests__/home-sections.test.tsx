import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import AboutStats from '@/components/home/AboutStats';
import ClientLogos from '@/components/home/ClientLogos';
import Hero from '@/components/home/Hero';
import SelectedWork from '@/components/home/SelectedWork';
import ServicesSummary from '@/components/home/ServicesSummary';
import type { Project, ServiceCard } from '@/lib/sanity.queries';

jest.mock('@/components/draft/Draft', () => ({
  __esModule: true,
  default: () => <div data-testid="draft" />,
}));

const service: ServiceCard = {
  _id: 's1',
  title: 'Website Audits',
  slug: { current: 'website-audits' },
  bulletPoints: ['Accessibility (WCAG 2.2) testing'],
  tagline: 'A clear-eyed report card before you redesign, not after.',
  order: 7,
};

const project: Project = {
  _id: 'p1',
  title: 'Unruled Masses',
  slug: { current: 'unruled-masses' },
  url: 'https://unruledmasses.org',
  screenshot: { asset: { _ref: 'image-abc123-1200x760-png', _type: 'reference' }, alt: 'Unruled Masses home page' },
  description: 'A civic engagement platform.',
  role: ['Full Stack'],
  tech: ['React'],
  company: 'Unruled Masses',
  order: 1,
};

describe('Hero', () => {
  it('has the approved headline, pill, and a CTA to contact', () => {
    render(<Hero />);
    expect(screen.getByRole('heading', { level: 1, name: 'Technology that works for your mission.' })).toBeInTheDocument();
    expect(screen.getByText('Nonprofit tech since 2001')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start a conversation/i })).toHaveAttribute('href', '#contact');
    expect(screen.getByTestId('draft')).toBeInTheDocument();
  });
});

describe('AboutStats', () => {
  it('shows the three stats and the footnote', () => {
    render(<AboutStats />);
    expect(screen.getByText('20+')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('99.9%')).toBeInTheDocument();
    expect(screen.getByText("* We can't all be perfect all the time.")).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('ServicesSummary', () => {
  it('renders nothing when there are no services', () => {
    const { container } = render(<ServicesSummary services={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('deep-links each service card to its services page row', () => {
    render(<ServicesSummary services={[service]} />);
    expect(screen.getByRole('heading', { level: 2, name: 'How Tim can help' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Website Audits/ })).toHaveAttribute('href', '/services#website-audits');
  });

  it('leaves out nonprofit specialization, which only shows on /services', () => {
    const hidden = { ...service, _id: 's2', title: 'Nonprofit Specialization', slug: { current: 'nonprofit-specialization' } };
    render(<ServicesSummary services={[service, hidden]} />);
    expect(screen.getByRole('link', { name: /Website Audits/ })).toBeInTheDocument();
    expect(screen.queryByText('Nonprofit Specialization')).not.toBeInTheDocument();
  });

  it('links to all services', () => {
    render(<ServicesSummary services={[service]} />);
    const link = screen.getByRole('link', { name: 'All services' });
    expect(link).toHaveAttribute('href', '/services');
    expect(link.querySelector('[aria-hidden="true"]')).toHaveTextContent('→');
  });
});

describe('ClientLogos', () => {
  it('names every organization and keeps the #work anchor', () => {
    render(<ClientLogos />);
    expect(screen.getByRole('region', { name: 'Organizations Tim has worked with' })).toHaveAttribute('id', 'work');
    const logos = screen.getAllByRole('img');
    expect(logos).toHaveLength(10);
    logos.forEach((logo) => {
      expect(logo).toHaveAccessibleName();
      expect(existsSync(join(process.cwd(), 'public', logo.getAttribute('src')!))).toBe(true);
    });
  });
});

describe('SelectedWork', () => {
  it('renders nothing when there are no projects', () => {
    const { container } = render(<SelectedWork projects={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows every project in the work carousel with h3 titles and no link to a work page', () => {
    render(<SelectedWork projects={[project, { ...project, _id: 'p2', title: 'Second project' }]} />);
    expect(screen.getByRole('region', { name: 'Selected work' })).toHaveAttribute('id', 'work');
    expect(screen.getByRole('region', { name: 'Projects' })).toHaveAttribute('aria-roledescription', 'carousel');
    expect(screen.getByRole('heading', { level: 3, name: 'Unruled Masses' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Second project' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /see all work/i })).not.toBeInTheDocument();
    expect(document.querySelector('a[href="/portfolio"]')).toBeNull();
  });
});
