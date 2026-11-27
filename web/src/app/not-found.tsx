import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--tdm-bg)] flex items-center justify-center p-6">
      <div className="tdm-card tdm-orange-corner max-w-md w-full p-8 text-center space-y-4">
        <div className="text-3xl font-black text-[#0072CE] tabular-nums">404</div>
        <h1 className="text-lg font-extrabold text-[var(--tdm-text)]">
          Corridor ou ressource introuvable
        </h1>
        <p className="text-xs text-[var(--tdm-muted)]">
          L’adresse demandée n’appartient pas au périmètre Safir Transport.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0072CE] hover:bg-[#0058A3] text-white text-xs font-bold transition"
        >
          Retourner au Portail Safir Transport
        </Link>
      </div>
    </div>
  );
}
