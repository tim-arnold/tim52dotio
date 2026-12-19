import ConsoleMessage from '@/components/ConsoleMessage';
import AboutStats from '@/components/home/AboutStats';
import AskSection from '@/components/home/AskSection';
import Hero from '@/components/home/Hero';
import SelectedWork from '@/components/home/SelectedWork';
import ServicesSummary from '@/components/home/ServicesSummary';
import { getProjects, getServiceCards } from '@/lib/sanity.queries';
import { personJsonLd } from '@/lib/structured-data';

const FEATURED_PROJECTS = 3;

export default async function Home() {
  const [services, projects] = await Promise.all([getServiceCards(), getProjects()]);

  return (
    <>
      <ConsoleMessage />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <AboutStats />
        <ServicesSummary services={services} />
        <SelectedWork projects={projects.slice(0, FEATURED_PROJECTS)} />
        <AskSection />
      </main>
    </>
  );
}
