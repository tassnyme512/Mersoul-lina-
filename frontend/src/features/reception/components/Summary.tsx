import type { ModuleColor } from '@/features/navigation/menus';
import { Icon } from '@/shared/icons/Icon';
import { LogoBlocks } from '@/shared/ui';
import styles from './reception.module.css';

export interface SummaryRow {
  label: string;
  value: string;
  /** Color of the step that fills this row. */
  color: ModuleColor;
}

interface SummaryProps {
  siteCode: string;
  rows: SummaryRow[];
  ready: boolean;
  /** Last step: the "Valider et notifier" button is shown. */
  final: boolean;
  /** What is left to fill in before validating (shown as a hint, not an error). */
  missing: string | null;
  inProgress: string | null;
  error: string | null;
  help: string;
  onValidate: () => void;
}

/** Right column: what will be recorded, filled in step by step, and the "Valider et notifier" button. */
export function Summary({
  siteCode,
  rows,
  ready,
  final,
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
      <span className={styles.recapBlocks}>
        <LogoBlocks size={12} />
      </span>
      <div>
        <div className={styles.summaryLabel}>Numéro attribué à la validation</div>
        <div className={`${styles.summaryNumber} ${styles.provisional}`}>
          {siteCode}-AAAAMMJJ-NNNN
        </div>
        <div className={styles.summaryLabel}>{now} · horodaté automatiquement</div>
      </div>

      <div className={styles.summaryRows}>
        {rows.map((row) => (
          <div
            key={row.label}
            className={styles.summaryRow}
            data-empty={row.value === '—' || undefined}
          >
            <i style={{ background: `var(--sv-${row.color})` }} />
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

      {final ? (
        <>
          {missing && !error && <div className={styles.summaryLabel}>{missing}</div>}
          <button
            type="button"
            className={styles.summaryButton}
            disabled={!ready || inProgress !== null}
            onClick={onValidate}
          >
            <Icon name="check" thickness={2.4} />
            {inProgress ?? 'Valider et notifier'}
          </button>
        </>
      ) : (
        <div className={styles.summaryLabel}>La validation se fait à la dernière étape.</div>
      )}
      <div className={styles.summaryHelp}>
        <Icon name="email" size={16} />
        <span>{help}</span>
      </div>
    </aside>
  );
}
