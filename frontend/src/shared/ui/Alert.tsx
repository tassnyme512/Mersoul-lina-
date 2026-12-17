import type { ReactNode } from 'react';
import { Icon } from '../icons/Icon';
import styles from './ui.module.css';

interface AlertProps {
  children: ReactNode;
  /** "error" (default) or "success": confirmation of a successful action. */
  tone?: 'error' | 'success';
}

/** Visible message (icon + text: meaning never relies on color alone). */
export function Alert({ children, tone = 'error' }: AlertProps) {
  const success = tone === 'success';
  return (
    <div
      role={success ? 'status' : 'alert'}
      className={`${styles.alert} ${success ? styles.alertSuccess : ''}`}
    >
      <Icon name={success ? 'check' : 'alert'} size={18} />
      <span>{children}</span>
    </div>
  );
}
