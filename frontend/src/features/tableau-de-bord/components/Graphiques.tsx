'use client';

import { useState, type ReactNode } from 'react';
import styles from './tableau-de-bord.module.css';

/*
 * Graphiques du tableau de bord, dessinés à la main (SVG et CSS) aux couleurs de la charte.
 * Règles suivies partout : une seule échelle, des barres fines aux bouts arrondis,
 * une info-bulle au survol, et une légende ou des libellés pour ne jamais dépendre de la couleur seule.
 */

const JOUR_COURT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** « 5 déc. » à partir d'une date AAAA-MM-JJ. */
export function jourCourt(jour: string) {
  return JOUR_COURT.format(new Date(`${jour}T12:00:00Z`));
}

/** Graduation « ronde » au-dessus du maximum : 4, 8, 12, 20, 40… */
function plafond(maximum: number) {
  if (maximum <= 4) return 4;
  const pas =
    [1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((p) => maximum / p <= 4) ?? 1000;
  return Math.ceil(maximum / pas) * pas;
}

/* ── Courbe des 14 derniers jours (carte « Courriers en attente ») ───────────── */

export function Courbe({ points }: { points: { jour: string; enAttente: number }[] }) {
  const [survol, setSurvol] = useState<number | null>(null);
  if (points.length < 2) return null;
  const max = Math.max(...points.map((p) => p.enAttente), 1);
  const min = Math.min(...points.map((p) => p.enAttente));
  const etendue = Math.max(max - min, 1);
  // Coordonnées en pourcentage : la courbe garde sa forme quelle que soit la largeur de la carte.
  const coords = points.map((p, i) => ({
    x: (i / (points.length - 1)) * 100,
    y: 8 + (1 - (p.enAttente - min) / etendue) * 84,
  }));
  const chemin = coords.map((c, i) => `${i ? 'L' : 'M'}${c.x},${c.y}`).join(' ');
  const actif = survol ?? points.length - 1;

  return (
    <div className={styles.courbe} onMouseLeave={() => setSurvol(null)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path
          d={chemin}
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <line
          x1={coords[actif].x}
          x2={coords[actif].x}
          y1={coords[actif].y}
          y2="100"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className={styles.courbePoint}
        style={{ left: `${coords[actif].x}%`, top: `${coords[actif].y}%` }}
      />
      <span
        className={styles.courbeBulle}
        style={{
          left: `${Math.min(Math.max(coords[actif].x, 12), 88)}%`,
          top: `${coords[actif].y}%`,
        }}
      >
        {jourCourt(points[actif].jour)} · <b>{points[actif].enAttente}</b>
      </span>
      {/* Zones de survol, plus larges que les points. */}
      <div className={styles.courbeZones}>
        {points.map((p, i) => (
          <span key={p.jour} onMouseEnter={() => setSurvol(i)} />
        ))}
      </div>
    </div>
  );
}

/* ── Anneau de pourcentage (« retirés sous 48 h ») ───────────────────────────── */

export function Anneau({ pourcentage }: { pourcentage: number }) {
  const rayon = 22;
  const circonference = 2 * Math.PI * rayon;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={`${pourcentage} %`}>
      <circle
        cx="28"
        cy="28"
        r={rayon}
        fill="none"
        stroke="rgba(255,255,255,0.25)"
        strokeWidth="5"
      />
      <circle
        cx="28"
        cy="28"
        r={rayon}
        fill="none"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${(pourcentage / 100) * circonference} ${circonference}`}
        transform="rotate(-90 28 28)"
      />
      <text x="28" y="32" textAnchor="middle" fontSize="12" fontWeight="700" fill="#ffffff">
        {pourcentage}%
      </text>
    </svg>
  );
}

/* ── Anneau segmenté (« Courriers par statut ») ──────────────────────────────── */

export interface Part {
  cle: string;
  libelle: string;
  valeur: number;
  couleur: string;
}

export function Donut({
  parts,
  centre,
  sousCentre,
}: {
  parts: Part[];
  centre: ReactNode;
  sousCentre: string;
}) {
  const [survol, setSurvol] = useState<string | null>(null);
  const total = parts.reduce((s, p) => s + p.valeur, 0);
  const rayon = 70;
  const circonference = 2 * Math.PI * rayon;
  // 2 px d'écart entre deux parts, sauf s'il n'y en a qu'une.
  const ecart = parts.filter((p) => p.valeur > 0).length > 1 ? 3 : 0;
  let depart = 0;
  const enCours = parts.find((p) => p.cle === survol);

  return (
    <div className={styles.donut}>
      <div className={styles.donutGraphe}>
        <svg
          viewBox="0 0 168 168"
          role="img"
          aria-label={parts.map((p) => `${p.libelle} ${p.valeur}`).join(', ')}
        >
          <circle
            cx="84"
            cy="84"
            r={rayon}
            fill="none"
            stroke="var(--ml-hairline)"
            strokeWidth="16"
          />
          {total > 0 &&
            parts.map((p) => {
              const longueur = (p.valeur / total) * circonference;
              const segment = (
                <circle
                  key={p.cle}
                  cx="84"
                  cy="84"
                  r={rayon}
                  fill="none"
                  stroke={p.couleur}
                  strokeWidth={survol === p.cle ? 20 : 16}
                  strokeDasharray={`${Math.max(longueur - ecart, 0)} ${circonference}`}
                  strokeDashoffset={-depart}
                  transform="rotate(-90 84 84)"
                  onMouseEnter={() => setSurvol(p.cle)}
                  onMouseLeave={() => setSurvol(null)}
                  style={{ transition: 'stroke-width 120ms ease' }}
                />
              );
              depart += longueur;
              return p.valeur > 0 ? segment : null;
            })}
        </svg>
        <div className={styles.donutCentre}>
          <b>{enCours ? enCours.valeur : centre}</b>
          <span>{enCours ? enCours.libelle : sousCentre}</span>
        </div>
      </div>
      <ul className={styles.legende}>
        {parts.map((p) => (
          <li
            key={p.cle}
            onMouseEnter={() => setSurvol(p.cle)}
            onMouseLeave={() => setSurvol(null)}
            data-actif={survol === p.cle || undefined}
          >
            <i style={{ background: p.couleur }} />
            <span>{p.libelle}</span>
            <b>{p.valeur}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Barre de répartition (temps de retrait, sites) ──────────────────────────── */

export function Repartition({ parts }: { parts: Part[] }) {
  const total = parts.reduce((s, p) => s + p.valeur, 0);
  if (!total) return <div className={styles.repartitionVide} />;
  return (
    <div
      className={styles.repartition}
      role="img"
      aria-label={parts.map((p) => `${p.libelle} ${p.valeur}`).join(', ')}
    >
      {parts
        .filter((p) => p.valeur > 0)
        .map((p) => (
          <span
            key={p.cle}
            title={`${p.libelle} : ${p.valeur}`}
            style={{ flexGrow: p.valeur, background: p.couleur }}
          />
        ))}
    </div>
  );
}

/* ── Histogramme (volume reçu par jour, une ou plusieurs séries) ─────────────── */

export interface Serie {
  cle: string;
  libelle: string;
  couleur: string;
  /** Couleur des barres non mises en avant (une seule série). */
  couleurDouce?: string;
}

export function Histogramme({
  jours,
  series,
  valeur,
  mettreEnAvant = false,
}: {
  jours: string[];
  series: Serie[];
  valeur: (jour: number, serie: string) => number;
  /** Une seule série : le pic et aujourd'hui sont colorés et étiquetés, les autres jours restent discrets. */
  mettreEnAvant?: boolean;
}) {
  const [survol, setSurvol] = useState<number | null>(null);
  const totaux = jours.map((_, i) => series.reduce((s, serie) => s + valeur(i, serie.cle), 0));
  const maxBarre = Math.max(...jours.flatMap((_, i) => series.map((s) => valeur(i, s.cle))), 0);
  const haut = plafond(maxBarre);
  const graduations = [0, haut / 4, haut / 2, (haut * 3) / 4, haut];
  const indexPic = totaux.indexOf(Math.max(...totaux));
  const enAvant = new Set(mettreEnAvant && maxBarre > 0 ? [indexPic, jours.length - 1] : []);
  // Une date sous l'axe tous les ~7 jours, plus la dernière.
  const pasEtiquette = Math.ceil(jours.length / 5);

  return (
    <div className={styles.histogramme} onMouseLeave={() => setSurvol(null)}>
      <div className={styles.histoZone}>
        {graduations.map((g) => (
          <div
            key={g}
            className={styles.histoGraduation}
            style={{ bottom: `${(g / haut) * 100}%` }}
          >
            <span>{g}</span>
          </div>
        ))}
        <div className={styles.histoColonnes}>
          {jours.map((jour, i) => (
            <div
              key={jour}
              className={styles.histoColonne}
              data-survol={survol === i || undefined}
              onMouseEnter={() => setSurvol(i)}
            >
              {series.map((s) => {
                const v = valeur(i, s.cle);
                const couleur =
                  mettreEnAvant && !enAvant.has(i) && survol !== i
                    ? (s.couleurDouce ?? s.couleur)
                    : s.couleur;
                return (
                  <div key={s.cle} className={styles.histoPile}>
                    {enAvant.has(i) && v > 0 && <span className={styles.histoEtiquette}>{v}</span>}
                    <span
                      className={styles.histoBarre}
                      data-vide={v === 0 || undefined}
                      style={{
                        height: v ? `${(v / haut) * 100}%` : undefined,
                        background: v ? couleur : undefined,
                      }}
                    />
                  </div>
                );
              })}
              {survol === i && (
                <div
                  className={styles.bulle}
                  data-cote={i > jours.length / 2 ? 'gauche' : 'droite'}
                >
                  <b>{jourCourt(jour)}</b>
                  {series.length > 1 ? (
                    <>
                      {series.map((s) => (
                        <span key={s.cle}>
                          <i style={{ background: s.couleur }} /> {s.libelle}{' '}
                          <b>{valeur(i, s.cle)}</b>
                        </span>
                      ))}
                      <span>
                        Total <b>{totaux[i]}</b>
                      </span>
                    </>
                  ) : (
                    <span>
                      <b>{totaux[i]}</b> courrier{totaux[i] > 1 ? 's' : ''} reçu
                      {totaux[i] > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.histoAxe}>
        {jours.map((jour, i) => (
          <span key={jour}>
            {i === jours.length - 1 ||
            (i % pasEtiquette === 0 && jours.length - 1 - i >= pasEtiquette / 2)
              ? jourCourt(jour)
              : ''}
          </span>
        ))}
      </div>
      {/* Vue tableau : les mêmes chiffres, lisibles sans le graphique. */}
      <details className={styles.vueTableau}>
        <summary>Voir les chiffres</summary>
        <table>
          <thead>
            <tr>
              <th>Jour</th>
              {series.length > 1 && series.map((s) => <th key={s.cle}>{s.libelle}</th>)}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {jours.map((jour, i) => (
              <tr key={jour}>
                <td>{jourCourt(jour)}</td>
                {series.length > 1 && series.map((s) => <td key={s.cle}>{valeur(i, s.cle)}</td>)}
                <td>{totaux[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
