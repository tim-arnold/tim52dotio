import { MetadataRoute } from 'next';

export const dynamic = 'force-static';

const LAST_MODIFIED = new Date('2026-12-19');

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: 'https://tim52.io', lastModified: LAST_MODIFIED, changeFrequency: 'monthly', priority: 1 },
    { url: 'https://tim52.io/portfolio', lastModified: LAST_MODIFIED, changeFrequency: 'monthly', priority: 0.8 },
    { url: 'https://tim52.io/services', lastModified: LAST_MODIFIED, changeFrequency: 'monthly', priority: 0.8 },
  ];
}
