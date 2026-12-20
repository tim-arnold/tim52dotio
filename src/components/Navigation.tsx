'use client';

import { useEffect, useState } from 'react';
import SocialLinks from './SocialLinks';
import Wordmark from './Wordmark';
import styles from '@/styles/components/Navigation.module.scss';

/** Site header: skip link, wordmark (home), and the social profile links. No page links. */
export default function Navigation() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header data-site-header="" className={`${styles.header} ${scrolled ? styles.scrolled : ''}`}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className={styles.bar}>
        <Wordmark />
        <nav aria-label="Social">
          <SocialLinks className={styles.social} />
        </nav>
      </div>
    </header>
  );
}
