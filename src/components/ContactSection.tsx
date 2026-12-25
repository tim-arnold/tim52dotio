import ContactForm from './ContactForm';
import Draft from './draft/Draft';
import { contactDrawing } from './draft/drawings';
import styles from '@/styles/components/ContactSection.module.scss';

export default function ContactSection() {
  return (
    <section id="contact" className={styles.section} aria-labelledby="contact-heading">
      <div className={`container ${styles.inner}`}>
        <div className={styles.content}>
          <h2 id="contact-heading" className={styles.heading}>
            Let’s talk about your mission.
          </h2>
          <p className={styles.pitch}>
            Whether you need someone to lead your tech team, build your website, audit what you have, or figure out what
            to replace, Tim can help.
          </p>
          <p className={styles.availability}>Currently available for fractional and project work.</p>
          <p className={styles.email}>
            <a href="mailto:tim@tim52.io">tim@tim52.io</a>
          </p>
          <ContactForm />
        </div>
        <Draft drawing={contactDrawing} side="right" />
      </div>
    </section>
  );
}
