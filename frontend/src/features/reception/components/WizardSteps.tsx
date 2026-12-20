import { Icon } from '@/shared/icons/Icon';
import { STEPS } from './steps';
import styles from './reception.module.css';

interface WizardStepsProps {
  /** Index of the current step (0 to 4). */
  current: number;
  /** What was chosen at each step, shown under its name once done. */
  values: string[];
  /** Highest step that can be opened (the previous ones are filled in). */
  reachable: number;
  onOpen: (index: number) => void;
}

/** Progress bar of the reception: done steps show a check mark and what was chosen. */
export function WizardSteps({ current, values, reachable, onOpen }: WizardStepsProps) {
  return (
    <ol className={styles.wizard} aria-label="Étapes de l'enregistrement">
      {STEPS.map((step, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'todo';
        return (
          <li key={step.label} style={{ ['--step-color' as string]: `var(--sv-${step.color})` }}>
            <button
              type="button"
              className={styles.wizardStep}
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
              disabled={index > reachable}
              onClick={() => onOpen(index)}
            >
              <span className={styles.wizardBadge}>
                {state === 'done' ? <Icon name="check" size={18} thickness={2.6} /> : index + 1}
              </span>
              <span className={styles.wizardText}>
                <b>{step.label}</b>
                <small>
                  {state === 'done' ? values[index] : state === 'current' ? 'En cours' : 'À faire'}
                </small>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
