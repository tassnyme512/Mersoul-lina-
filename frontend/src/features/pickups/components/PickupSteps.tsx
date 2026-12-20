import { Icon } from '@/shared/icons/Icon';
import styles from './pickups.module.css';

import type { ModuleColor } from '@/features/navigation/menus';

/** The 5 steps of a pickup, one action per screen, each with a color of the logo (as the reception). */
export const PICKUP_STEPS: { label: string; color: ModuleColor }[] = [
  { label: 'Scan', color: 'blue' },
  { label: 'Identité', color: 'yellow' },
  { label: 'Remise', color: 'green' },
  { label: 'Signature', color: 'pink' },
  { label: 'Confirmation', color: 'blue' },
];

/** CSS variable of the color of a step (1 to 5), for the numbered block of the screen. */
export function stepColor(number: number) {
  return `var(--sv-${PICKUP_STEPS[number - 1].color})`;
}

/** Pickup progress bar: numbered dots, a check mark on the steps already done. */
export function PickupSteps({ current }: { current: number }) {
  return (
    <ol className={styles.steps} aria-label="Étapes du retrait">
      {PICKUP_STEPS.map(({ label, color }, index) => {
        const number = index + 1;
        const state = number < current ? 'done' : number === current ? 'current' : 'todo';
        return (
          <li
            key={label}
            data-state={state}
            aria-current={state === 'current' ? 'step' : undefined}
            style={{ ['--step-color' as string]: `var(--sv-${color})` }}
          >
            <span className={styles.stepDot}>
              {state === 'done' ? <Icon name="check" size={14} thickness={2.6} /> : number}
            </span>
            <span className={styles.stepName}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
