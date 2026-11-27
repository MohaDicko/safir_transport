'use client';

import React, { useState } from 'react';
import {
  CheckCircle,
  FileArrowUp,
  FileText,
  LockKey,
  Printer,
  SealCheck,
  ShieldWarning,
  ShippingContainer,
  Star,
  Warning,
  X,
} from '@phosphor-icons/react';
import { formatXof } from '@/lib/api';
import { WebUserRole } from './TandemLogin';

interface MissionDrawerProps {
  mission: any;
  fleet: any[];
  userRole: WebUserRole;
  onClose: () => void;
  onPrintWaybill: () => void;
  onAssign: (missionId: string, vehicleId: string) => Promise<void>;
  onDisburseAdvance: (missionId: string, method: string) => Promise<void>;
  onAddAttachment: (missionId: string, payload: any) => Promise<void>;
  onReportIncident: (missionId: string, payload: any) => Promise<void>;
  onResolveIncident: (missionId: string, incId: string) => Promise<void>;
  onCompleteMilestone: (missionId: string, stepId: string) => Promise<void>;
  onRecordDischarge: (
    missionId: string,
    payload: { unloadedLitersObs: number; unloadingTempC: number; sealsIntact: boolean },
  ) => Promise<void>;
  onUploadEir: (
    missionId: string,
    payload: { eirReceiptNumber: string; hasDamage: boolean; damagePenaltyXof: number },
  ) => Promise<void>;
  onCloseSap: (missionId: string) => Promise<void>;
  onRateVehicle?: (vehicle: any) => void;
}

export default function MissionDrawer({
  mission,
  fleet,
  userRole,
  onClose,
  onPrintWaybill,
  onAssign,
  onDisburseAdvance,
  onAddAttachment,
  onReportIncident,
  onResolveIncident,
  onCompleteMilestone,
  onRecordDischarge,
  onUploadEir,
  onCloseSap,
  onRateVehicle,
}: MissionDrawerProps) {
  const [unloadedObs, setUnloadedObs] = useState(
    mission.hydrocarbon ? Math.round(mission.hydrocarbon.totalLoadedLiters15C - 350) : 45000,
  );
  const [unloadingTemp, setUnloadingTemp] = useState(28);
  const [sealsIntact, setSealsIntact] = useState(true);

  const [eirNumber, setEirNumber] = useState('EIR-PARC-BKO-8821');
  const [eirDamage, setEirDamage] = useState(false);
  const [eirPenalty, setEirPenalty] = useState(185000);

  // Advance Fuel / Road Allowance state
  const [advanceMethod, setAdvanceMethod] = useState('BON_GASOIL');

  // Attachment Upload state
  const [docType, setDocType] = useState<'EIR' | 'PV_15C' | 'POD' | 'SCELLE'>('EIR');
  const [previewAttachment, setPreviewAttachment] = useState<any>(null);

  // Incident state
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [incType, setIncType] = useState('BLOCAGE_DOUANE');
  const [incLocation, setIncLocation] = useState('Poste Frontière Corridor');
  const [incHours, setIncHours] = useState(12);
  const [incDesc, setIncDesc] = useState('');

  // Strict RBAC Grants
  const canAssignCarrier = userRole === 'ARMATEUR_FLOTTE' || userRole === 'DSI_ADMIN';
  const canExecuteFieldProofs = userRole === 'ARMATEUR_FLOTTE' || userRole === 'DSI_ADMIN';
  const canCloseSapErp = userRole === 'DSI_ADMIN';
  const canDisburseAdvance = userRole === 'DSI_ADMIN' || userRole === 'DONNEUR_ORDRE';
  const canRateCarrier = userRole === 'DONNEUR_ORDRE' || userRole === 'DSI_ADMIN';

  const eligibleFleet = fleet.filter((v) => v.vector === mission.vector);

  const loaded15 = mission.hydrocarbon?.totalLoadedLiters15C ?? 0;
  const previewUnloaded15 =
    Math.round(unloadedObs * (1 - 0.00085 * (unloadingTemp - 15)) * 100) / 100;
  const previewFreinteL = Math.max(0, Math.round((loaded15 - previewUnloaded15) * 100) / 100);
  const previewFreintePct =
    loaded15 > 0 ? Math.round((previewFreinteL / loaded15) * 10000) / 100 : 0;
  const previewExceeds = previewFreintePct > 0.3;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onAddAttachment(mission.id, {
        docType,
        label: `Justificatif ${docType}`,
        fileName: file.name,
        uploadedBy: userRole === 'ARMATEUR_FLOTTE' ? 'Chef de Parc Armateur' : 'Audit DSI',
        dataUrl: typeof reader.result === 'string' ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const sapSteps = [
    { label: 'PO S/4HANA', done: Boolean(mission.sapErp.purchaseOrderNumber) },
    { label: 'Avance 40 % (F-47)', done: mission.sapErp.advanceStatus === 'DISBURSED' },
    {
      label: mission.vector === 'CONTENEURS' ? 'Reçu EIR' : 'Preuve / 15 °C',
      done:
        mission.vector === 'CONTENEURS'
          ? Boolean(mission.container?.eirUploaded)
          : mission.vector === 'HYDROCARBURES'
          ? mission.hydrocarbon?.totalUnloadedLiters15C !== undefined
          : mission.status === 'DELIVERED' || mission.status === 'CLOSED_SAP',
    },
    { label: 'Solde Net SAP', done: mission.status === 'CLOSED_SAP' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0A1F44]/35 backdrop-blur-sm">
      <div className="bg-[var(--tdm-bg)] w-full max-w-2xl h-full shadow-2xl border-l border-[var(--tdm-border)] rounded-l-[24px] overflow-hidden flex flex-col">
        {/* HEADER */}
        <div className="bg-[var(--tdm-surface)] px-7 pt-6 pb-5 border-b border-[var(--tdm-border)]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-[#EEF3FB] text-[#1260EC] flex items-center justify-center shrink-0">
                <ShippingContainer size={24} weight="duotone" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-extrabold text-[var(--tdm-text)]">
                    {mission.reference}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EEF3FB] text-[#1260EC] text-[11px] font-bold">
                    {mission.vector.replace('_', ' ')}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFF4E5] text-[#B55E00] text-[11px] font-bold">
                    {mission.corridorCode}
                  </span>
                </div>
                <p className="text-xs text-[#6B7A93] mt-1">
                  {mission.shipperName} · Doc : <strong>{mission.initialDocumentRef}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onPrintWaybill}
                title="Feuille de route / e-CMR imprimable"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[#EEF3FB] text-[#1260EC] hover:bg-[#D8E5FA] text-xs font-bold transition"
              >
                <Printer size={15} weight="bold" /> e-CMR / Route
              </button>
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[var(--tdm-surface-muted)] flex items-center justify-center text-slate-500"
              >
                <X size={17} weight="bold" />
              </button>
            </div>
          </div>

          {/* 4-Step Pipeline including 40% Advance! */}
          <div className="grid grid-cols-4 gap-2.5 mt-5">
            {sapSteps.map((st, idx) => (
              <div key={st.label} className="space-y-1.5">
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: st.done ? '100%' : '0%',
                      background: 'linear-gradient(90deg, #1260EC 0%, #3B82F6 100%)',
                    }}
                  />
                </div>
                <div className={`text-[11px] font-semibold truncate ${st.done ? 'text-[#1260EC]' : 'text-slate-400'}`}>
                  {idx + 1}. {st.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SCROLLABLE BODY */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          {/* 1. MALI 40% ADVANCE + 60% NET BALANCE FINANCIAL CARD */}
          <div
            className="rounded-2xl p-5 text-white space-y-3 shadow-sm"
            style={{ background: 'linear-gradient(90deg, #0A1F44 0%, #12366E 100%)' }}
          >
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  Total Net ({mission.pricing.model})
                </div>
                <div className="font-extrabold text-sm mt-1 tabular-nums">
                  {formatXof(mission.pricing.netPayableXof)}
                </div>
                {mission.pricing.penaltiesXof > 0 && (
                  <div className="text-[10px] text-[#FF9F5A] font-semibold">
                    Pénalité : -{formatXof(mission.pricing.penaltiesXof)}
                  </div>
                )}
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  Avance Route ({mission.pricing.advancePercent}%)
                </div>
                <div className="font-extrabold text-sm mt-1 tabular-nums text-[#7DD3FC]">
                  {formatXof(mission.pricing.advanceAmountXof)}
                </div>
                <div className="text-[10px] text-slate-300">
                  {mission.sapErp.advanceStatus === 'DISBURSED'
                    ? `Versée (${mission.sapErp.advanceMethod?.replace(/_/g, ' ')})`
                    : 'À débloquer au départ'}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#F7931E]">
                  Solde à l’EIR / POD
                </div>
                <div className="font-extrabold text-base mt-0.5 tabular-nums text-white">
                  {formatXof(
                    mission.sapErp.advanceStatus === 'DISBURSED'
                      ? mission.pricing.balanceRemainingXof
                      : mission.pricing.netPayableXof,
                  )}
                </div>
              </div>
            </div>

            {mission.vehicleId && mission.sapErp.advanceStatus !== 'DISBURSED' && canDisburseAdvance && (
              <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
                <select
                  value={advanceMethod}
                  onChange={(e) => setAdvanceMethod(e.target.value)}
                  className="bg-white/10 border border-white/20 text-white rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="BON_GASOIL" className="text-slate-900">Bon Gasoil Dépôt Partenaire</option>
                  <option value="ORANGE_MONEY_PRO" className="text-slate-900">Orange Money Entreprise</option>
                  <option value="VIREMENT_BANCAIRE" className="text-slate-900">Virement Bancaire UEMOA</option>
                </select>
                <button
                  onClick={() => onDisburseAdvance(mission.id, advanceMethod)}
                  className="bg-[#F7931E] hover:brightness-110 text-white font-bold px-3.5 py-1.5 rounded-lg transition"
                >
                  Débloquer Avance 40 % (SAP F-47)
                </button>
              </div>
            )}
          </div>

          {/* 2. INCIDENTS & IMMOBILISATIONS CORRIDOR */}
          <div className="tdm-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7A93]">
                Incidents & Immobilisations Corridor ({mission.incidents?.filter((i: any) => !i.resolved).length || 0})
              </h3>
              <button
                onClick={() => setShowIncidentForm(!showIncidentForm)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFF4E5] text-[#B55E00] font-bold text-xs"
              >
                <Warning size={14} weight="fill" /> Signaler un incident
              </button>
            </div>

            {showIncidentForm && (
              <div className="p-4 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold mb-1">Nature de l’incident</label>
                    <select
                      value={incType}
                      onChange={(e) => setIncType(e.target.value)}
                      className="horizon-input"
                    >
                      <option value="BLOCAGE_DOUANE">Blocage / Attente Douane</option>
                      <option value="PANNE_MECANIQUE">Panne mécanique camion</option>
                      <option value="ATTENTE_DEPOTAGE">Attente dépotage client (&gt; 24h = surestaries)</option>
                      <option value="CONTROLE_ESSIEU">Contrôle pesage essieu UEMOA</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Durée estimée (heures)</label>
                    <input
                      type="number"
                      value={incHours}
                      onChange={(e) => setIncHours(Number(e.target.value))}
                      className="horizon-input"
                    />
                  </div>
                </div>
                <input
                  value={incLocation}
                  onChange={(e) => setIncLocation(e.target.value)}
                  placeholder="Localisation (ex. Kidira, Zégoua, Kati...)"
                  className="horizon-input"
                />
                <input
                  value={incDesc}
                  onChange={(e) => setIncDesc(e.target.value)}
                  placeholder="Détail de l'immobilisation..."
                  className="horizon-input"
                />
                <button
                  onClick={async () => {
                    await onReportIncident(mission.id, {
                      type: incType,
                      location: incLocation,
                      immobilizationHours: incHours,
                      description: incDesc || `Signalement ${incType.toLowerCase()}`,
                      reportedBy: userRole,
                    });
                    setShowIncidentForm(false);
                    setIncDesc('');
                  }}
                  className="bg-[#1260EC] hover:bg-[#0A4BD0] text-white font-bold px-4 py-2 rounded-lg"
                >
                  Enregistrer l’incident
                </button>
              </div>
            )}

            {(mission.incidents || []).length > 0 ? (
              <div className="space-y-2">
                {mission.incidents.map((inc: any) => (
                  <div
                    key={inc.id}
                    className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                      inc.resolved
                        ? 'bg-slate-50 border-slate-200 opacity-70'
                        : 'bg-red-50/70 border-red-200'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-[#0F1B33]">
                        {inc.type.replace(/_/g, ' ')} · {inc.location}
                        {inc.immobilizationHours ? ` (${inc.immobilizationHours}h)` : ''}
                      </div>
                      <p className="text-[#6B7A93] mt-0.5">{inc.description}</p>
                      {inc.addedDemurrageXof > 0 && (
                        <div className="text-[#B55E00] font-bold mt-1">
                          Indemnité d’immobilisation ajoutée : +{formatXof(inc.addedDemurrageXof)}
                        </div>
                      )}
                    </div>
                    {!inc.resolved ? (
                      <button
                        onClick={() => onResolveIncident(mission.id, inc.id)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-bold text-slate-700 shrink-0"
                      >
                        Lever alerte
                      </button>
                    ) : (
                      <span className="text-emerald-700 font-bold">Résolu</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[#6B7A93]">Aucune immobilisation ni incident signalé sur ce trajet.</p>
            )}
          </div>

          {/* 3. PIÈCES JUSTIFICATIVES SCANNÉES (UPLOAD + APERÇU VISUEL) */}
          <div className="tdm-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7A93]">
                Justificatifs Scannés ({mission.attachments?.length || 0})
              </h3>
              {canExecuteFieldProofs && (
                <div className="flex items-center gap-2">
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as any)}
                    className="border border-[var(--tdm-border)] rounded-lg px-2.5 py-1.5 text-xs bg-[var(--tdm-surface)]"
                  >
                    <option value="EIR">Reçu EIR</option>
                    <option value="PV_15C">PV Dépotage 15 °C</option>
                    <option value="POD">POD Signé</option>
                    <option value="SCELLE">Photo Scellés</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF3FB] text-[#1260EC] font-bold cursor-pointer hover:bg-[#D8E5FA] transition">
                    <FileArrowUp size={15} weight="bold" />
                    <span>Joindre scan / photo</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              )}
            </div>

            {(mission.attachments || []).length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {mission.attachments.map((att: any) => (
                  <div
                    key={att.id}
                    onClick={() => setPreviewAttachment(att)}
                    className="p-3 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] hover:border-[#1260EC] cursor-pointer flex items-center gap-3 transition"
                  >
                    {att.dataUrl && att.dataUrl.startsWith('data:image') ? (
                      <img
                        src={att.dataUrl}
                        alt={att.label}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#EEF3FB] text-[#1260EC] flex items-center justify-center shrink-0">
                        <FileText size={20} weight="duotone" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[var(--tdm-text)] truncate">{att.label}</div>
                      <div className="text-[11px] text-[#6B7A93] truncate">{att.fileName}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[#6B7A93]">Aucun scan ou photo joint pour le moment.</p>
            )}

            {previewAttachment && (
              <div className="p-4 rounded-xl bg-[var(--tdm-surface-muted)] border border-[#1260EC] space-y-2">
                <div className="flex justify-between items-center">
                  <span className="font-bold">{previewAttachment.label} ({previewAttachment.fileName})</span>
                  <button onClick={() => setPreviewAttachment(null)} className="text-slate-500 font-bold">
                    Fermer aperçu
                  </button>
                </div>
                {previewAttachment.dataUrl && previewAttachment.dataUrl.startsWith('data:image') ? (
                  <img
                    src={previewAttachment.dataUrl}
                    alt={previewAttachment.label}
                    className="max-h-60 rounded-lg mx-auto border border-slate-200"
                  />
                ) : (
                  <div className="p-4 bg-white rounded-lg border border-slate-200 text-center text-[#6B7A93]">
                    Document PDF certifié horodaté le {new Date(previewAttachment.uploadedAt).toLocaleString('fr-FR')} par {previewAttachment.uploadedBy}.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. CARRIER ASSIGNMENT */}
          <div className="tdm-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7A93]">
                Transporteur & Camion Affecté
              </h3>
              {mission.vehicle && canRateCarrier && onRateVehicle && (
                <button
                  onClick={() => onRateVehicle(mission.vehicle)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF4E5] text-[#B55E00] font-bold text-xs"
                >
                  <Star size={14} weight="fill" className="text-[#F7931E]" /> Noter ce transporteur
                </button>
              )}
            </div>

            {mission.vehicle ? (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)]">
                <div>
                  <span className="font-extrabold text-[var(--tdm-text)] mr-2">
                    {mission.vehicle.plateNumber}
                  </span>
                  <span className="font-semibold text-slate-700">{mission.vehicle.carrierName}</span>
                  <div className="text-[#6B7A93] mt-0.5">
                    Chauffeur : {mission.vehicle.driverName} ({mission.vehicle.driverPhone})
                  </div>
                </div>
                {mission.sapErp.purchaseOrderNumber && (
                  <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#EEF3FB] text-[#1260EC]">
                    {mission.sapErp.purchaseOrderNumber}
                  </span>
                )}
              </div>
            ) : canAssignCarrier ? (
              <div className="space-y-2">
                {eligibleFleet.map((v) => {
                  const blocked = !v.hseCompliance?.compliant;
                  return (
                    <div
                      key={v.id}
                      className="p-3.5 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-[var(--tdm-text)]">
                          {v.plateNumber} · {v.carrierName} (★ {v.rating?.toFixed(1)})
                        </div>
                        {blocked && (
                          <div className="text-red-600 text-[11px] font-bold flex items-center gap-1 mt-0.5">
                            <ShieldWarning size={14} weight="fill" /> Blocage auto HSE
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => onAssign(mission.id, v.id)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                          blocked
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-[#1260EC] hover:bg-[#0A4BD0] text-white'
                        }`}
                      >
                        {blocked ? 'Tester blocage HSE' : 'Affecter'}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#FFF4E5] text-[#784212] font-semibold">
                En attente d’affectation camion par un Armateur sur la Bourse de Fret.
              </div>
            )}
          </div>

          {/* 5. MILESTONES */}
          <div className="tdm-card p-5 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6B7A93]">
              Jalons Corridors
            </h3>
            {mission.milestones.map((ms: any, idx: number) => {
              const isPodStep = ms.code === 'POD_PESEE' || ms.code === 'DEPOTAGE_CLIENT';
              const canValidateThisStep =
                canExecuteFieldProofs || (userRole === 'DONNEUR_ORDRE' && isPodStep);

              return (
                <div
                  key={ms.id}
                  className="px-4 py-2.5 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                        ms.completed ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="font-semibold">{ms.label}</span>
                  </div>
                  {ms.completed ? (
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle size={16} weight="fill" /> Validé
                    </span>
                  ) : (
                    mission.vehicleId &&
                    canValidateThisStep &&
                    ms.code !== 'PV_DEPOTAGE_15C' &&
                    ms.code !== 'RECU_EIR_PARC' && (
                      <button
                        onClick={() => onCompleteMilestone(mission.id, ms.id)}
                        className="px-3 py-1 rounded-lg bg-[#EEF3FB] text-[#1260EC] font-bold"
                      >
                        Valider
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>

          {/* 6. HYDROCARBURES / CONTENEURS PROOFS */}
          {mission.vector === 'HYDROCARBURES' &&
            mission.hydrocarbon &&
            mission.hydrocarbon.totalUnloadedLiters15C === undefined &&
            mission.vehicleId &&
            canExecuteFieldProofs && (
              <div className="tdm-card p-5 space-y-3 bg-[#FFF4E5]/60">
                <div className="font-bold text-[#0F1B33]">
                  Saisie PV de Dépotage & Calcul Freinte 15 °C
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    value={unloadedObs}
                    onChange={(e) => setUnloadedObs(Number(e.target.value))}
                    className="horizon-input"
                  />
                  <input
                    type="number"
                    value={unloadingTemp}
                    onChange={(e) => setUnloadingTemp(Number(e.target.value))}
                    className="horizon-input"
                  />
                </div>
                <div className="text-xs font-semibold">
                  15 °C : {previewUnloaded15.toLocaleString('fr-FR')} L · Freinte {previewFreintePct}%{' '}
                  {previewExceeds ? '(> 0,3% → Note de débit SAP)' : '(Conforme)'}
                </div>
                <button
                  onClick={() =>
                    onRecordDischarge(mission.id, {
                      unloadedLitersObs: unloadedObs,
                      unloadingTempC: unloadingTemp,
                      sealsIntact,
                    })
                  }
                  className="bg-[#1260EC] hover:bg-[#0A4BD0] text-white font-bold px-4 py-2 rounded-xl"
                >
                  Valider PV Dépotage 15 °C
                </button>
              </div>
            )}

          {mission.vector === 'CONTENEURS' && mission.container && (
            <div className="tdm-card p-5 space-y-3">
              {mission.container.eirUploaded ? (
                <div className="p-3.5 rounded-xl bg-[#EAFBF4] text-[#087450] font-bold flex items-center gap-2">
                  <SealCheck size={18} weight="fill" /> Reçu EIR validé ({mission.container.eirReceiptNumber})
                </div>
              ) : canExecuteFieldProofs ? (
                <div className="space-y-3">
                  <div className="font-bold text-[#B55E00] flex items-center gap-1.5">
                    <LockKey size={16} weight="fill" /> Jalon obligatoire EIR (Restitution Parc Vide)
                  </div>
                  <input
                    value={eirNumber}
                    onChange={(e) => setEirNumber(e.target.value)}
                    className="horizon-input font-bold"
                  />
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eirDamage}
                      onChange={(e) => setEirDamage(e.target.checked)}
                    />
                    Réserve / avarie constatée sur EIR
                  </label>
                  {eirDamage && (
                    <input
                      type="number"
                      value={eirPenalty}
                      onChange={(e) => setEirPenalty(Number(e.target.value))}
                      className="horizon-input"
                    />
                  )}
                  <button
                    onClick={() =>
                      onUploadEir(mission.id, {
                        eirReceiptNumber: eirNumber,
                        hasDamage: eirDamage,
                        damagePenaltyXof: eirDamage ? eirPenalty : 0,
                      })
                    }
                    className="bg-[#1260EC] hover:bg-[#0A4BD0] text-white font-bold px-4 py-2 rounded-xl"
                  >
                    Valider Reçu EIR & Débloquer Solde SAP
                  </button>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#FFF4E5] text-[#B55E00] font-semibold">
                  Solde bloqué en attente du reçu EIR de l’armateur.
                </div>
              )}
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="px-7 py-4 bg-[var(--tdm-surface)] border-t border-[var(--tdm-border)] flex items-center justify-between gap-3">
          <div className="text-xs text-[#6B7A93]">
            Statut ERP : <strong className="text-[var(--tdm-text)]">{mission.sapErp.paymentStatus}</strong>
          </div>
          {mission.status === 'CLOSED_SAP' ? (
            <span className="text-xs font-bold text-[#087450] bg-[#EAFBF4] px-3.5 py-2 rounded-xl">
              ✓ {mission.sapErp.freightInvoiceNumber}
            </span>
          ) : canCloseSapErp && mission.vehicleId ? (
            <button
              onClick={() => onCloseSap(mission.id)}
              className="bg-[#1260EC] hover:bg-[#0A4BD0] text-white text-xs font-bold px-5 py-2.5 rounded-xl shadow-sm transition"
            >
              Clôturer Solde & Facturer SAP S/4HANA
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-slate-400">
              Clôture SAP réservée à la Direction DSI
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
