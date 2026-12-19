import type { ServiceCard } from '@/lib/sanity.queries';
import styles from '@/styles/components/ServiceRow.module.scss';

export default function ServiceRow({ service, index }: { service: ServiceCard; index: number }) {
  const id = service.slug.current;
  return (
    <article id={id} className={styles.row} aria-labelledby={`${id}-title`}>
      <div className={styles.lead}>
        <span className={styles.number} aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <h2 id={`${id}-title`} className={styles.title}>
          {service.title}
        </h2>
        {service.tagline && <p className={styles.tagline}>{service.tagline}</p>}
      </div>
      <ul className={styles.bullets}>
        {service.bulletPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </article>
  );
}
