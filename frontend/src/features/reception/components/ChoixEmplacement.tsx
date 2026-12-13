import type { Emplacement } from '@/services/referentielsService';
import { Icone } from '@/shared/icones/Icone';
import { Etape } from './Etape';
import styles from './reception.module.css';

interface ChoixEmplacementProps {
  emplacements: Emplacement[];
  emplacementId: string | null;
  onChange: (id: string) => void;
}

/** L'emplacement suggéré : celui qui a proportionnellement le plus de place libre. */
export function emplacementSuggere(emplacements: Emplacement[]): Emplacement | null {
  const disponibles = emplacements.filter((e) => e.occupation < e.capacite);
  if (disponibles.length === 0) return null;
  return disponibles.reduce((meilleur, e) =>
    e.occupation / e.capacite < meilleur.occupation / meilleur.capacite ? e : meilleur,
  );
}

/** Étape 5 : emplacement de rangement, avec le remplissage de chacun (REC-08). */
export function ChoixEmplacement({ emplacements, emplacementId, onChange }: ChoixEmplacementProps) {
  const suggestion = emplacementSuggere(emplacements);

  return (
    <Etape numero={5} titre="Où le ranger ?">
      <div className={styles.emplacements} role="group" aria-label="Emplacement">
        {emplacements.map((emplacement) => {
          const plein = emplacement.occupation >= emplacement.capacite;
          const taux = Math.min(100, (emplacement.occupation / emplacement.capacite) * 100);
          return (
            <button
              key={emplacement.id}
              type="button"
              className={styles.emplacement}
              aria-pressed={emplacementId === emplacement.id}
              disabled={plein}
              title={`${emplacement.libelle}${plein ? ' (plein)' : ''}`}
              onClick={() => onChange(emplacement.id)}
            >
              <span className={styles.emplacementTete}>
                {emplacement.code}
                <small>
                  {emplacement.occupation}/{emplacement.capacite}
                </small>
              </span>
              <span className={styles.jauge}>
                <i style={{ width: `${taux}%` }} />
              </span>
            </button>
          );
        })}
      </div>
      {suggestion && (
        <div className={styles.note}>
          <Icone nom="etoile" taille={15} couleur="var(--ml-indigo)" />
          {suggestion.code} suggéré : c&apos;est l&apos;emplacement qui a le plus de place libre.
        </div>
      )}
    </Etape>
  );
}
