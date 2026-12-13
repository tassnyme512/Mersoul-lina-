import type { Confidentialite, Priorite, TypeCourrier } from '@/shared/constants/enums';
import { APPARENCE_TYPE, ControleSegmente, IconeTypeCourrier } from '@/shared/ui';
import { Etape } from './Etape';
import styles from './reception.module.css';

const TYPES: TypeCourrier[] = ['LETTRE', 'COLIS', 'RECOMMANDE', 'CADEAU', 'DOCUMENT_CONFIDENTIEL'];

interface ChoixTypeProps {
  type: TypeCourrier | null;
  priorite: Priorite;
  confidentialite: Confidentialite;
  onType: (type: TypeCourrier) => void;
  onPriorite: (priorite: Priorite) => void;
  onConfidentialite: (confidentialite: Confidentialite) => void;
}

/** Étape 1 : type d'envoi (REC-03), priorité et confidentialité (REC-07). */
export function ChoixType({
  type,
  priorite,
  confidentialite,
  onType,
  onPriorite,
  onConfidentialite,
}: ChoixTypeProps) {
  return (
    <Etape numero={1} titre="Quel type d'envoi ?">
      <div className={styles.tuiles} role="group" aria-label="Type d'envoi">
        {TYPES.map((valeur) => (
          <button
            key={valeur}
            type="button"
            className={styles.tuile}
            aria-pressed={type === valeur}
            onClick={() => onType(valeur)}
          >
            <span className={styles.tuileIcone}>
              <IconeTypeCourrier type={valeur} taille={24} />
            </span>
            {APPARENCE_TYPE[valeur].libelleCourt}
          </button>
        ))}
      </div>

      <div className={styles.reglages}>
        <div className={styles.reglage}>
          <span className={styles.legende}>Priorité</span>
          <ControleSegmente
            libelle="Priorité"
            valeur={priorite}
            onChange={onPriorite}
            options={[
              { valeur: 'NORMALE', libelle: 'Normale' },
              { valeur: 'URGENTE', libelle: 'Urgente' },
            ]}
          />
        </div>
        <div className={styles.reglage}>
          <span className={styles.legende}>Confidentialité</span>
          <ControleSegmente
            libelle="Confidentialité"
            // Un document confidentiel est toujours confidentiel : on ne peut pas le repasser en standard.
            valeur={type === 'DOCUMENT_CONFIDENTIEL' ? 'CONFIDENTIEL' : confidentialite}
            onChange={(valeur) => type !== 'DOCUMENT_CONFIDENTIEL' && onConfidentialite(valeur)}
            options={[
              { valeur: 'STANDARD', libelle: 'Standard' },
              { valeur: 'CONFIDENTIEL', libelle: 'Confidentiel' },
            ]}
          />
        </div>
      </div>
    </Etape>
  );
}
