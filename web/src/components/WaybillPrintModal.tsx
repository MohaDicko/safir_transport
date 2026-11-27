'use client';

import React from 'react';
import { Printer, QrCode, ShieldCheck, X } from 'lucide-react';
import { formatXof } from '@/lib/api';
import SafirLogo from './SafirLogo';

interface WaybillPrintModalProps {
  mission: any;
  corridor?: any;
  onClose: () => void;
}

export default function WaybillPrintModal({
  mission,
  corridor,
  onClose,
}: WaybillPrintModalProps) {
  return (
    <div className="fixed inset-0 z-[60] bg-[#0A1F44]/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="tdm-card max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Toolbar (Hidden when printing) */}
        <div className="no-print px-6 py-4 border-b border-[var(--tdm-border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#0072CE]" />
            <span className="text-sm font-bold text-[var(--tdm-text)]">
              Feuille de Route Officielle &amp; e-CMR Signé ({mission.reference})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 bg-[#0072CE] hover:bg-[#00569E] text-white font-semibold text-xs px-4 py-2 rounded-[10px] transition cursor-pointer"
            >
              <Printer className="w-4 h-4" /> Imprimer / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[var(--tdm-surface-muted)] flex items-center justify-center text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Official Document */}
        <div className="p-8 bg-white text-[#0F1B33] space-y-6 overflow-y-auto">
          <div className="flex items-start justify-between border-b-2 border-[#0A1F44] pb-5">
            <div>
              <SafirLogo variant="light-bg" size="sm" subTitle="TRANSPORT" />
              <h1 className="text-xl font-extrabold text-[#0A1F44] mt-3">
                FEUILLE DE ROUTE &amp; LETTRE DE VOITURE (e-CMR UEMOA)
              </h1>
              <p className="text-xs text-[#6B7A93] mt-1">
                Réf. Mission : <strong>{mission.reference}</strong> · Doc initial :{' '}
                <strong>{mission.initialDocumentRef}</strong>
              </p>
            </div>

            {/* Verification QR Badge */}
            <div className="border border-[#D4E0F0] bg-[#F5F8FC] rounded-xl p-3 text-center max-w-[170px]">
              <QrCode className="w-14 h-14 text-[#0A1F44] mx-auto" />
              <div className="inline-flex items-center gap-1 text-[9px] font-extrabold text-emerald-700 mt-1">
                <ShieldCheck className="w-3 h-3" /> HMAC-SHA256
              </div>
              {mission.signatureHash && (
                <div className="text-[8.5px] text-slate-500 truncate mt-0.5 tabular-nums">
                  {mission.signatureHash.slice(0, 18)}…
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-[#F4F7FC] border border-[#E2E8F1] space-y-1">
              <div className="text-[10px] font-bold uppercase text-[#6B7A93]">Donneur d’ordre</div>
              <div className="text-sm font-bold text-[#0F1B33]">{mission.shipperName}</div>
              <div className="text-[#6B7A93]">Vecteur : {mission.vector.replace('_', ' ')}</div>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F7FC] border border-[#E2E8F1] space-y-1">
              <div className="text-[10px] font-bold uppercase text-[#6B7A93]">
                Transporteur & Équipage
              </div>
              <div className="text-sm font-bold text-[#0F1B33]">
                {mission.vehicle ? `${mission.vehicle.plateNumber} · ${mission.vehicle.carrierName}` : 'En attente affectation'}
              </div>
              <div className="text-[#6B7A93]">
                {mission.vehicle
                  ? `Chauffeur : ${mission.vehicle.driverName} (${mission.vehicle.driverPhone})`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Itinerary */}
          <div className="p-4 rounded-xl border border-[#E2E8F1] grid grid-cols-3 gap-3 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase text-[#6B7A93]">Lieu d’enlèvement</div>
              <div className="font-bold mt-0.5">{corridor?.originPort || mission.corridorCode}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-[#F7931E]">Poste Frontière TRIE</div>
              <div className="font-bold mt-0.5">{corridor?.borderPost || 'Corridor UEMOA'}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-[#6B7A93]">Destination</div>
              <div className="font-bold mt-0.5">{corridor?.destinationHub || 'Hub Bamako'}</div>
            </div>
          </div>

          {/* Cargo Details */}
          <div className="p-4 rounded-xl border border-[#E2E8F1] text-xs space-y-2">
            <div className="text-[10px] font-bold uppercase text-[#6B7A93]">
              Spécifications Cargaison & Plombage
            </div>
            {mission.hydrocarbon && (
              <div className="grid grid-cols-4 gap-2">
                {mission.hydrocarbon.compartments.map((c: any) => (
                  <div key={c.compartmentNumber} className="p-2 rounded bg-[#F4F7FC]">
                    <div className="font-bold">Cuve #{c.compartmentNumber} ({c.product})</div>
                    <div>15 °C : {c.loadedLiters15C.toLocaleString('fr-FR')} L</div>
                    <div className="text-[#6B7A93]">Scellé : {c.sealNumber}</div>
                  </div>
                ))}
              </div>
            )}
            {mission.container && (
              <div>
                Conteneur ISO 6346 : <strong>{mission.container.containerNumber}</strong> ·{' '}
                {mission.container.containerType} ({mission.container.shippingLine}) · VGM{' '}
                <strong>{mission.container.vgmTons} T</strong> · Free Time :{' '}
                <strong>{mission.container.freeTimeDeadline}</strong>
              </div>
            )}
            {mission.dryFreight && (
              <div>
                {mission.dryFreight.cargoDescription} · Poids déclaré :{' '}
                <strong>{mission.dryFreight.declaredWeightTons} T</strong>
              </div>
            )}
          </div>

          {/* Advance Voucher Status */}
          <div className="p-3.5 rounded-xl bg-[#FFF4E5] border border-[#FFE4C2] flex items-center justify-between text-xs">
            <span>
              Avance Route ({mission.pricing.advancePercent}%) :{' '}
              <strong>{formatXof(mission.pricing.advanceAmountXof)}</strong>
            </span>
            <span className="font-bold text-[#B55E00]">
              {mission.sapErp.advanceStatus === 'DISBURSED'
                ? `Débloquée (${mission.sapErp.downPaymentDocNumber} · ${mission.sapErp.advanceMethod})`
                : 'En attente de décaissement départ'}
            </span>
          </div>

          {/* 3 Official Stamp Boxes */}
          <div className="grid grid-cols-3 gap-4 pt-2 text-xs">
            <div className="h-24 border border-dashed border-slate-300 rounded-xl p-3 flex flex-col justify-between">
              <span className="font-bold text-[10px] uppercase text-[#6B7A93]">
                1. Cachet Départ / Dépôt
              </span>
              <span className="text-[10px] text-slate-400">Signature & Heure</span>
            </div>
            <div className="h-24 border border-dashed border-slate-300 rounded-xl p-3 flex flex-col justify-between">
              <span className="font-bold text-[10px] uppercase text-[#6B7A93]">
                2. Visa Douane Frontière
              </span>
              <span className="text-[10px] text-slate-400">Contrôle Scellés / T1</span>
            </div>
            <div className="h-24 border border-dashed border-slate-300 rounded-xl p-3 flex flex-col justify-between">
              <span className="font-bold text-[10px] uppercase text-[#6B7A93]">
                3. Réception Client / POD
              </span>
              <span className="text-[10px] text-slate-400">Nom, Cachet & Réserves</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
