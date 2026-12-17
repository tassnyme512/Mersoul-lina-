import type { ReactNode } from 'react';
import styles from './ui.module.css';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Primary action, always at the top right (DESIGN.md §5). */
  actions?: ReactNode;
}

/** Page title (40 px) + subtitle + primary action on the right. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.headerTitles}>
        <h1 className={styles.pageTitle}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {actions && <div className={styles.headerActions}>{actions}</div>}
    </div>
  );
}
