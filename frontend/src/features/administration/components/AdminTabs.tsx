'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './administration.module.css';

const TABS = [
  { label: 'Équipe', path: '/administration' },
  { label: 'Sites et délais', path: '/administration/sites' },
  { label: 'Emplacements et transporteurs', path: '/administration/references' },
  { label: 'Incidents', path: '/administration/incidents' },
  { label: "Journal d'audit", path: '/administration/audit-log' },
] as const;

/** Tabs of the administration area (super administrator). */
export function AdminTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className={styles.tabs}>
      {TABS.map((tab) => (
        <Link
          key={tab.path}
          href={tab.path}
          className={styles.tab}
          aria-current={pathname === tab.path ? 'page' : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
