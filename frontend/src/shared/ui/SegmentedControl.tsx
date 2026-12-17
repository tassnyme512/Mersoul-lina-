import styles from './ui.module.css';

export interface OptionSegment<V extends string> {
  value: V;
  label: string;
  /** Option that is visible but cannot be chosen (e.g. "Un mandataire" for a confidential document). */
  disabled?: boolean;
}

interface SegmentedControlProps<V extends string> {
  options: OptionSegment<V>[];
  value: V;
  onChange: (value: V) => void;
  /** Description read by screen readers (e.g. "Site"). */
  label: string;
}

/** Segmented control: 7 days / 30 days, Normal / Urgent, site choice… (DESIGN.md §4). */
export function SegmentedControl<V extends string>({
  options,
  value,
  onChange,
  label,
}: SegmentedControlProps<V>) {
  return (
    <div role="group" aria-label={label} className={styles.segmented}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.segment}
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
