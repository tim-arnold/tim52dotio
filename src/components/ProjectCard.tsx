import Image from 'next/image';
import { urlFor } from '@/lib/sanity.image';
import type { Project } from '@/lib/sanity.queries';
import styles from '@/styles/components/ProjectCard.module.scss';

const MAX_TECH = 4;

export function screenshotUrl(project: Project): string {
  return urlFor(project.screenshot).width(1200).format('webp').url();
}

export default function ProjectCard({
  project,
  headingLevel = 'h2',
}: {
  project: Project;
  headingLevel?: 'h2' | 'h3';
}) {
  const Heading = headingLevel;
  return (
    <article className={styles.card}>
      <a
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        className={styles.link}
        aria-label={`${project.title} (opens in a new tab)`}
      >
        <div className={styles.media}>
          <Image
            src={screenshotUrl(project)}
            alt={project.screenshot.alt ?? ''}
            width={1200}
            height={675}
            unoptimized
            loading="lazy"
            className={styles.image}
            style={{ objectPosition: project.screenshotPosition || 'top center' }}
          />
        </div>
        <div className={styles.body}>
          <p className={styles.meta}>
            {project.company} · {project.role.join(', ')}
          </p>
          <Heading className={styles.title}>{project.title}</Heading>
          <p className={styles.description}>{project.description}</p>
          <ul className={styles.tech} aria-label="Technologies">
            {project.tech.slice(0, MAX_TECH).map((tech) => (
              <li key={tech}>{tech}</li>
            ))}
          </ul>
          <span className={styles.cta} aria-hidden="true">
            Visit site ↗
          </span>
        </div>
      </a>
    </article>
  );
}
