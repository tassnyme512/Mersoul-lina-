/**
 * Client HTTP commun : toutes les requêtes vers le backend passent par ici.
 * - ajoute automatiquement le jeton de connexion (Authorization: Bearer …) ;
 * - transforme une réponse d'erreur en ErreurApi avec le message renvoyé par le backend ;
 * - si le backend répond 401 (session expirée), prévient l'application pour revenir à la connexion.
 *
 * Chaque fonctionnalité a son propre fichier de service (ex. : authService.ts) qui utilise api().
 */
import { lireJeton } from '@/shared/auth/session';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

/** Événement envoyé quand la session n'est plus valide (écouté par AuthProvider). */
export const EVENEMENT_SESSION_EXPIREE = 'mersoullina:session-expiree';

export class ErreurApi extends Error {
  constructor(
    message: string,
    readonly statut: number,
  ) {
    super(message);
  }
}

/** Envoie la requête avec le jeton et traduit les erreurs. Commun à api() et apiFichier(). */
async function envoyer(chemin: string, options: RequestInit): Promise<Response> {
  const jeton = lireJeton();
  // Pour un envoi de fichiers (FormData), le navigateur choisit lui-même le Content-Type.
  const estFormulaire = options.body instanceof FormData;
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL}${chemin}`, {
      ...options,
      headers: {
        ...(estFormulaire ? {} : { 'Content-Type': 'application/json' }),
        ...(jeton ? { Authorization: `Bearer ${jeton}` } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ErreurApi('Le serveur ne répond pas. Vérifiez que le backend est lancé.', 0);
  }

  if (!reponse.ok) {
    const corps = await reponse.json().catch(() => ({}));
    // Les erreurs de validation renvoient une liste de messages : on garde le premier.
    const message = Array.isArray(corps.message) ? corps.message[0] : corps.message;
    if (reponse.status === 401 && jeton) {
      window.dispatchEvent(new Event(EVENEMENT_SESSION_EXPIREE));
    }
    throw new ErreurApi(message ?? `Erreur ${reponse.status}`, reponse.status);
  }
  return reponse;
}

/** Appel qui renvoie du JSON (la grande majorité des cas). */
export async function api<T>(chemin: string, options: RequestInit = {}): Promise<T> {
  const reponse = await envoyer(chemin, options);
  return reponse.json() as Promise<T>;
}

/** Appel qui renvoie un fichier (ex. une photo) : à afficher avec URL.createObjectURL(). */
export async function apiFichier(chemin: string): Promise<Blob> {
  const reponse = await envoyer(chemin, {});
  return reponse.blob();
}
