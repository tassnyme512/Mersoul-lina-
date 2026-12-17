import styles from './ui.module.css';

interface StepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Text after the number (e.g. "jours"). */
  unit?: string;
  /** Read by screen readers (e.g. "Capacité de A1"). */
  label: string;
  size?: 'normal' | 'small';
}

/** − value + : reminder delays, location capacity. */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 999,
  unit,
  label,
  size = 'normal',
}: StepperProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`${styles.stepper} ${size === 'small' ? styles.stepperSmall : ''}`}
    >
      <button
        type="button"
        aria-label="Diminuer"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <output aria-live="polite">
        {value}
        {unit && ` ${unit}`}
      </output>
      <button
        type="button"
        aria-label="Augmenter"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  );
}
