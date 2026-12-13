import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icone, type NomIcone } from '../icones/Icone';
import styles from './ui.module.css';

interface ChampProps extends InputHTMLAttributes<HTMLInputElement> {
  libelle: string;
  icone?: NomIcone;
  /** Élément affiché à droite du libellé (ex. lien « Oublié ? »). */
  aDroite?: ReactNode;
  /** Élément affiché à droite dans le champ (ex. bouton afficher le mot de passe). */
  suffixe?: ReactNode;
  erreur?: string;
}

/** Champ de saisie de 52 px avec libellé au-dessus et icône facultative (DESIGN.md §4). */
export function Champ({
  libelle,
  icone,
  aDroite,
  suffixe,
  erreur,
  className = '',
  ...props
}: ChampProps) {
  const id = useId();
  const idErreur = `${id}-erreur`;
  return (
    <div className={styles.champ}>
      <div className={styles.libelle}>
        <label htmlFor={id}>{libelle}</label>
        {aDroite}
      </div>
      <div className={styles.saisie}>
        {icone && <Icone nom={icone} taille={18} couleur="var(--ml-text-secondary)" />}
        <input
          id={id}
          className={[
            styles.input,
            icone ? styles.avecIcone : '',
            suffixe ? styles.avecSuffixe : '',
            className,
          ]
            .filter(Boolean)
            .join(' ')}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? idErreur : undefined}
          {...props}
        />
        {suffixe}
      </div>
      {erreur && (
        <div id={idErreur} className={styles.erreurChamp}>
          {erreur}
        </div>
      )}
    </div>
  );
}
