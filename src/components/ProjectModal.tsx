'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { urlFor } from '@/lib/sanity.image';
import type { Project } from '@/lib/sanity.queries';
import styles from '@/styles/components/ProjectModal.module.scss';

/** Class on <html> that locks page scroll while the dialog is open. See globals.scss. */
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
  // Where the current press began and ended. A press that crosses between the panel and the backdrop, in
  // either direction (selecting text, say), gets its click on the dialog, their common ancestor, and must
  // not close it.
  const pressDown = useRef<EventTarget | null>(null);
  const pressUp = useRef<EventTarget | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = `project-dialog-title-${project._id}`;

  // Opens once per mount. Cleanup never calls close(): the close event is queued, so under StrictMode's
  // effect double-run (or any re-run) it would land after the dialog reopened and unmount it. Unmounting
  // removes the dialog from the DOM, which takes it out of the top layer anyway.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const html = document.documentElement;
    // Ignore a stale close event if the dialog is open again by the time it arrives.
    const handleClose = () => {
      if (!dialog.open) onCloseRef.current();
    };
    dialog.addEventListener('close', handleClose);
    if (!dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    }
    html.classList.add(MODAL_OPEN);
    return () => {
      dialog.removeEventListener('close', handleClose);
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
      onPointerDown={(e) => {
        pressDown.current = e.target;
        pressUp.current = null;
      }}
      onPointerUp={(e) => {
        pressUp.current = e.target;
      }}
      // The dialog has no padding, so a target of the dialog itself is the backdrop. Close only when the
      // press began, ended, and clicked there.
      onClick={(e) => {
        const dialog = e.currentTarget;
        const onBackdrop = pressDown.current === dialog && pressUp.current === dialog && e.target === dialog;
        pressDown.current = null;
        pressUp.current = null;
        if (onBackdrop) close();
      }}
    >
      <div className={styles.content}>
        <div className={styles.closeBar}>
          <button ref={closeRef} type="button" className={styles.close} onClick={close}>
            Close <span aria-hidden="true">×</span>
          </button>
        </div>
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
