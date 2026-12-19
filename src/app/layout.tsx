import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import "../styles/globals/globals.scss";
import ErrorBoundary from "../components/ErrorBoundary";
import ContactForm from "../components/ContactForm";
import Navigation from "../components/Navigation";
import ScrollReveal from "../components/ScrollReveal";

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  axes: ["wdth"],
  display: "swap",
});

// Define your production URL
const siteUrl = "https://tim52.io"; // Replace with your actual domain

export const metadata: Metadata = {
  title: {
    default: "Tim Arnold: Technology that works for your mission | tim52.io",
    template: "%s | Tim Arnold, tim52.io"
  },
  description: "Fractional Director of Technology for nonprofits and advocacy organizations: technology leadership, websites, audits, and tech stack evaluations. 20+ years in nonprofit tech.",
  keywords: ["fractional director of technology", "nonprofit technology", "nonprofit web development", "website audit", "tech stack evaluation", "advocacy technology", "accessibility", "Tim Arnold"],
  authors: [{ name: "Tim Arnold", url: "https://tim52.io" }],
  creator: "Tim Arnold",
  metadataBase: new URL(siteUrl),
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  // Open Graph metadata
  openGraph: {
    type: "website",
    locale: "en_US",
    title: "Tim Arnold: Technology that works for your mission",
    description: "Fractional technology leadership, websites, audits, and tech stack evaluations for nonprofits and advocacy organizations.",
    url: siteUrl,
    siteName: "tim52.io",
    images: [
      {
        url: "/images/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Tim Arnold, nonprofit technology",
      },
    ],
  },
  // Twitter metadata
  twitter: {
    card: "summary_large_image",
    title: "Tim Arnold: Technology that works for your mission",
    description: "Fractional technology leadership, websites, audits, and tech stack evaluations for nonprofits and advocacy organizations.",
    images: ["/images/og-image.jpg"],
    creator: "@tim52pics",
  },
  // Additional metadata
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/images/tim-yelling.webp", type: "image/webp" },
    ],
  },
  manifest: "/manifest.json",
  other: {
    "theme-color": "#1d1a19",
    "apple-mobile-web-app-capable": "yes",
    "apple-mobile-web-app-status-bar-style": "black-translucent",
    "apple-mobile-web-app-title": "tim52.io",
    "mobile-web-app-capable": "yes",
    "msapplication-TileColor": "#1d1a19",
  },
};

export const viewport = "width=device-width, initial-scale=1, viewport-fit=cover";

export default function RootLayout({
                                     children,
                                   }: Readonly<{
  children: React.ReactNode;
}>) {
  return (
      <html lang="en" suppressHydrationWarning={true}>
      <body className={archivo.variable}>
      <ErrorBoundary>
        <ScrollReveal />
        <Navigation />
        {children}
        <footer id="footer" className="footer">
          <div className="container">
            <ContactForm />
            <p>&copy; 2026 Tim Arnold. All rights reserved.</p>
          </div>
        </footer>
      </ErrorBoundary>
      </body>
      </html>
  );
}