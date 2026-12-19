import ProjectCard from '@/components/ProjectCard';
import { getProjects } from '@/lib/sanity.queries';
import styles from './portfolio.module.scss';

export default async function PortfolioPage() {
  const projects = await getProjects();

  return (
    <main id="main-content" tabIndex={-1} className={styles.page}>
      <header className={`${styles.header} grid-paper`}>
        <div className="container">
          <h1 className={styles.title}>Selected work</h1>
          <p className={styles.intro}>Twenty years of nonprofit and advocacy sites, built alone or with great teams.</p>
        </div>
      </header>

      {projects.length > 0 && (
        <section className="container" aria-label="Projects">
          <div className={styles.grid}>
            {projects.map((project) => (
              <ProjectCard key={project._id} project={project} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
