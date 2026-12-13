import type { ComponentPropsWithoutRef, ElementType } from 'react';
import styles from './ui.module.css';

type PanneauProps<T extends ElementType> = {
  /** Balise HTML à utiliser (section par défaut). */
  as?: T;
  /** Variante sombre (panneau de marque de l'écran de connexion). */
  sombre?: boolean;
} & ComponentPropsWithoutRef<T>;

/** Panneau de verre translucide, brique de base de tous les écrans (DESIGN.md §4). */
export function Panneau<T extends ElementType = 'section'>({
  as,
  sombre = false,
  className = '',
  ...props
}: PanneauProps<T>) {
  const Balise = as ?? 'section';
  const classes = [styles.panneau, sombre ? styles.panneauSombre : '', className].join(' ').trim();
  return <Balise className={classes} {...props} />;
}
