import { CadreApplication } from '@/features/navigation/components/CadreApplication';

/**
 * Toutes les pages du dossier (app) exigent d'être connecté et s'affichent sous la barre de navigation.
 * Les parenthèses de « (app) » ne font pas partie de l'adresse : (app)/courriers → /courriers.
 */
export default function Layout({ children }: LayoutProps<'/'>) {
  return <CadreApplication>{children}</CadreApplication>;
}
