import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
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
  it('has a button named for the project that opens the project dialog', () => {
    const onOpen = jest.fn();
    render(<ProjectCard project={project} onOpen={onOpen} />);
    const button = screen.getByRole('button', { name: project.title });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(button);
    expect(onOpen).toHaveBeenCalledWith(project, button);
  });

  it('shows no visit link to JS users; the dialog has it', () => {
    render(<ProjectCard project={project} onOpen={jest.fn()} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(/Visit site/)).not.toBeInTheDocument();
  });

  it('keeps a no-JS visit link inside <noscript>, beside the button, announcing the new tab', () => {
    const html = renderToStaticMarkup(<ProjectCard project={project} onOpen={jest.fn()} />);
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const noscript = doc.querySelector('noscript');
    expect(noscript).not.toBeNull();
    expect(noscript!.closest('button')).toBeNull();
    // DOMParser parses with scripting off, so the <noscript> link is a real element here.
    const link = noscript!.querySelector('a')!;
    expect(doc.querySelectorAll('a')).toHaveLength(1);
    expect(link.getAttribute('href')).toBe('https://example.org/shark-week');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link.textContent).toMatch(new RegExp(`^Visit site.*${project.title}.*\\(opens in a new tab\\)$`));
  });

  it('shows agency and role, title, description, and at most four tech chips', () => {
    render(<ProjectCard project={project} onOpen={jest.fn()} />);
    expect(screen.getByText('Outright · Full Stack')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: project.title })).toBeInTheDocument();
    expect(screen.getByText(project.description)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.queryByText('Pantheon')).not.toBeInTheDocument();
  });

  it('requests a sized WebP screenshot from the Sanity CDN', () => {
    const url = screenshotUrl(project);
    expect(url).toContain('w=1200');
    expect(url).toContain('fm=webp');
  });
});
