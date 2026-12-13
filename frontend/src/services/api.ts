/**
 * Client HTTP commun : toutes les requêtes vers le backend passent par ici.
 * Chaque fonctionnalité aura son propre fichier de service (ex. : courrierService.ts)
 * qui utilise cette fonction.
 */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });

  if (!response.ok) {
    throw new Error(`Erreur ${response.status} sur ${path}`);
  }

  return response.json() as Promise<T>;
}
