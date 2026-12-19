import { personJsonLd } from '@/lib/structured-data';

describe('personJsonLd', () => {
  it('positions Tim as a fractional director of technology', () => {
    expect(personJsonLd['@type']).toBe('Person');
    expect(personJsonLd.jobTitle).toBe('Fractional Director of Technology');
  });

  it('lists Outright and Cross Country as employers', () => {
    expect(personJsonLd.worksFor.map((o) => o.name)).toEqual(['Outright', 'Cross Country Consulting']);
  });
});
