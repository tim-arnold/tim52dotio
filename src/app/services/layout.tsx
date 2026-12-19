import { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Services",
  description: "Fractional technology leadership for nonprofits: technology strategy, web development, AI strategy, website audits, tech stack evaluations, and systems operations.",
  keywords: ["fractional director of technology", "nonprofit technology", "technology strategy", "website audit", "tech stack evaluation", "nonprofit web development", "Tim Arnold"],
};

export default function ServicesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}