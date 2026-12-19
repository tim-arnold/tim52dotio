import styles from '@/styles/components/Footer.module.scss';

const SOCIAL = [
  { href: 'https://www.linkedin.com/in/timarnold/', label: 'LinkedIn' },
  { href: 'https://bsky.app/profile/tim52.bsky.social', label: 'Bluesky' },
  { href: 'https://instagram.com/tim52pics/', label: 'Instagram' },
];

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <p>© {new Date().getFullYear()} Tim Arnold</p>
        <ul className={styles.social}>
          {SOCIAL.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${item.label} (opens in a new tab)`}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
