import sitemap from '@/app/sitemap';

describe('sitemap', () => {
  it('lists only the public pages', () => {
    expect(sitemap().map((entry) => entry.url)).toEqual([
      'https://tim52.io',
      'https://tim52.io/portfolio',
      'https://tim52.io/services',
    ]);
  });
});
