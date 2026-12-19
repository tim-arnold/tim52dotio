import Link from 'next/link';
import Draft from '@/components/draft/Draft';
import { workDrawing } from '@/components/draft/drawings';
import ProjectCard from '@/components/ProjectCard';
import type { Project } from '@/lib/sanity.queries';
import styles from '@/styles/components/home.module.scss';

export default function SelectedWork({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return null;
  return (
    <section id="work" className={styles.section} aria-labelledby="work-heading">
      <div className="container">
        <div className={styles.split}>
          <div>
            <h2 id="work-heading" className={styles.sectionHeading}>
              Selected work
            </h2>
            <p className={styles.sectionLead}>
              Campaign sites, civic platforms, and advocacy tools for organizations doing work that matters.
            </p>
            <Link href="/portfolio" className={styles.more}>
              See all work <span aria-hidden="true">→</span>
            </Link>
          </div>
          <Draft drawing={workDrawing} side="right" />
        </div>
        <div className={styles.workGrid}>
          {projects.map((project) => (
            <ProjectCard key={project._id} project={project} headingLevel="h3" />
          ))}
        </div>
      </div>
    </section>
  );
}
