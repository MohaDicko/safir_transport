'use client';

import React from 'react';
import SafirLogo from '@/components/SafirLogo';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[var(--tdm-bg)] flex items-center justify-center p-6">
      <div className="tdm-card tdm-orange-corner max-w-md w-full p-8 text-center space-y-4">
        <div className="flex justify-center">
          <SafirLogo variant="light-bg" size="md" subTitle="TRANSPORT" />
        </div>
        <h2 className="text-lg font-extrabold text-[var(--tdm-text)]">
          Incident d’affichage intercepté
        </h2>
        <p className="text-xs text-[var(--tdm-muted)]">
          {error.message || 'Une anomalie temporaire est survenue dans l’interface.'}
        </p>
        <button
          onClick={reset}
          className="px-5 py-2.5 rounded-xl bg-[#0072CE] hover:bg-[#0058A3] text-white text-xs font-bold transition cursor-pointer"
        >
          Réinitialiser l’écran
        </button>
      </div>
    </div>
  );
}
