'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Wordmark from './Wordmark';
import styles from '@/styles/components/Navigation.module.scss';

export const NAV_LINKS = [
  // The home page's work section; never marked current, since no pathname matches a hash link.
  { href: '/#work', label: 'Work' },
  { href: '/services', label: 'Services' },
] as const;

function NavItem({
  href,
  label,
  current,
  onNavigate,
}: {
  href: string;
  label: string;
  current: boolean;
  onNavigate?: () => void;
}) {
  const shared = {
    className: styles.link,
    'aria-current': current ? ('page' as const) : undefined,
    onClick: onNavigate,
  };
  return href.startsWith('#') ? (
    <a href={href} {...shared}>
      {label}
    </a>
  ) : (
    <Link href={href} {...shared}>
      {label}
    </Link>
  );
}

export default function Navigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('menu-open', open);
    if (!open) return;

    panelRef.current?.querySelector<HTMLElement>('a')?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current || !toggleRef.current) return;
      const focusables = [toggleRef.current, ...panelRef.current.querySelectorAll<HTMLElement>('a')];
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.documentElement.classList.remove('menu-open');
    };
  }, [open]);

  return (
    <header data-site-header="" className={`${styles.header} ${scrolled ? styles.scrolled : ''}`}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <nav className={styles.nav} aria-label="Main navigation">
        <Wordmark />

        <ul className={styles.links}>
          {NAV_LINKS.map((item) => (
            <li key={item.href}>
              <NavItem href={item.href} label={item.label} current={pathname === item.href} />
            </li>
          ))}
        </ul>

        <button
          ref={toggleRef}
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          <span className={styles.bar} aria-hidden="true" />
          <span className={styles.bar} aria-hidden="true" />
          <span className={styles.bar} aria-hidden="true" />
        </button>

        <div id="mobile-menu" ref={panelRef} className={styles.panel} hidden={!open}>
          <ul>
            {NAV_LINKS.map((item) => (
              <li key={item.href}>
                <NavItem
                  href={item.href}
                  label={item.label}
                  current={pathname === item.href}
                  onNavigate={() => setOpen(false)}
                />
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  );
}
