import type { Role } from '@/shared/constants/enums';
import { api } from './api';

export interface SiteResume {
  id: string;
  code: string;
  nom: string;
}

/** Profil de l'utilisateur connecté, tel que renvoyé par le backend (jamais de mot de passe). */
export interface Profil {
  id: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  actif: boolean;
  sites: SiteResume[];
}

export interface ReponseConnexion {
  accessToken: string;
  utilisateur: Profil;
}

/** POST /api/auth/connexion */
export function seConnecter(email: string, motDePasse: string) {
  return api<ReponseConnexion>('/auth/connexion', {
    method: 'POST',
    body: JSON.stringify({ email, motDePasse }),
  });
}

/** GET /api/auth/moi */
export function chargerProfil() {
  return api<Profil>('/auth/moi');
}
