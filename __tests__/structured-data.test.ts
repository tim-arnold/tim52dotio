import { personJsonLd } from '@/lib/structured-data';

describe('personJsonLd', () => {
  it('positions Tim as a fractional director of technology', () => {
    expect(personJsonLd['@type']).toBe('Person');
    expect(personJsonLd.jobTitle).toBe('Fractional Director of Technology');
  });

  it('lists Outright as the only named employer', () => {
    expect(personJsonLd.worksFor.map((o) => o.name)).toEqual(['Outright']);
  });

  it('links only the LinkedIn profile', () => {
    expect(personJsonLd.sameAs).toEqual(['https://linkedin.com/in/timarnold/']);
  });
});
