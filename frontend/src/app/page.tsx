'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/shared/auth/AuthProvider';
import { PAGE_ACCUEIL } from '@/shared/auth/roles';

/** Adresse « / » : envoie vers la page d'accueil du rôle, ou vers la connexion. */
export default function Page() {
  const { utilisateur, chargement } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!chargement) {
      router.replace(utilisateur ? PAGE_ACCUEIL[utilisateur.role] : '/connexion');
    }
  }, [chargement, utilisateur, router]);

  return null;
}
