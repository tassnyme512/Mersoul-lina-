import { STATUT_COURRIER_LABELS } from '@/shared/constants/labels';

/**
 * Page temporaire de vérification (tâche 1) : confirme que Next.js démarre,
 * que les polices et les couleurs de DESIGN.md sont chargées et que les
 * constantes sont bien chargées. Elle sera remplacée par l'écran de connexion.
 */
export default function Home() {
  return (
    <main style={{ maxWidth: 'var(--ml-max-width)', margin: '0 auto', padding: 40 }}>
      <h1 style={{ fontSize: 40, margin: 0 }}>Mersoul&apos;lina</h1>
      <p style={{ color: 'var(--ml-text-secondary)' }}>Socle du projet en place.</p>
      <ul>
        {Object.values(STATUT_COURRIER_LABELS).map((label) => (
          <li key={label}>{label}</li>
        ))}
      </ul>
    </main>
  );
}
