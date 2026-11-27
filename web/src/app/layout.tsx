import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-jakarta',
});

export const metadata: Metadata = {
  title: 'Safir Transport — Place de Marché Logistique B2B & SAP',
  description:
    'Place de Marché Logistique B2B Multi-Vectorielle (Fret Sec, Citernes 15 °C, Conteneurs ISO 6346 / EIR) — Suite Safir Consulting connectée à SAP S/4HANA & SAP Business One.',
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="light" className={plusJakarta.variable}>
      <body className={`${plusJakarta.className} antialiased min-h-screen`}>{children}</body>
    </html>
  );
}
