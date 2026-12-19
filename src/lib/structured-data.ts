export const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Tim Arnold',
  jobTitle: 'Fractional Director of Technology',
  description:
    'Fractional technology leader for nonprofits and advocacy organizations, with 20+ years of nonprofit web development and agency technology leadership.',
  url: 'https://tim52.io',
  image: 'https://tim52.io/images/tim52.webp',
  email: 'tim@tim52.io',
  sameAs: [
    'https://linkedin.com/in/timarnold/',
    'https://instagram.com/tim52pics/',
    'https://bsky.app/profile/tim52.bsky.social',
  ],
  knowsAbout: [
    'Nonprofit Technology',
    'Technology Strategy',
    'Web Development',
    'Accessibility',
    'Website Audits',
    'Technology Stack Evaluation',
    'AI Strategy',
  ],
  worksFor: [
    { '@type': 'Organization', name: 'Outright', url: 'https://weareoutright.com' },
    { '@type': 'Organization', name: 'Cross Country Consulting', url: 'https://www.crosscountry-consulting.com' },
  ],
} as const;
