import Draft from '@/components/draft/Draft';
import { HERO_LOAD_STEP, heroDrawing } from '@/components/draft/drawings';
import styles from '@/styles/components/home.module.scss';

export default function Hero() {
  return (
    <section className={`${styles.hero} grid-paper`} aria-labelledby="hero-heading">
      <div className={styles.heroCopy}>
        <p className="pill">Nonprofit tech since 2001</p>
        <h1 id="hero-heading" className={styles.heroHeading}>
          Technology that works for your mission.
        </h1>
        <p className={styles.heroLead}>
          Fractional technology leadership, websites, audits, and tech stack evaluations for nonprofits and advocacy
          organizations.
        </p>
        <a href="#contact" className="button">
          Start a conversation <span aria-hidden="true">↓</span>
        </a>
      </div>
      <Draft
        drawing={heroDrawing}
        loadStep={HERO_LOAD_STEP}
        side="right"
        showGrid={false}
        staticBelow={1200}
        className={styles.heroDraft}
      />
    </section>
  );
}
