import type { Transporteur } from '@/services/referentielsService';
import { Champ, Puce } from '@/shared/ui';
import { Etape } from './Etape';
import styles from './reception.module.css';

/** « Déposé à la main » : pas de transporteur. */
export const DEPOSE_A_LA_MAIN = 'main';

interface ChoixTransporteurProps {
  transporteurs: Transporteur[];
  transporteurId: string | null;
  numeroTracking: string;
  suiviObligatoire: boolean;
  expediteur: string;
  description: string;
  confidentiel: boolean;
  onTransporteur: (id: string) => void;
  onNumeroTracking: (numero: string) => void;
  onExpediteur: (expediteur: string) => void;
  onDescription: (description: string) => void;
}

/** Étape 2 : transporteur et numéro de suivi (REC-04). */
export function ChoixTransporteur({
  transporteurs,
  transporteurId,
  numeroTracking,
  suiviObligatoire,
  expediteur,
  description,
  confidentiel,
  onTransporteur,
  onNumeroTracking,
  onExpediteur,
  onDescription,
}: ChoixTransporteurProps) {
  return (
    <Etape numero={2} titre="Transporteur et expéditeur">
      <div className={styles.puces} role="group" aria-label="Transporteur">
        {transporteurs.map((transporteur) => (
          <Puce
            key={transporteur.id}
            actif={transporteurId === transporteur.id}
            onClick={() => onTransporteur(transporteur.id)}
          >
            {transporteur.nom}
          </Puce>
        ))}
        <Puce
          actif={transporteurId === DEPOSE_A_LA_MAIN}
          onClick={() => onTransporteur(DEPOSE_A_LA_MAIN)}
        >
          Déposé à la main
        </Puce>
      </div>
      <div className={styles.ligneChamp}>
        <Champ
          libelle={
            suiviObligatoire
              ? 'Numéro de suivi (obligatoire pour un recommandé)'
              : 'Numéro de suivi'
          }
          icone="scan"
          value={numeroTracking}
          onChange={(e) => onNumeroTracking(e.target.value)}
          placeholder="Saisir ou scanner le code-barres"
          // Une douchette code-barres se comporte comme un clavier : elle « tape » le numéro dans ce champ.
          autoComplete="off"
        />
      </div>
      <div className={styles.ligneChamp}>
        <Champ
          libelle="Expéditeur (facultatif)"
          value={expediteur}
          onChange={(e) => onExpediteur(e.target.value)}
          placeholder="Ex. : Ministère des Finances"
          maxLength={150}
        />
        {/* Un document confidentiel n'a jamais de description (règle de confidentialité). */}
        {!confidentiel && (
          <Champ
            libelle="Description (facultatif)"
            value={description}
            onChange={(e) => onDescription(e.target.value)}
            placeholder="Ex. : carton moyen, fragile"
            maxLength={500}
          />
        )}
      </div>
    </Etape>
  );
}
