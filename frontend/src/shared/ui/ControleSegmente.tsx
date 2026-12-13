import styles from './ui.module.css';

export interface OptionSegment<V extends string> {
  valeur: V;
  libelle: string;
  /** Option visible mais impossible à choisir (ex. « Un mandataire » pour un document confidentiel). */
  desactive?: boolean;
}

interface ControleSegmenteProps<V extends string> {
  options: OptionSegment<V>[];
  valeur: V;
  onChange: (valeur: V) => void;
  /** Description lue par les lecteurs d'écran (ex. « Site »). */
  libelle: string;
}

/** Contrôle segmenté : 7 jours / 30 jours, Normale / Urgente, choix du site… (DESIGN.md §4). */
export function ControleSegmente<V extends string>({
  options,
  valeur,
  onChange,
  libelle,
}: ControleSegmenteProps<V>) {
  return (
    <div role="group" aria-label={libelle} className={styles.segmente}>
      {options.map((option) => (
        <button
          key={option.valeur}
          type="button"
          className={styles.segment}
          aria-pressed={option.valeur === valeur}
          disabled={option.desactive}
          onClick={() => onChange(option.valeur)}
        >
          {option.libelle}
        </button>
      ))}
    </div>
  );
}
