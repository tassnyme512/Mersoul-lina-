import styles from './pickups.module.css';

const STEPS = ['QR scanné', 'Identité', 'Signature'];

/** Pickup progress bar ("Scan" and "Pickup" mockups). */
export function PickupSteps({ done }: { done: number }) {
  return (
    <ol className={styles.steps} aria-label="Étapes du retrait">
      {STEPS.map((step, index) => (
        <li
          key={step}
          className={index < done ? styles.done : ''}
          aria-current={index === done ? 'step' : undefined}
        >
          {step}
        </li>
      ))}
    </ol>
  );
}
