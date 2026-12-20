import type { Metadata } from 'next';
import { Montserrat } from 'next/font/google';
import { Providers } from '@/shared/auth/Providers';
import '@/styles/global.css';

/** Montserrat: the font of the Startup Village brand, for titles and text. */
const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

export const metadata: Metadata = {
  title: "Mersoul'lina",
  description: "Gestion du bureau d'ordre – Startup Village",
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="fr" className={montserrat.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
