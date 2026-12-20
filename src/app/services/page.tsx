import Draft from '@/components/draft/Draft';
import { ABSTRACT_LOAD_STEP, abstractDrawing, SERVICES_ABSTRACT_SEED } from '@/components/draft/drawings';
import GridPulses from '@/components/draft/GridPulses';
import { SERVICES_PULSE_SEED } from '@/components/draft/pulses';
import ServiceRow from '@/components/ServiceRow';
import { getServiceCards } from '@/lib/sanity.queries';
import styles from './services.module.scss';

export default async function ServicesPage() {
  const services = await getServiceCards();

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className={styles.intro}>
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
            drawing={abstractDrawing(SERVICES_ABSTRACT_SEED)}
            loadStep={ABSTRACT_LOAD_STEP}
            side="right"
            staticBelow={1000}
            className={styles.headerDraft}
          />
        </div>
      </header>

      {services.length > 0 && (
        <section id="service-rows" className="container" aria-label="Services">
          {services.map((service, index) => (
            <ServiceRow key={service._id} service={service} index={index} />
          ))}
          {/* Rows are bare text, so pulses stay in the side margins and never cross behind them. */}
          <GridPulses targetId="service-rows" seed={SERVICES_PULSE_SEED} crossings={false} />
        </section>
      )}
    </main>
  );
}
