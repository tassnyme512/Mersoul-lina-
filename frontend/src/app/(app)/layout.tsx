import { Suspense } from 'react';
import { CadreApplication } from '@/features/navigation/components/CadreApplication';

/**
 * Toutes les pages du dossier (app) exigent d'être connecté et s'affichent sous la barre de navigation.
 * Les parenthèses de « (app) » ne font pas partie de l'adresse : (app)/courriers → /courriers.
 * Suspense : le cadre lit l'adresse de la page, connue seulement dans le navigateur
 * (obligatoire pour les pages à adresse variable comme /courriers/[id]).
 */
export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={null}>
      <CadreApplication>{children}</CadreApplication>
    </Suspense>
  );
}
