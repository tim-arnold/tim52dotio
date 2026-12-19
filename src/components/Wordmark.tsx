import Link from 'next/link';
import styles from '@/styles/components/Wordmark.module.scss';

export default function Wordmark({ className }: { className?: string }) {
  return (
    <Link href="/" className={`${styles.wordmark} ${className ?? ''}`.trim()} aria-label="tim52, home">
      <span className={styles.name} aria-hidden="true">tim</span>
      <span className={styles.number} aria-hidden="true">52</span>
    </Link>
  );
}
