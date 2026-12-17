'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon, type IconName } from '../icons/Icon';
import styles from './ui.module.css';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** Buttons at the bottom right (Cancel + main action). */
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * Dialog window ("Dialogs" mockup): white panel, icon, title, close cross.
 * Uses the native <dialog> element: focus stays inside and Escape closes it.
 */
export function Modal({ open, onClose, title, subtitle, icon, actions, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className={styles.modal}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A click on the dark backdrop (outside the panel) closes the window.
      onMouseDown={(e) => e.target === dialog.current && onClose()}
    >
      {open && (
        <div className={styles.modalBody}>
          <div className={styles.modalHeader}>
            {icon && (
              <span className={styles.modalIcon}>
                <Icon name={icon} size={20} />
              </span>
            )}
            <div className={styles.modalTitles}>
              <h2 id={titleId}>{title}</h2>
              {subtitle && <p>{subtitle}</p>}
            </div>
            <button
              type="button"
              className={styles.modalClose}
              aria-label="Fermer"
              onClick={onClose}
            >
              <Icon name="cross" size={18} />
            </button>
          </div>
          {children}
          {actions && <div className={styles.modalActions}>{actions}</div>}
        </div>
      )}
    </dialog>
  );
}
