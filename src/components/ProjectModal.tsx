'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { urlFor } from '@/lib/sanity.image';
import type { Project } from '@/lib/sanity.queries';
import styles from '@/styles/components/ProjectModal.module.scss';

/** Class on <html> that locks page scroll while the dialog is open (like the mobile menu's `menu-open`). */
export const MODAL_OPEN = 'modal-open';

export function modalScreenshotUrl(project: Project): string {
  return urlFor(project.screenshot).width(1600).format('webp').url();
}

/**
 * A project's larger view, in a native modal <dialog>. Mounted only while open. Every way out (Close,
 * Escape, a backdrop click) goes through `dialog.close()`, whose `close` event calls `onClose`; the
 * parent then unmounts this and returns focus to the card that opened it.
 */
export default function ProjectModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = `project-dialog-title-${project._id}`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const html = document.documentElement;
    const handleClose = () => onCloseRef.current();
    dialog.addEventListener('close', handleClose);
    if (!dialog.open) dialog.showModal();
    html.classList.add(MODAL_OPEN);
    closeRef.current?.focus();
    return () => {
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) dialog.close();
      html.classList.remove(MODAL_OPEN);
    };
  }, []);

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
        }
      }}
      // The dialog has no padding, so a click whose target is the dialog itself landed on the backdrop.
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className={styles.content}>
        <button ref={closeRef} type="button" className={styles.close} onClick={close}>
          Close <span aria-hidden="true">×</span>
        </button>
        <div className={styles.media}>
          <Image
            src={modalScreenshotUrl(project)}
            alt={project.screenshot.alt || ''}
            width={1600}
            height={900}
            unoptimized
            className={styles.image}
            style={{ objectPosition: project.screenshotPosition || 'top center' }}
          />
        </div>
        <div className={styles.body}>
          <p className={styles.meta}>
            {project.company} · {project.role.join(', ')}
          </p>
          <h2 id={titleId} className={styles.title}>
            {project.title}
          </h2>
          <p className={styles.description}>{project.description}</p>
          <ul className={styles.tech} aria-label="Technology">
            {project.tech.map((tech) => (
              <li key={tech}>{tech}</li>
            ))}
          </ul>
          <a href={project.url} target="_blank" rel="noopener noreferrer" className="button">
            Visit site <span aria-hidden="true">↗</span>
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
      </div>
    </dialog>
  );
}
