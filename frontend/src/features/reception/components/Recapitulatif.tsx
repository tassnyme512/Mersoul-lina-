import { Icone } from '@/shared/icones/Icone';
import styles from './reception.module.css';

export interface LigneRecap {
  libelle: string;
  valeur: string;
}

interface RecapitulatifProps {
  codeSite: string;
  lignes: LigneRecap[];
  pret: boolean;
  /** Ce qu'il reste à remplir avant de pouvoir valider (affiché comme une indication, pas une erreur). */
  manquant: string | null;
  enCours: string | null;
  erreur: string | null;
  aide: string;
  onValider: () => void;
}

/** Colonne de droite : ce qui sera enregistré, et le bouton « Valider et notifier ». */
export function Recapitulatif({
  codeSite,
  lignes,
  pret,
  manquant,
  enCours,
  erreur,
  aide,
  onValider,
}: RecapitulatifProps) {
  const maintenant = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date());
  return (
    <aside className={styles.recap} aria-label="Récapitulatif">
      <div>
        <div className={styles.recapEtiquette}>Numéro attribué à la validation</div>
        <div className={`${styles.recapNumero} ${styles.provisoire}`}>{codeSite}-AAAAMMJJ-NNNN</div>
        <div className={styles.recapEtiquette}>{maintenant} · horodaté automatiquement</div>
      </div>

      <div className={styles.recapLignes}>
        {lignes.map((ligne) => (
          <div key={ligne.libelle} className={styles.recapLigne}>
            <span>{ligne.libelle}</span>
            <span>{ligne.valeur}</span>
          </div>
        ))}
      </div>

      {erreur && (
        <div role="alert" className={styles.recapErreur}>
          {erreur}
        </div>
      )}

      {manquant && !erreur && <div className={styles.recapEtiquette}>{manquant}</div>}

      <button
        type="button"
        className={styles.recapBouton}
        disabled={!pret || enCours !== null}
        onClick={onValider}
      >
        <Icone nom="envoyer" />
        {enCours ?? 'Valider et notifier'}
      </button>

      <div className={styles.recapAide}>
        <Icone nom="email" taille={16} />
        <span>{aide}</span>
      </div>
    </aside>
  );
}
