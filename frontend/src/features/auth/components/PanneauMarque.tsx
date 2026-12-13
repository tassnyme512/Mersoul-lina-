import { Logo, Panneau } from '@/shared/ui';
import styles from './connexion.module.css';

const ETAPES = [
  { libelle: 'Reçu', couleur: '#A9ABFF', delai: 300 },
  { libelle: 'Notifié', couleur: '#5B5FEF', delai: 550 },
  { libelle: 'Remis', couleur: '#2E8B57', delai: 800 },
];

/** Panneau sombre de gauche : logo, slogan, parcours d'un courrier, sites et illustration. */
export function PanneauMarque() {
  return (
    <Panneau sombre className={styles.marque}>
      <Logo variante="clair" taille={46} tailleNom={24} />

      <div className={styles.slogan}>
        <h1>
          Chaque colis,
          <br />
          de l&apos;accueil
          <br />à la signature.
        </h1>
        <p>Le bureau d&apos;ordre de Startup Village, Tunis et La Charguia.</p>
        <div className={styles.parcours} aria-label="Parcours d'un courrier : reçu, notifié, remis">
          {ETAPES.map((etape, index) => (
            <span key={etape.libelle} style={{ display: 'contents' }}>
              {index > 0 && <span className={styles.liaison} aria-hidden="true" />}
              <span className={styles.etape} style={{ animationDelay: `${etape.delai}ms` }}>
                <i style={{ background: etape.couleur }} />
                {etape.libelle}
              </span>
            </span>
          ))}
        </div>
      </div>

      <div className={styles.pied}>
        <div className={styles.sites}>
          <span className={styles.site}>Tunis</span>
          <span className={styles.site}>La Charguia</span>
        </div>
        <div className={styles.illustration}>
          <PileDeColis />
        </div>
      </div>
    </Panneau>
  );
}

/** Illustration de la maquette : trois colis et une enveloppe. */
function PileDeColis() {
  const colis = (
    <>
      <path d="M60 20l40 20-40 20-40-20z" fill="#E4E5FF" />
      <path d="M20 40l40 20v44l-40-20z" fill="#A9ABFF" />
      <path d="M60 60l40-20v44l-40 20z" fill="#7C80FF" />
      <path d="M36.4 31.8l7.2-3.6 40 20-7.2 3.6z" fill="#14142B" fillOpacity="0.82" />
      <path d="M76.4 51.8l7.2-3.6v44l-7.2 3.6z" fill="#14142B" fillOpacity="0.7" />
    </>
  );
  const etiquette = (
    <>
      <path d="M28 60l16 8v11l-16-8z" fill="#FFFFFF" />
      <path d="M31 65l10 5M31 69l7 3.5" stroke="#7C80FF" strokeWidth="1.4" />
    </>
  );
  return (
    <svg
      width="300"
      height="203"
      viewBox="0 0 340 230"
      role="img"
      aria-label="Pile de colis"
      style={{ display: 'block' }}
    >
      <ellipse cx="175" cy="212" rx="140" ry="14" fill="#5B5FEF" fillOpacity="0.12" />
      <g transform="translate(30 60) scale(1.45)">
        {colis}
        {etiquette}
      </g>
      <g transform="translate(150 92) scale(1.15)">{colis}</g>
      <g transform="translate(95 -10) scale(1.05)">
        <path d="M60 20l40 20-40 20-40-20z" fill="#F1F1FF" />
        <path d="M20 40l40 20v44l-40-20z" fill="#C7C9FF" />
        <path d="M60 60l40-20v44l-40 20z" fill="#9A9DFF" />
        <path d="M36.4 31.8l7.2-3.6 40 20-7.2 3.6z" fill="#14142B" fillOpacity="0.82" />
        <path d="M76.4 51.8l7.2-3.6v44l-7.2 3.6z" fill="#14142B" fillOpacity="0.7" />
        {etiquette}
      </g>
      <g transform="translate(232 18) rotate(12)">
        <rect width="78" height="52" rx="6" fill="#FFFFFF" />
        <path d="M4 6l35 24 35-24" fill="none" stroke="#5B5FEF" strokeWidth="2.2" />
        <circle cx="62" cy="40" r="7" fill="#F2B54B" />
      </g>
    </svg>
  );
}
