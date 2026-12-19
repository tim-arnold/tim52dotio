import ServiceRow from '@/components/ServiceRow';
import { getServiceCards } from '@/lib/sanity.queries';
import styles from './services.module.scss';

export default async function ServicesPage() {
  const services = await getServiceCards();

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className={`${styles.intro} grid-paper`}>
        <div className="container">
          <p className="pill">Fractional Director of Technology</p>
          <h1 className={styles.title}>Tech leadership without the full-time salary.</h1>
          <p className={styles.lede}>
            I help progressive nonprofits wrangle technology without losing their minds, or their values.
            Fractional means you get experienced technology leadership for the hours you need, without paying
            for a full-time salary, benefits, and my questionable tea habits. Spoiler: it&apos;s almost always the
            tech that&apos;s the problem, not the people.
          </p>
        </div>
      </header>

      {services.length > 0 && (
        <section className="container" aria-label="Services">
          {services.map((service, index) => (
            <ServiceRow key={service._id} service={service} index={index} />
          ))}
        </section>
      )}
    </main>
  );
}
