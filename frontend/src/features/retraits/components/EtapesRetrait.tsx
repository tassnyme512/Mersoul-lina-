import styles from './retraits.module.css';

const ETAPES = ['QR scanné', 'Identité', 'Signature'];

/** Barre de progression du retrait (maquettes « Scan » et « Retrait »). */
export function EtapesRetrait({ faites }: { faites: number }) {
  return (
    <ol className={styles.etapes} aria-label="Étapes du retrait">
      {ETAPES.map((etape, index) => (
        <li
          key={etape}
          className={index < faites ? styles.faite : ''}
          aria-current={index === faites ? 'step' : undefined}
        >
          {etape}
        </li>
      ))}
    </ol>
  );
}
