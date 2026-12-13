import styles from './ui.module.css';

/** Les 5 teintes pastel de la charte : lavande, pêche, menthe, sable, lilas (DESIGN.md §4). */
const TEINTES = [
  { fond: '#D9DAFF', texte: '#3B3DB8' },
  { fond: '#FBE0D4', texte: '#9A4A26' },
  { fond: '#D7F0E2', texte: '#22663E' },
  { fond: '#F4E8C8', texte: '#7A5A14' },
  { fond: '#EBDDF7', texte: '#6B3D92' },
];

/** Avatar rond avec les initiales. La teinte est toujours la même pour un même nom. */
export function Avatar({ prenom, nom }: { prenom: string; nom: string }) {
  const initiales = `${prenom.charAt(0)}${nom.charAt(0)}`.toUpperCase();
  const index =
    [...`${prenom}${nom}`].reduce((somme, lettre) => somme + lettre.charCodeAt(0), 0) %
    TEINTES.length;
  const teinte = TEINTES[index];
  return (
    <span
      className={styles.avatar}
      style={{ background: teinte.fond, color: teinte.texte }}
      aria-hidden="true"
    >
      {initiales}
    </span>
  );
}
