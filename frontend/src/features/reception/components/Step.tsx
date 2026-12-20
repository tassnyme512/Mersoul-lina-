import type { ReactNode } from 'react';
import { STEPS } from './steps';
import styles from './reception.module.css';

interface StepProps {
  /** 1 to 5. */
  number: number;
  /** The question of the step, e.g. "Quel type de courrier ?". */
  title: string;
  help?: string;
  children: ReactNode;
}

/** The step shown on screen: numbered block in the step color, question, content. */
export function Step({ number, title, help, children }: StepProps) {
  const { label, color } = STEPS[number - 1];
  return (
    <section
      className={styles.stepBody}
      aria-labelledby={`etape-${number}`}
      style={{ ['--step-color' as string]: `var(--sv-${color})` }}
    >
      <div className={styles.step}>
        <span className={styles.number}>{number}</span>
        <div>
          <span className={styles.stepLabel}>{label}</span>
          <h2 id={`etape-${number}`}>{title}</h2>
        </div>
        {help && <span className={styles.stepHelp}>{help}</span>}
      </div>
      {children}
    </section>
  );
}
