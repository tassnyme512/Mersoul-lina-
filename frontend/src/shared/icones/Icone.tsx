/**
 * Jeu d'icônes maison (DESIGN.md §4) : trait de 1.8 px, 24 px, bouts arrondis.
 * Ajouter une icône = ajouter son tracé SVG dans TRACES.
 */
const TRACES = {
  flecheDroite: <path d="M5 12h14M13 6l6 6-6 6" />,
  cadenas: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>
  ),
  email: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M4 7l8 6 8-6" />
    </>
  ),
  cloche: <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15zM10 20a2 2 0 004 0" />,
  deconnexion: <path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 16l-4-4 4-4M6 12h10" />,
  oeil: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  oeilBarre: (
    <path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0112 6c6.5 0 10 6 10 6a17 17 0 01-3.2 3.9M6.5 7.6A16.6 16.6 0 002 12s3.5 6 10 6a9.6 9.6 0 004.4-1M9.9 9.9a3 3 0 004.2 4.2" />
  ),
  alerte: (
    <path d="M12 8v5M12 16.5v.5M10.3 3.9L2.6 17.3A2 2 0 004.3 20h15.4a2 2 0 001.7-2.7L13.7 3.9a2 2 0 00-3.4 0z" />
  ),
  outils: (
    <path d="M14.7 6.3a4 4 0 00-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 005.4-5.4l-2.5 2.5-2.6-.6-.6-2.6z" />
  ),
} as const;

export type NomIcone = keyof typeof TRACES;

interface IconeProps {
  nom: NomIcone;
  taille?: number;
  couleur?: string;
  epaisseur?: number;
}

export function Icone({ nom, taille = 18, couleur = 'currentColor', epaisseur = 1.8 }: IconeProps) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke={couleur}
      strokeWidth={epaisseur}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: 'none' }}
    >
      {TRACES[nom]}
    </svg>
  );
}
