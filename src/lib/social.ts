/** Social profiles, linked from both the site header and the footer. Each renders as its logo. */
export const SOCIAL_LINKS = [{ href: 'https://www.linkedin.com/in/timarnold/', label: 'LinkedIn', icon: 'linkedin' }] as const;

export type SocialIcon = (typeof SOCIAL_LINKS)[number]['icon'];
