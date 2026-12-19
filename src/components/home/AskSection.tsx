import AskAI from '@/components/AskAI';
import Draft from '@/components/draft/Draft';
import { chatDrawing } from '@/components/draft/drawings';
import styles from '@/styles/components/home.module.scss';

export default function AskSection() {
  return (
    <section id="ask" className={styles.section} aria-labelledby="ask-heading">
      <div className={`container ${styles.split} ${styles.reverse}`}>
        <div className={styles.askColumn}>
          <h2 id="ask-heading" className={styles.sectionHeading}>
            Ask about working with me
          </h2>
          <p className={styles.sectionLead}>
            Curious how a fractional engagement works, or whether I&apos;ve done something like your project before? Ask.
          </p>
          <AskAI />
          <p className={styles.privacy}>
            Nothing you type here is stored, and you&apos;re anonymous. Questions are answered by Anthropic&apos;s
            Claude API under their{' '}
            <a href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noopener noreferrer">
              privacy policy<span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        </div>
        <Draft drawing={chatDrawing} side="left" />
      </div>
    </section>
  );
}
