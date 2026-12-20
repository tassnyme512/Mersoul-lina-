import styles from './ui.module.css';

/** The 5 tints of the design system, from the Startup Village colors: blue, yellow, green, pink, navy (DESIGN.md §4). */
const TINTS = [
  { background: '#D6EFF9', text: '#0A6E9E' },
  { background: '#FEF0D3', text: '#8A5A00' },
  { background: '#E3F3E0', text: '#2F7A2A' },
  { background: '#FDE1E9', text: '#B8164A' },
  { background: '#E1E8EE', text: '#033958' },
];

/** Round avatar with the initials. The tint is always the same for the same name. */
export function Avatar({ firstName, lastName }: { firstName: string; lastName: string }) {
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
  const index =
    [...`${firstName}${lastName}`].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) %
    TINTS.length;
  const tint = TINTS[index];
  return (
    <span
      className={styles.avatar}
      style={{ background: tint.background, color: tint.text }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
