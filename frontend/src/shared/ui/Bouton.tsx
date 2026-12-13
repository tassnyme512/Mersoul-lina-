import type { ButtonHTMLAttributes } from 'react';
import styles from './ui.module.css';

interface BoutonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primaire : action principale (indigo) · sombre : encre · secondaire : verre. */
  variante?: 'primaire' | 'sombre' | 'secondaire';
  taille?: 'normale' | 'petite' | 'large';
}

/** Bouton en pilule de la charte. */
export function Bouton({
  variante = 'secondaire',
  taille = 'normale',
  className = '',
  type = 'button',
  ...props
}: BoutonProps) {
  const classes = [
    styles.bouton,
    variante === 'primaire' ? styles.primaire : '',
    variante === 'sombre' ? styles.sombre : '',
    taille === 'petite' ? styles.petit : '',
    taille === 'large' ? styles.large : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <button type={type} className={classes} {...props} />;
}
