import type { ReactNode } from 'react';
import { Panel } from '@/shared/ui';
import styles from './reception.module.css';

interface StepProps {
  number: number;
  title: string;
  help?: string;
  children: ReactNode;
}

/** One of the 5 reception steps: numbered badge, title, content. */
export function Step({ number, title, help, children }: StepProps) {
  return (
    <Panel aria-labelledby={`etape-${number}`}>
      <div className={styles.step}>
        <span className={styles.number}>{number}</span>
        <h2 id={`etape-${number}`}>{title}</h2>
        {help && <span className={styles.stepHelp}>{help}</span>}
      </div>
      {children}
    </Panel>
  );
}
