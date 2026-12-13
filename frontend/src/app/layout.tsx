import type { Metadata } from 'next';
import { Bricolage_Grotesque, Schibsted_Grotesk } from 'next/font/google';
import '@/styles/global.css';

const bricolage = Bricolage_Grotesque({
  variable: '--font-bricolage',
  subsets: ['latin'],
  weight: ['700'],
});

const schibsted = Schibsted_Grotesk({
  variable: '--font-schibsted',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: "Mersoul'lina",
  description: "Gestion du bureau d'ordre – Startup Village",
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="fr" className={`${bricolage.variable} ${schibsted.variable}`}>
      <body>{children}</body>
    </html>
  );
}
