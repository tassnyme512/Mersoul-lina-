'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { EVENEMENT_SESSION_EXPIREE } from '@/services/api';
import { chargerProfil, seConnecter, type Profil } from '@/services/authService';
import { effacerJeton, enregistrerJeton, lireJeton } from './session';

interface ContexteAuth {
  /** L'utilisateur connecté, ou null s'il n'y en a pas. */
  utilisateur: Profil | null;
  /** true pendant la vérification de la session au chargement de la page. */
  chargement: boolean;
  connexion: (email: string, motDePasse: string, resterConnecte: boolean) => Promise<Profil>;
  deconnexion: () => void;
}

const Contexte = createContext<ContexteAuth | null>(null);

/**
 * Garde en mémoire l'utilisateur connecté pour toute l'application.
 * Au chargement, s'il existe un jeton, on redemande le profil au backend pour vérifier qu'il est encore valide.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [utilisateur, setUtilisateur] = useState<Profil | null>(null);
  const [chargement, setChargement] = useState(true);

  const deconnexion = useCallback(() => {
    effacerJeton();
    setUtilisateur(null);
  }, []);

  useEffect(() => {
    let annule = false;
    verifierSession().then((profil) => {
      if (annule) return;
      setUtilisateur(profil);
      setChargement(false);
    });
    return () => {
      annule = true;
    };
  }, []);

  // Jeton expiré ou compte désactivé pendant l'utilisation : retour à l'écran de connexion.
  useEffect(() => {
    window.addEventListener(EVENEMENT_SESSION_EXPIREE, deconnexion);
    return () => window.removeEventListener(EVENEMENT_SESSION_EXPIREE, deconnexion);
  }, [deconnexion]);

  const connexion = useCallback(
    async (email: string, motDePasse: string, resterConnecte: boolean) => {
      const reponse = await seConnecter(email, motDePasse);
      enregistrerJeton(reponse.accessToken, resterConnecte);
      setUtilisateur(reponse.utilisateur);
      return reponse.utilisateur;
    },
    [],
  );

  const valeur = useMemo(
    () => ({ utilisateur, chargement, connexion, deconnexion }),
    [utilisateur, chargement, connexion, deconnexion],
  );

  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

/** Relit le profil si un jeton existe. Jeton absent, expiré ou refusé : pas de session (null). */
async function verifierSession(): Promise<Profil | null> {
  if (!lireJeton()) return null;
  try {
    return await chargerProfil();
  } catch {
    effacerJeton();
    return null;
  }
}

/** Accès à la session dans n'importe quel composant client : const { utilisateur } = useAuth(); */
export function useAuth(): ContexteAuth {
  const contexte = useContext(Contexte);
  if (!contexte) {
    throw new Error('useAuth doit être utilisé à l’intérieur de <AuthProvider>.');
  }
  return contexte;
}
