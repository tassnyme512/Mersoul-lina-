import { Icon } from '@/shared/icons/Icon';
import styles from './reception.module.css';

export interface SummaryRow {
  label: string;
  value: string;
}

interface SummaryProps {
  siteCode: string;
  rows: SummaryRow[];
  ready: boolean;
  /** What is left to fill in before validating (shown as a hint, not an error). */
  missing: string | null;
  inProgress: string | null;
  error: string | null;
  help: string;
  onValidate: () => void;
}

/** Right column: what will be recorded, and the "Valider et notifier" button. */
export function Summary({
  siteCode,
  rows,
  ready,
  missing,
  inProgress,
  error,
  help,
  onValidate,
}: SummaryProps) {
  const now = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
  return (
    <aside className={styles.recap} aria-label="Récapitulatif">
      <div>
        <div className={styles.summaryLabel}>Numéro attribué à la validation</div>
        <div className={`${styles.summaryNumber} ${styles.provisional}`}>
          {siteCode}-AAAAMMJJ-NNNN
        </div>
        <div className={styles.summaryLabel}>{now} · horodaté automatiquement</div>
      </div>

      <div className={styles.summaryRows}>
        {rows.map((row) => (
          <div key={row.label} className={styles.summaryRow}>
            <span>{row.label}</span>
            <span>{row.value}</span>
          </div>
        ))}
      </div>

      {error && (
        <div role="alert" className={styles.summaryError}>
          {error}
        </div>
      )}

      {missing && !error && <div className={styles.summaryLabel}>{missing}</div>}

      <button
        type="button"
        className={styles.summaryButton}
        disabled={!ready || inProgress !== null}
        onClick={onValidate}
      >
        <Icon name="send" />
        {inProgress ?? 'Valider et notifier'}
      </button>

      <div className={styles.summaryHelp}>
        <Icon name="email" size={16} />
        <span>{help}</span>
      </div>
    </aside>
  );
}
