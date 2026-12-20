import Draft from '@/components/draft/Draft';
import { ABSTRACT_LOAD_STEP, abstractDrawing } from '@/components/draft/drawings';
import GridPulses from '@/components/draft/GridPulses';
import ProjectCard from '@/components/ProjectCard';
import { getProjects } from '@/lib/sanity.queries';
import styles from './portfolio.module.scss';

export default async function PortfolioPage() {
  const projects = await getProjects();

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className={styles.header}>
        <div className="container">
          <h1 className={styles.title}>Selected work</h1>
          <p className={styles.intro}>Twenty years of nonprofit and advocacy sites, built alone or with great teams.</p>
          <Draft
            drawing={abstractDrawing()}
            loadStep={ABSTRACT_LOAD_STEP}
            side="right"
            staticBelow={1000}
            className={styles.headerDraft}
          />
        </div>
      </header>

      {projects.length > 0 && (
        <section id="projects" className="container" aria-label="Projects">
          <div className={styles.grid}>
            {projects.map((project) => (
              <ProjectCard key={project._id} project={project} />
            ))}
          </div>
          <GridPulses targetId="projects" />
        </section>
      )}
    </main>
  );
}
