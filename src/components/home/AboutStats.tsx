import styles from '@/styles/components/home.module.scss';

const STATS = [
  { value: '20+', label: 'Years' },
  { value: '3', label: 'Agencies' },
  { value: '99.9%', label: 'Nonprofit', footnoted: true },
];

export default function AboutStats() {
  return (
    <section id="about" className={styles.section} aria-labelledby="about-heading">
      <div className={`container ${styles.about}`}>
        <div className={styles.aboutCopy}>
          <h2 id="about-heading" className={styles.statement}>
            Twenty-plus years on the technical side of nonprofit and advocacy work.
          </h2>
          <p>
            Tim Arnold started as a developer, then led technology as Director and VP at Beaconfire and Allegiance
            Group + Pursuant, building websites, donor platforms, and advocacy tools for large nonprofits. Today Tim is
            Fractional Director of Technology at Outright, consults for agencies and nonprofit organizations, and serves
            as a board member and CTO of Unruled Masses.
          </p>
          <p>
            Good technology should make it easier for people to organize, act, and hold power accountable. The best
            infrastructure does that quietly.
          </p>
        </div>
        <div>
          <dl className={styles.stats}>
            {STATS.map((stat) => (
              <div key={stat.label} className={styles.stat}>
                <dt>{stat.label}</dt>
                <dd>
                  {stat.value}
                  {stat.footnoted && <span aria-hidden="true">*</span>}
                </dd>
              </div>
            ))}
          </dl>
          <p className={styles.footnote}>* We can&apos;t all be perfect all the time.</p>
        </div>
      </div>
    </section>
  );
}
