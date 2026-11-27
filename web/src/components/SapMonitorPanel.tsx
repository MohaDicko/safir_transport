'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronRight,
  Radio,
  RefreshCw,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { safirApi } from '@/lib/api';

interface SapMonitorPanelProps {
  canTriggerWebhook?: boolean;
  onImportSafirCommerce?: () => Promise<void>;
}

export default function SapMonitorPanel({
  canTriggerWebhook = false,
  onImportSafirCommerce,
}: SapMonitorPanelProps) {
  const [activeTab, setActiveTab] = useState<'sap' | 'events'>('sap');
  const [sapLogs, setSapLogs] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replayingId, setReplayingId] = useState<string | null>(null);
  const [replayNotice, setReplayNotice] = useState<string>('');

  const load = useCallback(async () => {
    try {
      const [logs, evts] = await Promise.all([
        safirApi.getSapLogs(40),
        safirApi.getSapEventMesh(40),
      ]);
      setSapLogs(Array.isArray(logs) ? logs : []);
      setEvents(Array.isArray(evts) ? evts : []);
    } catch {
      setSapLogs([]);
      setEvents([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleReplay(e: React.MouseEvent, logId: string, flowName: string) {
    e.stopPropagation();
    setReplayingId(logId);
    setReplayNotice('');
    try {
      const res = await safirApi.replaySapLog(logId);
      setReplayNotice(
        `Flux ${flowName} rejoué avec succès en toute idempotence (Rejeu n°${res.replayCount} · ERP ${res.replayedResult?.erpType} · ${res.replayedResult?.latencyMs} ms).`,
      );
      await load();
    } catch (err: any) {
      setReplayNotice(`Échec du rejeu : ${err.message}`);
    } finally {
      setReplayingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Executive Navy SAP BTP Header */}
      <div className="rounded-2xl bg-[#0A1F44] text-white border border-[#1d355e] tdm-orange-corner p-6 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#F37021]">
            Supervision Technique DSI · SAP BTP Kyma Runtime
          </p>
          <h1 className="text-xl font-extrabold text-white tracking-tight mt-0.5">
            SAP Integration Suite &amp; SAP Event Mesh
          </h1>
          <p className="text-xs text-sky-200/85 mt-1 max-w-2xl">
            Audit des appels synchrones SAP S/4HANA (OData v4) et SAP Business One (Service Layer v2),
            rejeu unitaire idempotent DSI et passerelle événementielle Safir Commerce ↔ Safir Transport.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 mr-5">
          {canTriggerWebhook && onImportSafirCommerce && (
            <button
              type="button"
              onClick={async () => {
                await onImportSafirCommerce();
                await load();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0072CE] hover:bg-[#0058A3] text-white text-xs font-bold shadow-sm transition cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-[#F37021]" />
              <span>Importer ordre Safir Commerce (EDA)</span>
            </button>
          )}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualiser les journaux</span>
          </button>
        </div>
      </div>

      {replayNotice && (
        <div
          role="status"
          aria-live="polite"
          className="px-4 py-3 rounded-xl bg-[#EEF4FC] border border-[#D8E6F8] text-[#0A1F44] text-xs font-bold"
        >
          {replayNotice}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-2xl p-1.5 inline-flex flex-wrap items-center gap-1 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab('sap')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'sap'
              ? 'bg-[#0A1F44] text-white shadow-sm'
              : 'text-[var(--tdm-muted)] hover:bg-[var(--tdm-surface-muted)]'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Flux SAP Integration Suite ({sapLogs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('events')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'events'
              ? 'bg-[#0A1F44] text-white shadow-sm'
              : 'text-[var(--tdm-muted)] hover:bg-[var(--tdm-surface-muted)]'
          }`}
        >
          <Radio className="w-3.5 h-3.5" />
          <span>Broker SAP Event Mesh ({events.length})</span>
        </button>
      </div>

      {activeTab === 'sap' ? (
        <div className="tdm-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--tdm-border)]">
            <h2 className="text-sm font-extrabold text-[var(--tdm-text)]">
              Appels ERP tracés (S/4HANA OData v4 &amp; SAP B1 Service Layer v2)
            </h2>
            <p className="text-xs text-[var(--tdm-muted)] mt-0.5">
              Cliquez sur une écriture pour inspecter la charge utile JSON complète ou déclencher un
              rejeu unitaire idempotent.
            </p>
          </div>

          <div className="divide-y divide-[var(--tdm-border)]">
            {sapLogs.map((log) => {
              const isOpen = expandedId === log.id;
              return (
                <div key={log.id}>
                  <div
                    onClick={() => setExpandedId(isOpen ? null : log.id)}
                    className="w-full px-5 py-3.5 hover:bg-[var(--tdm-surface-muted)] transition-colors flex flex-wrap items-center justify-between gap-3 text-left text-xs cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-[var(--tdm-muted)]" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-[var(--tdm-muted)]" />
                      )}
                      <span className="font-bold text-[var(--tdm-text)]">{log.flowName}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                          log.sapErpType === 'S4HANA'
                            ? 'bg-[#0072CE]/15 text-[#0072CE]'
                            : 'bg-[#F37021]/15 text-[#D95B08]'
                        }`}
                      >
                        {log.sapErpType}
                      </span>
                      <span className="px-2 py-0.5 rounded-md border border-[var(--tdm-border)] text-[10px] font-bold text-[var(--tdm-muted)]">
                        {log.exchangeMode} · {log.executionMode}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-extrabold">
                        {log.status}
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--tdm-muted)]">
                        Dossier {log.missionRef}
                      </span>
                      {log.replayCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-[#EEF4FC] text-[#0072CE] text-[10px] font-extrabold">
                          Rejoué {log.replayCount}x
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-[var(--tdm-muted)] tabular-nums font-semibold">
                        {log.latencyMs ?? 19} ms ·{' '}
                        {log.createdAt
                          ? new Date(log.createdAt).toLocaleTimeString('fr-FR')
                          : '10:00:00'}
                      </span>
                      <button
                        type="button"
                        disabled={replayingId === log.id}
                        onClick={(e) => handleReplay(e, log.id, log.flowName)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--tdm-border)] bg-[var(--tdm-surface)] hover:border-[#0072CE] text-[var(--tdm-text)] text-[11px] font-bold transition cursor-pointer disabled:opacity-60"
                      >
                        <RotateCcw className="w-3 h-3 text-[#0072CE]" />
                        <span>{replayingId === log.id ? 'Rejeu...' : 'Rejouer'}</span>
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="px-5 py-4 bg-[#07142b] text-slate-200 text-[11px] space-y-3 border-t border-slate-800">
                      <div className="text-sky-300 font-semibold break-all">
                        Endpoint : {log.endpoint}
                      </div>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <div>
                          <div className="text-slate-400 mb-1.5 uppercase text-[10px] font-bold tracking-wider">
                            Request Payload (JSON)
                          </div>
                          <pre className="bg-slate-950 border border-slate-800 p-3 rounded-xl overflow-x-auto tabular-nums">
                            {JSON.stringify(log.request, null, 2)}
                          </pre>
                        </div>
                        <div>
                          <div className="text-slate-400 mb-1.5 uppercase text-[10px] font-bold tracking-wider">
                            SAP Response Payload (JSON)
                          </div>
                          <pre className="bg-slate-950 border border-slate-800 p-3 rounded-xl overflow-x-auto tabular-nums">
                            {JSON.stringify(log.response, null, 2)}
                          </pre>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="tdm-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--tdm-border)]">
            <h2 className="text-sm font-extrabold text-[var(--tdm-text)]">
              Broker Événementiel SAP Event Mesh (EDA)
            </h2>
            <p className="text-xs text-[var(--tdm-muted)] mt-0.5">
              Événements asynchrones échangés entre Safir Commerce, PostGIS Geofencing et Safir Transport.
            </p>
          </div>
          <div className="p-5 space-y-3">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="border border-[var(--tdm-border)] rounded-xl overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-[var(--tdm-surface-muted)] border-b border-[var(--tdm-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[var(--tdm-text)]">{ev.eventType}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-extrabold">
                      {ev.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--tdm-muted)] tabular-nums">
                    {ev.publishedAt ? new Date(ev.publishedAt).toLocaleString('fr-FR') : ''}
                  </span>
                </div>
                <pre className="p-3.5 bg-[#07142b] text-slate-200 text-[11px] overflow-x-auto tabular-nums">
                  {JSON.stringify(ev.payload, null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
