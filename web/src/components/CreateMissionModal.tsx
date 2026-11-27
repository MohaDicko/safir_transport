'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle,
  GasPump,
  Package,
  PlusCircle,
  ShippingContainer,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { safirApi } from '@/lib/api';

interface CreateMissionModalProps {
  corridors: any[];
  defaultShipper?: string;
  lockShipper?: boolean;
  onClose: () => void;
  onCreated: (mission: any) => Promise<void>;
  onError: (msg: string) => void;
}

export default function CreateMissionModal({
  corridors,
  defaultShipper = 'TotalEnergies Marketing Mali',
  lockShipper = false,
  onClose,
  onCreated,
  onError,
}: CreateMissionModalProps) {
  const [vector, setVector] = useState<'FRET_SEC' | 'HYDROCARBURES' | 'CONTENEURS'>('CONTENEURS');
  const [shipperName, setShipperName] = useState(defaultShipper);
  const [corridorCode, setCorridorCode] = useState(corridors[0]?.code || 'DKR-BKO');
  const [containerNumber, setContainerNumber] = useState('MSCU1234566');
  const [isoPreview, setIsoPreview] = useState<any>(null);
  const [containerType, setContainerType] = useState("40' HC");
  const [shippingLine, setShippingLine] = useState('Maersk');
  const [requiresGenset, setRequiresGenset] = useState(false);
  const [vgmTons, setVgmTons] = useState(28);
  const [tonnage, setTonnage] = useState(32);
  const [fuelLiters, setFuelLiters] = useState(45000);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (vector === 'CONTENEURS' && containerNumber.length >= 4) {
      safirApi.validateIso6346(containerNumber).then(setIsoPreview).catch(() => {});
    }
  }, [containerNumber, vector]);

  const estimatedPtra = Math.round((Number(vgmTons || 0) + 14.5) * 10) / 10;
  const uemoaOk = estimatedPtra <= 51;
  const ptraPct = Math.min(100, Math.round((estimatedPtra / 51) * 100));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload: any = { vector, shipperName, corridorCode };
      if (vector === 'CONTENEURS') {
        payload.containerNumber = containerNumber;
        payload.containerType = containerType;
        payload.shippingLine = shippingLine;
        payload.requiresGenset = requiresGenset;
        payload.vgmTons = Number(vgmTons);
      } else if (vector === 'FRET_SEC') {
        payload.declaredWeightTons = Number(tonnage);
        payload.cargoDescription = `Fret Industriel (${tonnage} T)`;
      } else {
        const third = Math.round(Number(fuelLiters) / 3);
        payload.compartments = [
          { compartmentNumber: 1, product: 'GASOIL', loadedLitersObs: third, loadingTempC: 31 },
          { compartmentNumber: 2, product: 'SUPER', loadedLitersObs: third, loadingTempC: 31 },
          { compartmentNumber: 3, product: 'JET_A1', loadedLitersObs: third, loadingTempC: 30 },
        ];
      }
      const created = await safirApi.createMission(payload);
      await onCreated(created);
    } catch (err: any) {
      onError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const vectorCards = [
    { key: 'CONTENEURS' as const, title: 'Conteneurs', sub: 'ISO 6346 · VGM · EIR', icon: ShippingContainer },
    { key: 'HYDROCARBURES' as const, title: 'Hydrocarbures', sub: 'Multi-Cuves · 15 °C', icon: GasPump },
    { key: 'FRET_SEC' as const, title: 'Fret Sec', sub: 'e-CMR · Tonne/Km', icon: Package },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1F44]/40 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="tdm-card tdm-orange-corner max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* PURE TANDEM AIRY HEADER (Matches Main Workspace!) */}
        <div className="px-7 pt-6 pb-4 border-b border-[var(--tdm-border)] flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0D5BD7] flex items-center justify-center shrink-0">
              <PlusCircle size={24} weight="duotone" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#F58220]">
                Demande de Transport B2B
              </span>
              <h2 className="text-lg font-extrabold text-saphir-900 tracking-tight">
                Publier un nouvel ordre de fret
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[var(--tdm-surface-muted)] hover:brightness-95 flex items-center justify-center text-slate-500 transition mr-4"
          >
            <X size={17} weight="bold" />
          </button>
        </div>

        {/* Body */}
        <div className="px-7 py-5 space-y-5 overflow-y-auto">
          {/* Segmented Vector Cards */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Vecteur logistique
            </label>
            <div className="grid grid-cols-3 gap-3">
              {vectorCards.map((vc) => {
                const Icon = vc.icon;
                const active = vector === vc.key;
                return (
                  <button
                    key={vc.key}
                    type="button"
                    onClick={() => setVector(vc.key)}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      active
                        ? 'border-[#0D5BD7] bg-[#EEF4FC] shadow-sm'
                        : 'border-[var(--tdm-border)] bg-[var(--tdm-surface-muted)] hover:border-slate-300'
                    }`}
                  >
                    <Icon
                      size={22}
                      weight="duotone"
                      className={active ? 'text-[#0D5BD7]' : 'text-slate-400'}
                    />
                    <div className="text-xs font-extrabold text-saphir-900 mt-2">{vc.title}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{vc.sub}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Donneur d’ordre</label>
              <input
                value={shipperName}
                readOnly={lockShipper}
                onChange={(e) => setShipperName(e.target.value)}
                className="horizon-input font-semibold"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Corridor</label>
              <select
                value={corridorCode}
                onChange={(e) => setCorridorCode(e.target.value)}
                className="horizon-input font-semibold"
              >
                {corridors.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.distanceKm} km)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Vector Specific Rounded Box */}
          <div className="bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] rounded-2xl p-5 space-y-4">
            {vector === 'CONTENEURS' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">
                    Matricule Conteneur (Contrôle ISO 6346)
                  </label>
                  <input
                    value={containerNumber}
                    onChange={(e) => setContainerNumber(e.target.value.toUpperCase())}
                    className="horizon-input font-mono font-bold tracking-wider"
                    placeholder="ex. MSCU1234566"
                    required
                  />
                  {isoPreview && (
                    <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                      {isoPreview.valid ? (
                        <span className="inline-flex items-center gap-1.5 text-emerald-700 font-bold">
                          <CheckCircle size={16} weight="fill" /> Matricule ISO 6346 valide (clé{' '}
                          {isoPreview.expectedCheckDigit})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-red-600 font-bold">
                          <WarningCircle size={16} weight="fill" /> {isoPreview.reason}
                        </span>
                      )}
                      {!isoPreview.valid &&
                        isoPreview.expectedCheckDigit !== null &&
                        containerNumber.length >= 10 && (
                          <button
                            type="button"
                            onClick={() =>
                              setContainerNumber(
                                `${containerNumber.slice(0, 10)}${isoPreview.expectedCheckDigit}`,
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#EEF4FC] text-[#0D5BD7] font-bold text-[11px]"
                          >
                            Corriger clé ({isoPreview.expectedCheckDigit})
                          </button>
                        )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Typologie</label>
                    <select
                      value={containerType}
                      onChange={(e) => setContainerType(e.target.value)}
                      className="horizon-input"
                    >
                      <option value="20' DC">20&apos; DC</option>
                      <option value="40' HC">40&apos; HC</option>
                      <option value="Open Top">Open Top</option>
                      <option value="Flat Rack">Flat Rack</option>
                      <option value="40' Reefer">40&apos; Reefer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Armateur</label>
                    <select
                      value={shippingLine}
                      onChange={(e) => setShippingLine(e.target.value)}
                      className="horizon-input"
                    >
                      <option value="Maersk">Maersk</option>
                      <option value="MSC">MSC</option>
                      <option value="CMA CGM">CMA CGM</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">VGM (Tonnes)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={vgmTons}
                      onChange={(e) => setVgmTons(Number(e.target.value))}
                      className="horizon-input font-mono"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 pb-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requiresGenset}
                      onChange={(e) => setRequiresGenset(e.target.checked)}
                    />
                    Genset (+350 000 FCFA)
                  </label>
                </div>

                {/* Tandem Progress Bar for UEMOA Règlement 14 */}
                <div>
                  <div className="flex justify-between text-[11px] mb-1.5">
                    <span className="font-bold text-slate-500">Règlement 14 UEMOA (max 51 t)</span>
                    <span className={`font-mono font-extrabold ${uemoaOk ? 'text-[#0D5BD7]' : 'text-red-600'}`}>
                      {estimatedPtra} t / 51 t
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${ptraPct}%`,
                        background: uemoaOk
                          ? 'linear-gradient(90deg, #0D5BD7 0%, #3B82F6 100%)'
                          : '#DC2626',
                      }}
                    />
                  </div>
                </div>
              </>
            )}

            {vector === 'HYDROCARBURES' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  Volume Total Citerne (Litres — 3 compartiments Gasoil / Super / Jet A1)
                </label>
                <input
                  type="number"
                  value={fuelLiters}
                  onChange={(e) => setFuelLiters(Number(e.target.value))}
                  className="horizon-input font-mono font-bold"
                />
                <p className="text-[11px] text-slate-500 mt-2">
                  Conversion automatique en volume standard à 15 °C et génération des scellés cuves.
                </p>
              </div>
            )}

            {vector === 'FRET_SEC' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  Tonnage Déclaré sur e-CMR (Tonnes)
                </label>
                <input
                  type="number"
                  value={tonnage}
                  onChange={(e) => setTonnage(Number(e.target.value))}
                  className="horizon-input font-mono font-bold"
                />
              </div>
            )}
          </div>
        </div>

        {/* Clean Tandem Footer */}
        <div className="px-7 py-4 border-t border-[var(--tdm-border)] bg-[var(--tdm-surface-muted)] flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            Diffusion immédiate sur la Bourse Armateurs & SAP Event Mesh
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-xl hover:bg-slate-50 transition"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-bold bg-[#0D5BD7] hover:bg-[#0A4AB2] text-white rounded-xl shadow-sm transition disabled:opacity-50"
            >
              {submitting ? 'Publication...' : 'Publier la mission'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
