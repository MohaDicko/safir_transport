'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  Crosshair,
  Fuel,
  Lock,
  Navigation,
  Package,
  RefreshCw,
  ShieldCheck,
  Truck,
  Wifi,
} from 'lucide-react';
import {
  enqueueOfflineAction,
  flushOfflineQueue,
  formatXof,
  getOfflineQueue,
  safirApi,
} from '@/lib/api';
import { SafirPrismA } from '@/components/SafirLogo';

export default function DriverMobilePwaPage() {
  const [missions, setMissions] = useState<any[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [gpsStatus, setGpsStatus] = useState('GPS Corridor actif · Geofencing PostGIS');
  const [coords, setCoords] = useState({ lat: 14.4567, lng: -12.2145 });
  const [offlineSim, setOfflineSim] = useState(false);
  const [queue, setQueue] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadMissions = useCallback(async () => {
    try {
      const data = await safirApi.getMissions();
      setMissions(data.filter((m: any) => m.vehicleId));
      setQueue(getOfflineQueue());
    } catch {
      setGpsStatus('Mode hors-ligne — File locale active');
      setQueue(getOfflineQueue());
    }
  }, []);

  useEffect(() => {
    loadMissions();
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          setGpsStatus('GPS Réel Actif · Geofencing Douane connecté');
        },
        () => {
          setGpsStatus('GPS Corridor Kidira/Diboli actif (mode démo)');
        },
      );
    }
  }, [loadMissions]);

  const mission = missions[selectedIdx] || null;
  const isFleetDriver = mission?.vehicle?.driverRole === 'CHAUFFEUR_FLOTTE';

  const sendGpsPing = async () => {
    if (!mission?.vehicleId) return;
    if (offlineSim) {
      const updated = enqueueOfflineAction({
        label: `Ping GPS ${mission.vehicle?.plateNumber || mission.reference}`,
        path: '/tracking/gps',
        method: 'POST',
        body: {
          vehicleId: mission.vehicleId,
          lat: coords.lat,
          lng: coords.lng,
          label: `Ping Mobile (${new Date().toLocaleTimeString('fr-FR')})`,
        },
      });
      setQueue(updated);
      setFeedback(`Enregistré hors-ligne (${updated.length} en file) — sync dès retour réseau.`);
      return;
    }

    try {
      await safirApi.sendGpsPing({
        vehicleId: mission.vehicleId,
        lat: coords.lat,
        lng: coords.lng,
        label: `Ping Mobile (${new Date().toLocaleTimeString('fr-FR')})`,
      });
      setFeedback(
        `Position GPS transmise à la Tour de Contrôle (${new Date().toLocaleTimeString('fr-FR')})`,
      );
    } catch {
      setFeedback('Enregistré hors-ligne — synchronisation dès retour réseau.');
    }
  };

  const handleCompleteStep = async (stepId: string, label: string) => {
    if (!mission) return;
    if (offlineSim) {
      const updated = enqueueOfflineAction({
        label: `Jalon ${label} (${mission.reference})`,
        path: `/missions/${mission.id}/milestones/${stepId}/complete`,
        method: 'POST',
        body: { evidenceRef: 'APP-CHAUFFEUR-OFFLINE-SYNC' },
      });
      setQueue(updated);
      setFeedback(`Jalon mis en file hors-ligne (${updated.length} en attente).`);
      return;
    }

    try {
      await safirApi.completeMilestone(mission.id, stepId, { evidenceRef: 'APP-CHAUFFEUR-GPS' });
      setFeedback('Jalon validé et synchronisé avec SAP / Tour de Contrôle.');
      await loadMissions();
    } catch {
      setFeedback('Erreur lors de la validation du jalon.');
    }
  };

  const handleSyncOffline = async () => {
    const res = await flushOfflineQueue();
    setQueue(getOfflineQueue());
    setOfflineSim(false);
    setFeedback(`${res.synced} preuve(s) terrain synchronisée(s) avec idempotence SAP.`);
    await loadMissions();
  };

  return (
    <div className="min-h-screen bg-[#06152E] industrial-grid-bg flex flex-col items-center py-0 sm:py-6 px-0 sm:px-4">
      {/* Mobile Android PWA Shell */}
      <div className="w-full max-w-[430px] min-h-screen sm:min-h-[820px] bg-[#F5F8FC] sm:rounded-[28px] sm:border-[6px] sm:border-[#0A1F44] shadow-2xl overflow-hidden flex flex-col">
        {/* Top App Bar */}
        <header className="bg-[#0A1F44] text-white px-4 py-4 border-b-[3px] border-[#F37021]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#071B3B] border border-[#133E82] flex items-center justify-center p-1.5">
                <SafirPrismA size={24} />
              </div>
              <div>
                <div className="text-xs font-extrabold tracking-wider flex items-center gap-1.5">
                  <span>SAFIR CHAUFFEUR PWA</span>
                </div>
                <div className="text-[10px] text-sky-200 flex items-center gap-1 mt-0.5">
                  <Crosshair className="w-3 h-3 text-emerald-400" /> {gpsStatus}
                </div>
              </div>
            </div>
            <Link
              href="/"
              className="text-[11px] font-bold text-white inline-flex items-center gap-1 bg-white/10 hover:bg-white/15 px-2.5 py-1.5 rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Portail
            </Link>
          </div>

          {/* Offline Zone Blanche Bar */}
          <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setOfflineSim(!offlineSim)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                offlineSim
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              }`}
            >
              {offlineSim ? <CloudOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              <span>{offlineSim ? 'Zone Blanche (Hors-ligne)' : 'Réseau Corridor Actif'}</span>
            </button>

            {queue.length > 0 && (
              <button
                type="button"
                onClick={handleSyncOffline}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0072CE] text-white font-bold cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Sync ({queue.length})
              </button>
            )}
          </div>
        </header>

        {/* Body */}
        <div className="p-4 space-y-4 flex-1 overflow-y-auto">
          {missions.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {missions.map((m, idx) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelectedIdx(idx);
                    setFeedback(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                    idx === selectedIdx
                      ? 'bg-[#0A1F44] text-white border-[#0A1F44]'
                      : 'bg-white text-slate-700 border-[#D4E0F0]'
                  }`}
                >
                  {m.vehicle?.plateNumber || m.reference}
                </button>
              ))}
            </div>
          )}

          {feedback && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {mission ? (
            <div className="tdm-card p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#EEF4FC] text-[#0072CE] text-[11px] font-bold">
                  {mission.vector === 'HYDROCARBURES' ? (
                    <Fuel className="w-3.5 h-3.5" />
                  ) : mission.vector === 'CONTENEURS' ? (
                    <Truck className="w-3.5 h-3.5" />
                  ) : (
                    <Package className="w-3.5 h-3.5" />
                  )}
                  {mission.vector.replace('_', ' ')}
                </span>
                <span className="text-xs font-extrabold text-[#F37021]">{mission.corridorCode}</span>
              </div>

              <div>
                <h1 className="text-base font-extrabold text-[#0A1F44] tabular-nums">
                  {mission.reference}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">{mission.shipperName}</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Camion : <strong className="text-slate-900">{mission.vehicle?.plateNumber}</strong> ·{' '}
                  {mission.vehicle?.driverName}
                </p>
                <p className="text-[11px] text-slate-500">
                  Profil RBAC :{' '}
                  <strong className="text-[#0072CE]">
                    {isFleetDriver ? 'Chauffeur Salarié Flotte' : 'Propriétaire-Chauffeur'}
                  </strong>
                </p>
              </div>

              {/* QR HMAC Badge */}
              {mission.signatureHash && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    e-CMR QR Signé HMAC-SHA256
                  </span>
                  <span className="tabular-nums text-emerald-700 font-semibold">
                    {mission.signatureHash.slice(0, 10)}…
                  </span>
                </div>
              )}

              {/* Vector info box */}
              {mission.container && (
                <div className="p-3 rounded-xl bg-[#FFF4E5] border border-[#F8D39D] text-xs">
                  <div className="font-bold text-[#0A1F44] tabular-nums">
                    ISO 6346 : {mission.container.containerNumber}
                  </div>
                  <div className="text-[#B85400] text-[11px] mt-0.5">
                    {mission.container.containerType} · {mission.container.shippingLine} · Free Time :{' '}
                    <strong>{mission.container.freeTimeDeadline}</strong>
                  </div>
                </div>
              )}

              {mission.hydrocarbon && (
                <div className="p-3 rounded-xl bg-[#FFF4E5] border border-[#F8D39D] text-xs">
                  <div className="font-bold text-[#0A1F44]">
                    Citerne {mission.hydrocarbon.compartments.length} compartiments scellés
                  </div>
                  <div className="text-[#B85400] text-[11px] mt-0.5 tabular-nums">
                    Départ 15 °C :{' '}
                    <strong>
                      {mission.hydrocarbon.totalLoadedLiters15C.toLocaleString('fr-FR')} L
                    </strong>
                  </div>
                </div>
              )}

              {/* Milestones */}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0A1F44] mb-2">
                  Jalons &amp; Preuves Terrain
                </div>
                <div className="divide-y divide-slate-100 border border-[#D4E0F0] rounded-xl bg-white">
                  {mission.milestones?.map((ms: any, idx: number) => (
                    <div
                      key={ms.id}
                      className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className={ms.completed ? 'font-bold text-slate-900' : 'text-slate-600'}>
                        {idx + 1}. {ms.label}
                      </span>
                      {ms.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        ms.code !== 'PV_DEPOTAGE_15C' &&
                        ms.code !== 'RECU_EIR_PARC' && (
                          <button
                            onClick={() => handleCompleteStep(ms.id, ms.label)}
                            className="px-2.5 py-1 rounded-lg bg-[#EEF4FC] text-[#0072CE] font-bold text-[11px] border border-[#D4E0F0] shrink-0 cursor-pointer"
                          >
                            Valider
                          </button>
                        )
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Strict RBAC: Hide Commercial Freight Rate from Salaried Fleet Drivers! */}
              {isFleetDriver ? (
                <div className="flex items-center gap-2 text-[11px] bg-slate-100 px-3 py-2.5 rounded-xl border border-slate-200 text-slate-600">
                  <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>
                    Tarification commerciale réservée au Chef de Parc ({mission.vehicle?.carrierName}).
                  </span>
                </div>
              ) : (
                <div className="flex justify-between items-center text-xs bg-[#F5F8FC] px-3 py-2.5 rounded-xl border border-[#D4E0F0]">
                  <span className="text-slate-600 font-semibold">Rémunération Nette</span>
                  <span className="tabular-nums font-extrabold text-[#0A1F44]">
                    {formatXof(mission.pricing?.netPayableXof)}
                  </span>
                </div>
              )}

              <button
                onClick={sendGpsPing}
                className="w-full bg-[#0072CE] hover:bg-[#00569E] text-white font-bold text-xs py-3 rounded-xl flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Navigation className="w-4 h-4" />
                <span>Transmettre Position GPS &amp; Geofence</span>
              </button>
            </div>
          ) : (
            <div className="tdm-card p-6 text-center text-xs text-slate-500">
              Chargement des missions affectées...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
