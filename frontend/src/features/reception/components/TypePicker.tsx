import type { Confidentiality, Priority, MailType } from '@/shared/constants/enums';
import { TYPE_APPEARANCE, SegmentedControl, MailTypeIcon } from '@/shared/ui';
import { Step } from './Step';
import styles from './reception.module.css';

const TYPES: MailType[] = ['LETTER', 'PARCEL', 'REGISTERED', 'GIFT', 'DOCUMENT_CONFIDENTIAL'];

/** One line under each type, to help choose. */
const HINTS: Record<MailType, string> = {
  LETTER: 'Enveloppe, facture',
  PARCEL: 'Carton, paquet',
  REGISTERED: 'Numéro de suivi obligatoire',
  GIFT: 'Fleurs, panier',
  DOCUMENT_CONFIDENTIAL: 'Sans photo ni description',
};

interface TypePickerProps {
  type: MailType | null;
  priority: Priority;
  confidentiality: Confidentiality;
  onType: (type: MailType) => void;
  onPriority: (priority: Priority) => void;
  onConfidentiality: (confidentiality: Confidentiality) => void;
}

/** Step 1: item type (REC-03), priority and confidentiality (REC-07). */
export function TypePicker({
  type,
  priority,
  confidentiality,
  onType,
  onPriority,
  onConfidentiality,
}: TypePickerProps) {
  return (
    <Step number={1} title="Quel type de courrier ?">
      <div className={styles.tiles} role="group" aria-label="Type d'envoi">
        {TYPES.map((value) => (
          <button
            key={value}
            type="button"
            className={styles.tile}
            aria-pressed={type === value}
            onClick={() => onType(value)}
          >
            <span className={styles.tileIcon}>
              <MailTypeIcon type={value} size={30} />
            </span>
            <b>{TYPE_APPEARANCE[value].shortLabel}</b>
            <small>{HINTS[value]}</small>
          </button>
        ))}
      </div>

      <div className={styles.settings}>
        <div className={styles.setting}>
          <span className={styles.legend}>Priorité</span>
          <SegmentedControl
            label="Priorité"
            value={priority}
            onChange={onPriority}
            options={[
              { value: 'NORMAL', label: 'Normale' },
              { value: 'URGENT', label: 'Urgente' },
            ]}
          />
        </div>
        <div className={styles.setting}>
          <span className={styles.legend}>Confidentialité</span>
          <SegmentedControl
            label="Confidentialité"
            // A confidential document is always confidential: it cannot be switched back to standard.
            value={type === 'DOCUMENT_CONFIDENTIAL' ? 'CONFIDENTIAL' : confidentiality}
            onChange={(value) => type !== 'DOCUMENT_CONFIDENTIAL' && onConfidentiality(value)}
            options={[
              { value: 'STANDARD', label: 'Standard' },
              { value: 'CONFIDENTIAL', label: 'Confidentiel' },
            ]}
          />
        </div>
      </div>
    </Step>
  );
}
