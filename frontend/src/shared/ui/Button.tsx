import type { ButtonHTMLAttributes } from 'react';
import styles from './ui.module.css';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primaire : action principale (indigo) · sombre : encre · secondaire : verre. */
  variant?: 'primary' | 'dark' | 'secondary';
  size?: 'normal' | 'small' | 'large';
}

/** Pill button from the design system. */
export function Button({
  variant = 'secondary',
  size = 'normal',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const classes = [
    styles.button,
    variant === 'primary' ? styles.primary : '',
    variant === 'dark' ? styles.dark : '',
    size === 'small' ? styles.small : '',
    size === 'large' ? styles.large : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <button type={type} className={classes} {...props} />;
}
