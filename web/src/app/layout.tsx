import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Safir Transport — Place de Marché Logistique B2B & SAP',
  description:
    'Place de Marché Logistique B2B Multi-Vectorielle (Fret Sec, Citernes 15 °C, Conteneurs ISO 6346 / EIR) — Suite Safir Consulting connectée à SAP S/4HANA & SAP Business One.',
  manifest: '/manifest.json',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" data-theme="light">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,700;1,800&display=swap"
        />
      </head>
      <body className="antialiased min-h-screen">{children}</body>
    </html>
  );
}
