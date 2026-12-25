import Draft from '@/components/draft/Draft';
import { workDrawing } from '@/components/draft/drawings';
import WorkCarousel from '@/components/WorkCarousel';
import type { Project } from '@/lib/sanity.queries';
import styles from '@/styles/components/home.module.scss';

// Off the home page for now (ClientLogos took its place); kept so it can come back.
export default function SelectedWork({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return null;
  return (
    <section id="work" className={`${styles.section} ${styles.work}`} aria-labelledby="work-heading">
      <div className="container">
        <div className={styles.split}>
          <div>
            <h2 id="work-heading" className={styles.sectionHeading}>
              Selected work
            </h2>
            <p className={styles.sectionLead}>
              Campaign sites, civic platforms, and advocacy tools for organizations doing work that matters.
            </p>
          </div>
          <Draft drawing={workDrawing} side="right" />
        </div>
        <WorkCarousel projects={projects} />
      </div>
    </section>
  );
}
