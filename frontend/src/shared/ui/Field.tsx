import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from '../icons/Icon';
import styles from './ui.module.css';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: IconName;
  /** Element shown to the right of the label (e.g. "Oublié ?" link). */
  right?: ReactNode;
  /** Element shown on the right inside the field (e.g. show password button). */
  suffix?: ReactNode;
  error?: string;
}

/** 52 px input with the label above and an optional icon (DESIGN.md §4). */
export function Field({ label, icon, right, suffix, error, className = '', ...props }: FieldProps) {
  const id = useId();
  const errorId = `${id}-erreur`;
  return (
    <div className={styles.field}>
      <div className={styles.label}>
        <label htmlFor={id}>{label}</label>
        {right}
      </div>
      <div className={styles.inputWrap}>
        {icon && <Icon name={icon} size={18} color="var(--ml-text-secondary)" />}
        <input
          id={id}
          className={[
            styles.input,
            icon ? styles.withIcon : '',
            suffix ? styles.withSuffix : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          {...props}
        />
        {suffix}
      </div>
      {error && (
        <div id={errorId} className={styles.fieldError}>
          {error}
        </div>
      )}
    </div>
  );
}
