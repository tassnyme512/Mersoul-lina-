import type { ComponentPropsWithoutRef, ElementType } from 'react';
import styles from './ui.module.css';

type PanelProps<T extends ElementType> = {
  /** HTML tag to use (section by default). */
  as?: T;
  /** Dark variant (brand panel of the login screen). */
  dark?: boolean;
} & ComponentPropsWithoutRef<T>;

/** Translucent glass panel, the basic building block of every screen (DESIGN.md §4). */
export function Panel<T extends ElementType = 'section'>({
  as,
  dark = false,
  className = '',
  ...props
}: PanelProps<T>) {
  const Tag = as ?? 'section';
  const classes = [styles.panel, dark ? styles.darkPanel : '', className].join(' ').trim();
  return <Tag className={classes} {...props} />;
}
