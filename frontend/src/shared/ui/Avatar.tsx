import styles from './ui.module.css';

/** The 5 pastel tints of the design system: lavender, peach, mint, sand, lilac (DESIGN.md §4). */
const TINTS = [
  { background: '#D9DAFF', text: '#3B3DB8' },
  { background: '#FBE0D4', text: '#9A4A26' },
  { background: '#D7F0E2', text: '#22663E' },
  { background: '#F4E8C8', text: '#7A5A14' },
  { background: '#EBDDF7', text: '#6B3D92' },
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
