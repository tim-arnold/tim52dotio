import SocialLinks from '@/components/SocialLinks';
import styles from '@/styles/components/Footer.module.scss';

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <p>© {new Date().getFullYear()} Tim Arnold</p>
        <SocialLinks className={styles.social} />
      </div>
    </footer>
  );
}
