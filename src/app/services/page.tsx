import Draft from '@/components/draft/Draft';
import { SERVICES_INTRO_LOAD_STEP, servicesIntroDrawing } from '@/components/draft/drawings';
import ServicesDiagram from '@/components/draft/ServicesDiagram';
import ServiceRow from '@/components/ServiceRow';
import { getServiceCards } from '@/lib/sanity.queries';
import styles from './services.module.scss';

export default async function ServicesPage() {
  const services = await getServiceCards();

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header id="services-intro" className={styles.intro}>
        <div className="container">
          <p className="pill">Fractional Director of Technology</p>
          <h1 className={styles.title}>Tech leadership without the full-time salary.</h1>
          <p className={styles.lede}>
            I help progressive nonprofits wrangle technology without losing their minds, or their values.
            Fractional means you get experienced technology leadership for the hours you need, without paying
            for a full-time salary, benefits, and my questionable tea habits. Spoiler: it&apos;s almost always the
            tech that&apos;s the problem, not the people.
          </p>
          <Draft
            drawing={servicesIntroDrawing}
            loadStep={SERVICES_INTRO_LOAD_STEP}
            side="right"
            staticBelow={1000}
            stage={false}
            className={styles.headerDraft}
          />
        </div>
      </header>

      {services.length > 0 && (
        <section id="service-rows" className="container" aria-label="Services">
          {services.map((service, index) => (
            <ServiceRow key={service._id} service={service} index={index} />
          ))}
        </section>
      )}
      {services.length > 0 && (
        // Stages the header boxes and drafts a chain of small boxes down the right margin, one per row.
        <ServicesDiagram introId="services-intro" rowsId="service-rows" />
      )}
    </main>
  );
}
