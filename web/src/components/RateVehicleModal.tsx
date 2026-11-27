'use client';

import React, { useState } from 'react';
import { SealCheck, Star, X } from '@phosphor-icons/react';
import { safirApi } from '@/lib/api';

interface RateVehicleModalProps {
  vehicle: any;
  defaultRater?: string;
  onClose: () => void;
  onRated: () => Promise<void>;
  onError: (msg: string) => void;
}

function StarRow({
  label,
  sub,
  value,
  onChange,
}: {
  label: string;
  sub: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 border-b border-[var(--tdm-border)] last:border-b-0">
      <div>
        <div className="text-xs font-extrabold text-saphir-900">{label}</div>
        <div className="text-[11px] text-slate-500">{sub}</div>
      </div>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className="p-0.5 hover:scale-110 transition"
          >
            <Star
              size={21}
              weight={n <= value ? 'fill' : 'regular'}
              className={n <= value ? 'text-[#F58220]' : 'text-slate-300'}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export default function RateVehicleModal({
  vehicle,
  defaultRater = 'TotalEnergies Marketing Mali',
  onClose,
  onRated,
  onError,
}: RateVehicleModalProps) {
  const [punctuality, setPunctuality] = useState(5);
  const [cargoIntegrity, setCargoIntegrity] = useState(5);
  const [hseDiscipline, setHseDiscipline] = useState(5);
  const [raterName, setRaterName] = useState(defaultRater);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const avg = Math.round(((punctuality + cargoIntegrity + hseDiscipline) / 3) * 10) / 10;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await safirApi.rateVehicle(vehicle.id, {
        punctuality,
        cargoIntegrity,
        hseDiscipline,
        raterName,
        comment,
      });
      await onRated();
    } catch (err: any) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1F44]/40 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="tdm-card tdm-orange-corner max-w-lg w-full overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* PURE TANDEM AIRY HEADER */}
        <div className="px-7 pt-6 pb-4 border-b border-[var(--tdm-border)] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF4E5] text-[#F58220] flex items-center justify-center shrink-0">
              <Star size={23} weight="fill" />
            </div>
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#F58220]">
                Certification Qualité Transporteur
              </span>
              <h2 className="text-lg font-extrabold text-saphir-900 tracking-tight">
                {vehicle.plateNumber} · {vehicle.driverName}
              </h2>
              <p className="text-xs text-slate-500">{vehicle.carrierName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[var(--tdm-surface-muted)] hover:brightness-95 flex items-center justify-center text-slate-500 mr-4"
          >
            <X size={17} weight="bold" />
          </button>
        </div>

        <div className="px-7 py-5 space-y-4 overflow-y-auto">
          {/* Score Pill Card */}
          <div className="flex items-center justify-between p-4 rounded-2xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] text-xs">
            <div className="flex items-center gap-2">
              <Star size={18} weight="fill" className="text-[#F58220]" />
              <span className="font-mono font-extrabold text-saphir-900 text-base">
                {vehicle.rating?.toFixed(1)} / 5
              </span>
              <span className="text-slate-500">({vehicle.ratingCount} avis)</span>
            </div>
            {vehicle.certificationLevel === 'CERTIFIE_OR' ? (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FFF4E5] border border-[#F8D39D] text-[#B85400] font-bold text-xs">
                <SealCheck size={14} weight="fill" /> Safir Certifié Or
              </span>
            ) : vehicle.certificationLevel === 'VERIFIE' ? (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs">
                <SealCheck size={14} weight="fill" /> Vérifié
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 font-bold text-xs">
                Sous surveillance
              </span>
            )}
          </div>

          <div className="bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] rounded-2xl px-4 py-1">
            <StarRow
              label="Ponctualité & Corridors"
              sub="Respect des délais d'acheminement et passages frontières"
              value={punctuality}
              onChange={setPunctuality}
            />
            <StarRow
              label="Intégrité Cargaison (Scellés / Freintes / EIR)"
              sub="Freinte ≤ 0,3%, scellés intacts, restitution vide sans réserve"
              value={cargoIntegrity}
              onChange={setCargoIntegrity}
            />
            <StarRow
              label="Discipline HSE & Réactivité"
              sub="Consignes sécurité dépôt et régularité du suivi GPS"
              value={hseDiscipline}
              onChange={setHseDiscipline}
            />
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-600 mb-1.5">Évaluateur</label>
              <input
                value={raterName}
                onChange={(e) => setRaterName(e.target.value)}
                className="horizon-input font-semibold"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1.5">Commentaire (optionnel)</label>
              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Ex. Très bonne exécution sur Dakar–Bamako, scellés conformes..."
                className="horizon-input"
              />
            </div>
          </div>
        </div>

        <div className="px-7 py-4 bg-[var(--tdm-surface-muted)] border-t border-[var(--tdm-border)] flex items-center justify-between">
          <div className="text-xs font-extrabold text-saphir-900">
            Moyenne attribuée : <span className="font-mono text-[#F58220] text-sm">{avg} ★</span>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-xl"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-bold bg-[#0D5BD7] hover:bg-[#0A4AB2] text-white rounded-xl shadow-sm transition"
            >
              {saving ? 'Enregistrement...' : 'Valider l’évaluation'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
