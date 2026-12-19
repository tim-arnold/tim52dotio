import { render, screen } from '@testing-library/react';
import ServiceRow from '@/components/ServiceRow';
import type { ServiceCard } from '@/lib/sanity.queries';

const service: ServiceCard = {
  _id: 's1',
  title: 'Technology Leadership & Strategy',
  slug: { current: 'technology-leadership-and-strategy' },
  bulletPoints: ['Technology roadmap development', 'Vendor evaluation and selection'],
  tagline: 'Translation: I help you make the big tech decisions and implement them.',
  order: 1,
};

describe('ServiceRow', () => {
  it('anchors the row at the service slug for deep links', () => {
    const { container } = render(<ServiceRow service={service} index={0} />);
    expect(container.querySelector('article')).toHaveAttribute('id', 'technology-leadership-and-strategy');
  });

  it('shows a zero-padded number, title, tagline, and bullets', () => {
    render(<ServiceRow service={service} index={2} />);
    expect(screen.getByText('03')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: service.title })).toBeInTheDocument();
    expect(screen.getByText(service.tagline)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(service.bulletPoints);
  });

  it('omits the tagline when empty', () => {
    render(<ServiceRow service={{ ...service, tagline: '' }} index={0} />);
    expect(screen.queryByText(/Translation/)).not.toBeInTheDocument();
  });
});
