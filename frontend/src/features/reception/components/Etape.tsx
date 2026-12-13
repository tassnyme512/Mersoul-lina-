import type { ReactNode } from 'react';
import { Panneau } from '@/shared/ui';
import styles from './reception.module.css';

interface EtapeProps {
  numero: number;
  titre: string;
  aide?: string;
  children: ReactNode;
}

/** Une des 5 étapes de la réception : pastille numérotée, titre, contenu. */
export function Etape({ numero, titre, aide, children }: EtapeProps) {
  return (
    <Panneau aria-labelledby={`etape-${numero}`}>
      <div className={styles.etape}>
        <span className={styles.numero}>{numero}</span>
        <h2 id={`etape-${numero}`}>{titre}</h2>
        {aide && <span className={styles.etapeAide}>{aide}</span>}
      </div>
      {children}
    </Panneau>
  );
}
