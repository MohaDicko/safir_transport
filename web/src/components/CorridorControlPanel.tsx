'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Navigation,
  QrCode,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import {
  enqueueOfflineAction,
  flushOfflineQueue,
  getOfflineQueue,
  safirApi,
} from '@/lib/api';
import { PlateBadge } from './ShipmentCard';

interface CorridorControlPanelProps {
  missions: any[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export default function CorridorControlPanel({
  missions,
  onRefresh,
  onToast,
}: CorridorControlPanelProps) {
  const [selectedMissionId, setSelectedMissionId] = useState<string>(missions[0]?.id || '');
  const [qrInput, setQrInput] = useState<string>(missions[0]?.qrToken || '');
  const [checkpointName, setCheckpointName] = useState<string>('Poste Frontière Kidira / Diboli');
  const [autoValidateStep, setAutoValidateStep] = useState<boolean>(true);
  const [verifyResult, setVerifyResult] = useState<any | null>(null);
  const [verifyError, setVerifyError] = useState<string>('');
  const [offlineSim, setOfflineSim] = useState<boolean>(false);
  const [queue, setQueue] = useState<any[]>([]);
  const [syncing, setSyncing] = useState<boolean>(false);

  useEffect(() => {
    setQueue(getOfflineQueue());
  }, []);

  useEffect(() => {
    if (!selectedMissionId && missions[0]) {
      setSelectedMissionId(missions[0].id);
      setQrInput(missions[0].qrToken || '');
    }
  }, [missions, selectedMissionId]);

  const currentMission = missions.find((m) => m.id === selectedMissionId) || missions[0];

  function handlePickMission(id: string) {
    setSelectedMissionId(id);
    const found = missions.find((m) => m.id === id);
    if (found?.qrToken) {
      setQrInput(found.qrToken);
    }
    setVerifyResult(null);
    setVerifyError('');
  }

  async function handleVerifyQr() {
    setVerifyError('');
    setVerifyResult(null);

    if (offlineSim) {
      const updated = enqueueOfflineAction({
        label: `Contrôle QR ${currentMission?.reference || 'Corridor'} (${checkpointName})`,
        path: '/missions/verify-qr',
        method: 'POST',
        body: {
          qrToken: qrInput,
          checkpointName,
          autoValidateNextMilestone: autoValidateStep,
        },
      });
      setQueue(updated);
      onToast(
        `Zone blanche active : contrôle enregistré dans la file locale hors-ligne (${updated.length} en attente).`,
      );
      return;
    }

    try {
      const res = await safirApi.verifyWaybillQr({
        qrToken: qrInput,
        checkpointName,
        autoValidateNextMilestone: autoValidateStep,
      });
      setVerifyResult(res);
      onToast(
        res.validatedMilestone
          ? `QR authentifié HMAC-SHA256 — Jalon « ${res.validatedMilestone} » validé.`
          : `QR authentifié HMAC-SHA256 (${res.envelope.reference}).`,
      );
      await onRefresh();
    } catch (err: any) {
      setVerifyError(err.message || 'Signature QR invalide');
    }
  }

  async function handleFlushOffline() {
    setSyncing(true);
    try {
      const res = await flushOfflineQueue();
      setQueue(getOfflineQueue());
      setOfflineSim(false);
      onToast(`${res.synced} opération(s) hors-ligne synchronisée(s) avec idempotence SAP.`);
      await onRefresh();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner with Offline Simulation Toggle */}
      <div className="rounded-2xl bg-[#0A1F44] text-white p-6 tdm-orange-corner flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F37021]">
            Poste de Piste, Douane TRIE &amp; Tablette Corridor PWA
          </span>
          <h1 className="text-xl font-extrabold tracking-tight mt-0.5">
            Contrôle Cryptographique e-CMR / QR &amp; Résilience Zone Blanche
          </h1>
          <p className="text-xs text-sky-200/85 mt-1 max-w-2xl">
            Vérification anti-fraude par signature <code className="text-sky-300">HMAC-SHA256</code>,
            lecture métrologique 15 °C / ISO 6346 et synchronisation différée idempotente (Kidira,
            Zégoua, Kourémalé, Cinkassé).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 mr-4">
          <button
            type="button"
            onClick={() => setOfflineSim(!offlineSim)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              offlineSim
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-white/10 text-white border-white/20 hover:bg-white/15'
            }`}
          >
            {offlineSim ? <CloudOff className="w-4 h-4" /> : <Wifi className="w-4 h-4 text-emerald-400" />}
            <span>{offlineSim ? 'Mode Hors-Ligne Actif (Zone Blanche)' : 'Réseau 4G/Starlink Connecté'}</span>
          </button>

          {queue.length > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={handleFlushOffline}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Synchroniser file ({queue.length})</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: QR Scanner & Anti-Fraud Control */}
        <div className="lg:col-span-7 tdm-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#0072CE]/10 text-[#0072CE] flex items-center justify-center">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-[var(--tdm-text)]">
                  Scanner ou vérifier un Jeton QR Feuille de Route
                </h2>
                <p className="text-xs text-[var(--tdm-muted)]">
                  Sélectionnez un convoi ou testez une altération de signature pour vérifier le blocage anti-fraude.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-[var(--tdm-muted)] mb-1">
                Convoi présenté au poste
              </label>
              <select
                value={selectedMissionId}
                onChange={(e) => handlePickMission(e.target.value)}
                className="horizon-input text-xs font-semibold"
              >
                {missions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.reference} · {m.vehicle?.plateNumber || 'Non affecté'} ({m.corridorCode})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-[var(--tdm-muted)] mb-1">
                Poste de contrôle actif
              </label>
              <select
                value={checkpointName}
                onChange={(e) => setCheckpointName(e.target.value)}
                className="horizon-input text-xs font-semibold"
              >
                <option value="Poste Frontière Kidira / Diboli">Kidira / Diboli (Dakar–Bamako)</option>
                <option value="Poste Frontière Pogo / Zégoua">Pogo / Zégoua (Abidjan–Bamako)</option>
                <option value="Poste Frontière Kourémalé">Kourémalé (Conakry–Bamako)</option>
                <option value="Poste Frontière Cinkassé / Hérémakono">Cinkassé (Lomé–Bamako)</option>
                <option value="Guérite Hub Bamako (Sotuba)">Guérite Hub Bamako (Sotuba)</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-[var(--tdm-muted)]">
                Jeton cryptographique lu (`SAFIR-QR.&lt;payload&gt;.&lt;hmac&gt;`)
              </label>
              <button
                type="button"
                onClick={() => {
                  if (qrInput) {
                    setQrInput(qrInput.slice(0, -4) + 'dead');
                    setVerifyResult(null);
                  }
                }}
                className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
              >
                Simuler falsification QR
              </button>
            </div>
            <textarea
              rows={3}
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              className="horizon-input text-xs tabular-nums"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--tdm-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoValidateStep}
              onChange={(e) => setAutoValidateStep(e.target.checked)}
            />
            <span>Valider automatiquement le prochain jalon corridor sur authentification réussie</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleVerifyQr}
              className="flex-1 min-w-[200px] py-3 rounded-xl bg-[#0072CE] hover:bg-[#00569E] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Contrôler Signature HMAC-SHA256</span>
            </button>

            {currentMission?.qrToken && (
              <button
                type="button"
                onClick={() => {
                  setQrInput(currentMission.qrToken);
                  setVerifyError('');
                }}
                className="px-4 py-3 rounded-xl border border-[var(--tdm-border)] bg-[var(--tdm-surface-muted)] text-xs font-bold text-[var(--tdm-text)] cursor-pointer"
              >
                Restaurer QR officiel
              </button>
            )}
          </div>

          {verifyError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-start gap-2.5"
            >
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <div>BLOCAGE SÉCURITÉ POSTE CORRIDOR</div>
                <div className="font-medium mt-0.5">{verifyError}</div>
              </div>
            </div>
          )}

          {verifyResult && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  AUTHENTICITÉ CERTIFIÉE ({verifyResult.algorithm})
                </span>
                <span className="tabular-nums text-[11px] font-bold text-emerald-700">
                  Empreinte : {verifyResult.signaturePrefix?.slice(0, 12)}…
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[var(--tdm-text)] pt-1">
                <div>
                  <strong>Mission :</strong> {verifyResult.envelope.reference}
                </div>
                <div>
                  <strong>Camion :</strong> {verifyResult.envelope.plateNumber}
                </div>
                <div>
                  <strong>Donneur d’ordre :</strong> {verifyResult.envelope.shipperName}
                </div>
                <div>
                  <strong>Document :</strong> {verifyResult.envelope.documentRef}
                </div>
              </div>
              {verifyResult.validatedMilestone && (
                <div className="pt-2 border-t border-emerald-500/20 font-bold text-[#0072CE]">
                  Jalon validé automatiquement : {verifyResult.validatedMilestone}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Industrial LCD Terminal Readout + Offline Queue */}
        <div className="lg:col-span-5 space-y-4">
          {currentMission && (
            <div className="lcd-terminal-display p-5 text-white space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-sky-400">
                    TERMINAL MÉTROLOGIQUE DE PISTE
                  </div>
                  <div className="text-sm font-black mt-0.5">{currentMission.reference}</div>
                </div>
                {currentMission.vehicle && (
                  <PlateBadge plate={currentMission.vehicle.plateNumber} />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">
                    Vecteur / Corridor
                  </div>
                  <div className="text-sm font-extrabold text-amber-300 mt-1">
                    {currentMission.vector} · {currentMission.corridorCode}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">
                    Charge Contrôlée
                  </div>
                  <div className="text-sm font-extrabold text-emerald-400 mt-1 tabular-nums">
                    {currentMission.hydrocarbon
                      ? `${currentMission.hydrocarbon.totalLoadedLiters15C.toLocaleString('fr-FR')} L @15°C`
                      : currentMission.container
                      ? `VGM ${currentMission.container.vgmTons} T`
                      : `${currentMission.dryFreight?.declaredWeightTons || 30} T Net`}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  Jalons Corridor ({currentMission.milestones?.filter((s: any) => s.completed).length}/
                  {currentMission.milestones?.length})
                </div>
                {currentMission.milestones?.map((ms: any, idx: number) => (
                  <div
                    key={ms.id}
                    className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-slate-900/60"
                  >
                    <span className={ms.completed ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
                      {idx + 1}. {ms.label}
                    </span>
                    <span className="text-[10px] font-bold">
                      {ms.completed ? 'VALIDÉ' : 'EN ATTENTE'}
                    </span>
                  </div>
                ))}
              </div>

              {currentMission.vehicleId && (
                <button
                  type="button"
                  onClick={async () => {
                    if (offlineSim) {
                      const updated = enqueueOfflineAction({
                        label: `Ping GPS ${currentMission.vehicle?.plateNumber || currentMission.reference}`,
                        path: '/tracking/gps',
                        method: 'POST',
                        body: {
                          vehicleId: currentMission.vehicleId,
                          lat: 14.4567,
                          lng: -12.2145,
                          label: `${checkpointName} (${new Date().toLocaleTimeString('fr-FR')})`,
                        },
                      });
                      setQueue(updated);
                      onToast('Ping GPS stocké hors-ligne en attente de réseau.');
                      return;
                    }
                    await safirApi.sendGpsPing({
                      vehicleId: currentMission.vehicleId,
                      lat: 14.4567,
                      lng: -12.2145,
                      label: `${checkpointName} (${new Date().toLocaleTimeString('fr-FR')})`,
                    });
                    onToast(`Position GPS transmise depuis ${checkpointName}.`);
                    await onRefresh();
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#F37021] hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Émettre Pointage GPS Geofence</span>
                </button>
              )}
            </div>
          )}

          {/* Offline Queue Card */}
          <div className="tdm-card p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[var(--tdm-text)]">
                File d’attente Zone Blanche ({queue.length})
              </h3>
              <span className="text-[11px] font-semibold text-[var(--tdm-muted)]">
                Clés X-Idempotency-Key actives
              </span>
            </div>
            {queue.length === 0 ? (
              <p className="text-[var(--tdm-muted)]">
                Aucune écriture en attente — toutes les preuves terrain sont synchronisées avec SAP BTP.
              </p>
            ) : (
              <div className="space-y-2">
                {queue.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[var(--tdm-text)]">{item.label}</div>
                      <div className="text-[10px] text-[var(--tdm-muted)] tabular-nums">
                        {item.idempotencyKey}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 text-[10px] font-bold">
                      EN FILE
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
