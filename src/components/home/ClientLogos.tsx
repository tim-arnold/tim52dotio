import styles from '@/styles/components/home.module.scss';

// Sizes give each logo a similar visual area. CSS renders them all in one color, so a new logo needs a
// transparent background and has to stay legible as a solid silhouette.
const CLIENTS = [
  { name: 'League of Women Voters', file: 'lwv.png', width: 103, height: 70 },
  { name: 'Ocean Conservancy', file: 'ocean.svg', width: 110, height: 65 },
  { name: 'Human Rights Watch', file: 'hrw.svg', width: 95, height: 77 },
  { name: 'The Nature Conservancy', file: 'tnc.svg', width: 158, height: 46 },
  { name: 'truth', file: 'truth.svg', width: 164, height: 44 },
  { name: 'Moms Demand Action', file: 'moms.svg', width: 111, height: 65 },
  { name: 'Union of Concerned Scientists', file: 'ucs.svg', width: 190, height: 27 },
  { name: 'Feeding America', file: 'feeding-america.svg', width: 119, height: 61 },
  { name: 'AFSCME', file: 'afscme.svg', width: 132, height: 54 },
  { name: 'New York State Nurses Association', file: 'nysna.svg', width: 139, height: 52 },
];

// Keeps the #work id: the /portfolio redirect and the 404 page link here.
export default function ClientLogos() {
  return (
    <section id="work" className={`${styles.section} ${styles.clients}`} aria-labelledby="work-heading">
      <div className="container">
        <h2 id="work-heading" className={styles.clientsHeading}>
          Organizations Tim has worked with
        </h2>
        <ul className={styles.clientList}>
          {CLIENTS.map(({ name, file, width, height }) => (
            <li key={file}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/images/clients/${file}`} alt={name} width={width} height={height} loading="lazy" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
