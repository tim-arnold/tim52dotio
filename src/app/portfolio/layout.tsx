import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Selected work",
  description: "Websites and platforms Tim Arnold has built for nonprofits and advocacy organizations, including Ocean Conservancy, League of Women Voters, Truth Campaign, and Unruled Masses.",
  keywords: ["nonprofit websites", "advocacy websites", "nonprofit web development", "Drupal", "WordPress", "Next.js", "Sanity", "accessibility"],
};

export default function PortfolioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}