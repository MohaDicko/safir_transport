'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChartBar } from '@phosphor-icons/react';

interface AnalyticsPanelProps {
  missions: any[];
}

export default function AnalyticsPanel({ missions }: AnalyticsPanelProps) {
  const vectors = [
    { key: 'FRET_SEC', label: 'Fret Sec' },
    { key: 'HYDROCARBURES', label: 'Hydrocarbures' },
    { key: 'CONTENEURS', label: 'Conteneurs' },
  ];

  const data = vectors.map((v) => {
    const items = missions.filter((m) => m.vector === v.key);
    const brutM =
      Math.round(
        (items.reduce((acc, m) => acc + (m.pricing?.grossTotalXof || 0), 0) / 1_000_000) * 100,
      ) / 100;
    const netM =
      Math.round(
        (items.reduce((acc, m) => acc + (m.pricing?.netPayableXof || 0), 0) / 1_000_000) * 100,
      ) / 100;
    return {
      name: v.label,
      'Fret Brut (M FCFA)': brutM,
      'Net SAP (M FCFA)': netM,
    };
  });

  return (
    <div className="horizon-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-saphir-50 text-saphir-700 flex items-center justify-center">
            <ChartBar size={18} weight="duotone" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Synthèse Financière & Netting SAP
            </h3>
            <p className="text-[11px] text-slate-500">
              Engagements Fret Brut vs Net à Payer (Millions FCFA)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-600 font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-saphir-700 inline-block" /> Brut
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emeraude-600 inline-block" /> Net SAP
          </span>
        </div>
      </div>

      <div className="h-[205px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={6} margin={{ top: 6, right: 10, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#eef2f6" vertical={false} />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
              axisLine={{ stroke: '#dde3ec' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
              unit="M"
            />
            <Tooltip
              cursor={{ fill: '#f2f5f9' }}
              contentStyle={{
                borderRadius: 8,
                border: '1px solid #dde3ec',
                fontSize: 12,
                boxShadow: '0 8px 20px rgba(11,37,69,0.08)',
              }}
            />
            <Bar dataKey="Fret Brut (M FCFA)" fill="#133C6B" radius={[4, 4, 0, 0]} maxBarSize={34} />
            <Bar dataKey="Net SAP (M FCFA)" fill="#0E7C5B" radius={[4, 4, 0, 0]} maxBarSize={34} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
