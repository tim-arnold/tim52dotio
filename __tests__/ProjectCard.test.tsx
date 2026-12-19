import { render, screen } from '@testing-library/react';
import ProjectCard, { screenshotUrl } from '@/components/ProjectCard';
import type { Project } from '@/lib/sanity.queries';

const project: Project = {
  _id: 'p1',
  title: 'Ocean Conservancy - Shark Week',
  slug: { current: 'shark-week' },
  url: 'https://example.org/shark-week',
  screenshot: { asset: { _ref: 'image-abc123-1200x760-png', _type: 'reference' }, alt: 'Shark Week landing page' },
  screenshotPosition: 'center top',
  description: 'Landing page for a marine conservation campaign.',
  role: ['Full Stack'],
  tech: ['HTML', 'CSS', 'JavaScript', 'GSAP', 'Pantheon'],
  company: 'Outright',
  order: 2,
};

describe('ProjectCard', () => {
  it('is one link to the live site that announces the new tab', () => {
    render(<ProjectCard project={project} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAccessibleName(new RegExp(`${project.title}.*\\(opens in a new tab\\)`));
    expect(link).toHaveAttribute('href', 'https://example.org/shark-week');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows agency and role, title, description, and at most four tech chips', () => {
    render(<ProjectCard project={project} />);
    expect(screen.getByText('Outright · Full Stack')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: project.title })).toBeInTheDocument();
    expect(screen.getByText(project.description)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.queryByText('Pantheon')).not.toBeInTheDocument();
  });

  it('supports h3 headings for use inside a section', () => {
    render(<ProjectCard project={project} headingLevel="h3" />);
    expect(screen.getByRole('heading', { level: 3, name: project.title })).toBeInTheDocument();
  });

  it('requests a sized WebP screenshot from the Sanity CDN', () => {
    const url = screenshotUrl(project);
    expect(url).toContain('w=1200');
    expect(url).toContain('fm=webp');
  });
});
