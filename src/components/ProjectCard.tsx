import Image from 'next/image';
import { urlFor } from '@/lib/sanity.image';
import type { Project } from '@/lib/sanity.queries';
import styles from '@/styles/components/ProjectCard.module.scss';

const MAX_TECH = 4;

export function screenshotUrl(project: Project): string {
  return urlFor(project.screenshot).width(1200).format('webp').url();
}

/**
 * A work carousel card. Its only action is the title button, which stretches over the whole card and
 * opens the project dialog, where the visit link lives. Without JS, a <noscript> "Visit site" link beside
 * the button (never inside it), above the stretched hit area, reaches the site instead.
 */
export default function ProjectCard({
  project,
  onOpen,
}: {
  project: Project;
  onOpen: (project: Project, trigger: HTMLButtonElement) => void;
}) {
  return (
    <article className={styles.card}>
      <div className={styles.media}>
        <Image
          src={screenshotUrl(project)}
          alt=""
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
        <h3 className={styles.title}>
          <button
            type="button"
            className={styles.open}
            aria-haspopup="dialog"
            onClick={(e) => onOpen(project, e.currentTarget)}
          >
            {project.title}
          </button>
        </h3>
        <p className={styles.description}>{project.description}</p>
        <ul className={styles.tech}>
          {project.tech.slice(0, MAX_TECH).map((tech) => (
            <li key={tech}>{tech}</li>
          ))}
        </ul>
        {/* The dialog has the visit link; without JS the button does nothing, so this is the way to the site. */}
        <noscript>
          <a href={project.url} target="_blank" rel="noopener noreferrer" className={styles.visit}>
            Visit site <span aria-hidden="true">↗</span>
            <span className="sr-only">, {project.title} (opens in a new tab)</span>
          </a>
        </noscript>
      </div>
    </article>
  );
}
