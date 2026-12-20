import Link from 'next/link';
import Draft from '@/components/draft/Draft';
import { servicesDrawing } from '@/components/draft/drawings';
import { GRID_CELL } from '@/components/draft/geometry';
import type { ServiceCard } from '@/lib/sanity.queries';
import styles from '@/styles/components/home.module.scss';

export default function ServicesSummary({ services }: { services: ServiceCard[] }) {
  if (services.length === 0) return null;
  return (
    <section id="services" className={styles.section} aria-labelledby="services-heading">
      <div className={`container ${styles.split} ${styles.reverse}`}>
        <div>
          <h2 id="services-heading" className={styles.sectionHeading}>
            How I can help
          </h2>
          <ul className={styles.serviceGrid}>
            {services.map((service) => (
              <li key={service._id}>
                <Link href={`/services#${service.slug.current}`} className={styles.serviceCard}>
                  <span className={styles.serviceTitle}>{service.title}</span>
                  {service.tagline && <span className={styles.serviceTagline}>{service.tagline}</span>}
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/services" className={styles.more}>
            All services <span aria-hidden="true">→</span>
          </Link>
        </div>
        {/* Fades out six cells early so it clears before the Selected work drawing arrives. */}
        <Draft drawing={servicesDrawing} side="left" fadeLead={GRID_CELL * 6} />
      </div>
    </section>
  );
}
