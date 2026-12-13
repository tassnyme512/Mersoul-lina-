import styles from './ui.module.css';

interface LogoProps {
  /** clair : pastille blanche (sur fond sombre) · indigo : pastille indigo (barre de navigation). */
  variante?: 'clair' | 'indigo';
  taille?: number;
  /** Taille du nom à côté du logo (0 pour ne pas l'afficher). */
  tailleNom?: number;
}

/**
 * Logo Mersoul'lina (DESIGN.md §7) : une enveloppe dont le rabat dessine un M,
 * et un point lavande « un courrier pour nous ». Le point et le rabat s'animent lentement.
 */
export function Logo({ variante = 'indigo', taille = 36, tailleNom = 20 }: LogoProps) {
  const clair = variante === 'clair';
  const trait = clair ? '#14142B' : '#FFFFFF';
  return (
    <span className={styles.logo}>
      <span
        className={styles.logoPastille}
        style={{
          width: taille,
          height: taille,
          background: clair ? '#FFFFFF' : 'var(--ml-indigo)',
        }}
      >
        <svg
          width={taille * 0.72}
          height={taille * 0.72}
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
        >
          <rect x="4" y="10" width="24" height="17" rx="3.5" stroke={trait} strokeWidth="2.4" />
          <path
            className={styles.logoRabat}
            d="M4.8 11.5 L11 19.5 L16 13.5 L21 19.5 L27.2 11.5"
            stroke="#A9ABFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            className={styles.logoPoint}
            cx="25.5"
            cy="7"
            r="3.6"
            fill="#A9ABFF"
            stroke={clair ? '#FFFFFF' : '#14142B'}
            strokeWidth="1.6"
          />
        </svg>
      </span>
      {tailleNom > 0 && (
        <span className={styles.logoNom} style={{ fontSize: tailleNom }}>
          Mersoul&apos;lina
        </span>
      )}
    </span>
  );
}
