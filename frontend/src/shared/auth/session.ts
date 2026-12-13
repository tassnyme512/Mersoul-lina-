/**
 * Stockage du jeton de connexion dans le navigateur.
 * - « Rester connecté sur ce poste » coché : localStorage (le jeton survit à la fermeture du navigateur).
 * - Non coché : sessionStorage (le jeton disparaît à la fermeture de l'onglet).
 * Dans les deux cas, le jeton expire de toute façon après 8 heures côté serveur.
 */
const CLE = 'mersoullina.jeton';

export function lireJeton(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return sessionStorage.getItem(CLE) ?? localStorage.getItem(CLE);
  } catch {
    return null;
  }
}

export function enregistrerJeton(jeton: string, resterConnecte: boolean): void {
  try {
    effacerJeton();
    (resterConnecte ? localStorage : sessionStorage).setItem(CLE, jeton);
  } catch {
    // Stockage indisponible (navigation privée stricte) : la session ne durera que le temps de la page.
  }
}

export function effacerJeton(): void {
  try {
    sessionStorage.removeItem(CLE);
    localStorage.removeItem(CLE);
  } catch {
    // Rien à effacer.
  }
}
