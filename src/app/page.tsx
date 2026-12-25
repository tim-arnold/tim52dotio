import ConsoleMessage from '@/components/ConsoleMessage';
import AboutStats from '@/components/home/AboutStats';
import AskSection from '@/components/home/AskSection';
import ClientLogos from '@/components/home/ClientLogos';
import Hero from '@/components/home/Hero';
import ServicesSummary from '@/components/home/ServicesSummary';
import { getServiceCards } from '@/lib/sanity.queries';
import { personJsonLd } from '@/lib/structured-data';

export default async function Home() {
  const services = await getServiceCards();

  return (
    <>
      <ConsoleMessage />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <AboutStats />
        <ServicesSummary services={services} />
        <ClientLogos />
        <AskSection />
      </main>
    </>
  );
}
