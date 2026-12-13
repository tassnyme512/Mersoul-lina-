import styles from './ui.module.css';

/** Seuils et couleurs de l'ancienneté (DESIGN.md §2 : 0–2 j, J+3, J+7, J+10, J+15). */
const PALIERS = [
  { depuis: 15, couleur: 'var(--ml-age-15)' },
  { depuis: 10, couleur: 'var(--ml-age-10)' },
  { depuis: 7, couleur: 'var(--ml-age-7)' },
  { depuis: 3, couleur: 'var(--ml-age-3)' },
  { depuis: 0, couleur: 'var(--ml-age-0)' },
];

/** Nombre de jours calendaires entre la réception et aujourd'hui (RG-3). */
export function joursDepuis(date: string | Date): number {
  const debut = new Date(date);
  const aujourdHui = new Date();
  debut.setHours(0, 0, 0, 0);
  aujourdHui.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((aujourdHui.getTime() - debut.getTime()) / 86_400_000));
}

/** « J+3 » suivi d'une jauge de 4 segments colorée selon les paliers de relance. */
export function Anciennete({ dateReception }: { dateReception: string }) {
  const jours = joursDepuis(dateReception);
  const { couleur } = PALIERS.find((palier) => jours >= palier.depuis)!;
  const segmentsPleins = jours >= 15 ? 4 : jours >= 7 ? 3 : jours >= 3 ? 2 : 1;
  return (
    <span className={styles.anciennete} title={`Reçu il y a ${jours} jour${jours > 1 ? 's' : ''}`}>
      <span className={styles.ancienneteTexte}>{`J+${jours}`}</span>
      <span className={styles.ancienneteJauge} aria-hidden="true">
        {[0, 1, 2, 3].map((index) => (
          <i key={index} style={{ background: index < segmentsPleins ? couleur : undefined }} />
        ))}
      </span>
    </span>
  );
}
