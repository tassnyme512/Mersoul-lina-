import { Icone } from '../icones/Icone';
import { EnTetePage } from './EnTetePage';
import { Panneau } from './Panneau';

interface EcranAVenirProps {
  titre: string;
  /** Ce que l'écran permettra de faire. */
  description: string;
  /** Tâche de la feuille de route qui le construira (docs/ROADMAP.md). */
  tache: number;
}

/** Page provisoire : la navigation fonctionne déjà, le contenu arrive avec une tâche suivante. */
export function EcranAVenir({ titre, description, tache }: EcranAVenirProps) {
  return (
    <>
      <EnTetePage titre={titre} sousTitre={description} />
      <Panneau style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 28 }}>
        <Icone nom="outils" taille={22} couleur="var(--ml-indigo)" />
        <span style={{ fontSize: 15, color: 'var(--ml-text-on-glass)' }}>
          Cet écran sera construit à la tâche {tache} de la feuille de route.
        </span>
      </Panneau>
    </>
  );
}
