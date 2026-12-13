import type { TypeCourrier } from '../constants/enums';
import { Icone, type NomIcone } from '../icones/Icone';

/** Icône et couleur de chaque type d'envoi (maquette « Courriers »). */
export const APPARENCE_TYPE: Record<
  TypeCourrier,
  { icone: NomIcone; couleur: string; libelleCourt: string }
> = {
  LETTRE: { icone: 'lettre', couleur: '#5B5FEF', libelleCourt: 'Lettre' },
  COLIS: { icone: 'colis', couleur: '#5B5FEF', libelleCourt: 'Colis' },
  RECOMMANDE: { icone: 'recommande', couleur: '#E04848', libelleCourt: 'Recommandé' },
  CADEAU: { icone: 'cadeau', couleur: '#D68C1E', libelleCourt: 'Cadeau' },
  DOCUMENT_CONFIDENTIEL: { icone: 'cadenas', couleur: '#14142B', libelleCourt: 'Confidentiel' },
};

export function IconeTypeCourrier({ type, taille = 16 }: { type: TypeCourrier; taille?: number }) {
  const { icone, couleur } = APPARENCE_TYPE[type];
  return <Icone nom={icone} taille={taille} couleur={couleur} />;
}
