'use client';

import React from 'react';
import {
  ArrowRight,
  CheckCircle,
  ClockCountdown,
  Drop,
  GasPump,
  LockKey,
  MapPin,
  Package,
  SealCheck,
  ShippingContainer,
  Star,
  Truck,
} from '@phosphor-icons/react';
import { formatXof } from '@/lib/api';
import { WebUserRole } from './TandemLogin';

export function PlateBadge({ plate }: { plate: string }) {
  const country = plate.endsWith('MD')
    ? 'ML'
    : plate.startsWith('DK')
    ? 'SN'
    : plate.startsWith('TG')
    ? 'TG'
    : 'CI';
  return (
    <span className="inline-flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden font-mono text-[11px] font-bold text-[#0A1F44] shadow-sm">
      <span className="bg-[#0D5BD7] text-white px-1.5 py-0.5 text-[9px] font-extrabold">
        {country}
      </span>
      <span className="px-2 py-0.5">{plate}</span>
    </span>
  );
}

interface ShipmentCardProps {
  mission: any;
  corridor?: any;
  role: WebUserRole;
  onOpen: () => void;
  onRate?: (vehicle: any) => void;
}

export default function ShipmentCard({
  mission,
  corridor,
  role,
  onOpen,
  onRate,
}: ShipmentCardProps) {
  const doneCount = mission.milestones.filter((ms: any) => ms.completed).length;
  const totalCount = mission.milestones.length;
  const pct = Math.round((doneCount / totalCount) * 100);
  const isEirBlocked = mission.sapErp.paymentStatus === 'BLOCKED_EIR';
  const isPublished = mission.status === 'PUBLISHED';
  const isClosed = mission.status === 'CLOSED_SAP';

  const VectorIcon =
    mission.vector === 'HYDROCARBURES'
      ? GasPump
      : mission.vector === 'CONTENEURS'
      ? ShippingContainer
      : Package;

  const vectorStyle =
    mission.vector === 'HYDROCARBURES'
      ? 'bg-[#FFF4E5] text-[#B85400] border-[#F8D39D]'
      : mission.vector === 'CONTENEURS'
      ? 'bg-[#EAFBF4] text-[#087450] border-[#C9F3E2]'
      : 'bg-[#EEF4FC] text-[#0D5BD7] border-[#D8E6F8]';

  let actionLabel = 'Détails dossier';
  if (role === 'ARMATEUR_FLOTTE' && isPublished) actionLabel = 'Affecter un camion';
  else if (role === 'ARMATEUR_FLOTTE' && isEirBlocked) actionLabel = 'Déposer Reçu EIR';
  else if (
    role === 'ARMATEUR_FLOTTE' &&
    mission.vector === 'HYDROCARBURES' &&
    mission.hydrocarbon?.totalUnloadedLiters15C === undefined
  ) {
    actionLabel = 'Saisir PV 15 °C';
  } else if (role === 'DSI_ADMIN' && !isClosed && !isPublished) {
    actionLabel = 'Auditer & Clôturer SAP';
  } else if (role === 'DONNEUR_ORDRE') {
    actionLabel = 'Suivre expédition';
  }

  return (
    <div
      onClick={onOpen}
      className="tdm-card p-5 hover:shadow-lg cursor-pointer transition group"
    >
      {/* TOP ROW: Vector + Reference + Status Badges + Amount FCFA */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-bold ${vectorStyle}`}>
            <VectorIcon size={15} weight="duotone" />
            <span>
              {mission.vector === 'HYDROCARBURES'
                ? 'Citernes Hydrocarbures'
                : mission.vector === 'CONTENEURS'
                ? 'Conteneur Maritime'
                : 'Fret Sec (e-CMR)'}
            </span>
          </div>

          <span className="font-mono text-sm font-extrabold text-saphir-900">
            {mission.reference}
          </span>

          {isEirBlocked ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">
              <LockKey size={13} weight="fill" /> Paiement bloqué · EIR requis
            </span>
          ) : isClosed ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAFBF4] text-[#087450] text-[11px] font-bold">
              <CheckCircle size={13} weight="fill" /> Facturé SAP ({mission.sapErp.freightInvoiceNumber})
            </span>
          ) : isPublished ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF4FC] text-[#0D5BD7] text-[11px] font-bold">
              Appel d’offres ouvert
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EEF4FC] text-[#0D5BD7] text-[11px] font-bold">
              En transit corridor
            </span>
          )}
        </div>

        <div className="text-right">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {role === 'ARMATEUR_FLOTTE' ? 'Rémunération Nette' : 'Montant Net SAP'}
          </div>
          <div className="font-mono text-base font-extrabold text-saphir-900 tabular-nums">
            {formatXof(mission.pricing.netPayableXof)}
          </div>
          {mission.pricing.penaltiesXof > 0 && (
            <div className="font-mono text-[11px] font-bold text-red-600">
              Retenue : -{formatXof(mission.pricing.penaltiesXof)}
            </div>
          )}
        </div>
      </div>

      {/* MIDDLE ROW: VISUAL LOGISTICS CORRIDOR ROUTE + CARGO SPECS */}
      <div className="mt-4 p-3.5 rounded-2xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        {/* Origin -> Customs Border -> Hub Bamako */}
        <div className="lg:col-span-7 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase text-slate-400">Départ</div>
            <div className="text-xs font-extrabold text-saphir-900 truncate">
              {corridor?.originPort || mission.corridorCode}
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center px-2">
            <div className="text-[10px] font-semibold text-[#D97706] flex items-center gap-1">
              <MapPin size={11} weight="fill" /> Douane {corridor?.borderPost || 'Corridor'}
            </div>
            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden my-1">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(10, pct)}%`,
                  background: 'linear-gradient(90deg, #0D5BD7 0%, #38BDF8 100%)',
                }}
              />
            </div>
            <div className="text-[10px] font-mono text-slate-400">
              {corridor ? `${corridor.distanceKm} km · ~${corridor.estimatedDays} j` : mission.corridorCode} ({doneCount}/{totalCount} jalons)
            </div>
          </div>

          <div className="text-right min-w-0">
            <div className="text-[10px] font-bold uppercase text-slate-400">Arrivée</div>
            <div className="text-xs font-extrabold text-saphir-900 truncate">
              Hub Bamako
            </div>
          </div>
        </div>

        {/* Cargo Technical Spec Summary */}
        <div className="lg:col-span-5 lg:border-l border-[var(--tdm-border)] lg:pl-4 text-xs space-y-1">
          <div className="font-bold text-saphir-900 truncate">
            Donneur d’ordre : {mission.shipperName}
          </div>
          {mission.container && (
            <div className="text-slate-500 flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-slate-700">
                {mission.container.containerNumber}
              </span>
              <span>· {mission.container.containerType}</span>
              <span>· VGM {mission.container.vgmTons} t</span>
              {mission.container.freeTimeAlertLevel !== 'OK' && !mission.container.eirUploaded && (
                <span className="inline-flex items-center gap-1 text-[#D97706] font-bold">
                  <ClockCountdown size={13} weight="fill" /> Free Time {mission.container.freeTimeDeadline}
                </span>
              )}
            </div>
          )}
          {mission.hydrocarbon && (
            <div className="text-slate-500 flex items-center gap-1.5">
              <Drop size={13} weight="fill" className="text-[#F58220]" />
              <span>
                {mission.hydrocarbon.compartments.length} cuves ·{' '}
                <strong className="font-mono text-slate-700">
                  {mission.hydrocarbon.totalLoadedLiters15C.toLocaleString('fr-FR')} L
                </strong>{' '}
                à 15 °C · Doc {mission.initialDocumentRef}
              </span>
            </div>
          )}
          {mission.dryFreight && (
            <div className="text-slate-500">
              {mission.dryFreight.cargoDescription} · e-CMR{' '}
              <span className="font-mono font-semibold">{mission.dryFreight.ecmrNumber}</span>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM ROW: Carrier Info + Role-Specific CTA */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {mission.vehicle ? (
            <>
              <PlateBadge plate={mission.vehicle.plateNumber} />
              <span className="font-bold text-slate-700">{mission.vehicle.carrierName}</span>
              <span className="text-slate-400">({mission.vehicle.driverName})</span>
              {mission.vehicle.rating && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF4E5] text-[#B85400] font-mono font-bold text-[11px]">
                  <Star size={11} weight="fill" className="text-[#F58220]" />{' '}
                  {mission.vehicle.rating.toFixed(1)}
                </span>
              )}
              {mission.vehicle.certificationLevel === 'CERTIFIE_OR' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#087450]">
                  <SealCheck size={13} weight="fill" /> Certifié Or
                </span>
              )}
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-400 font-medium">
              <Truck size={15} /> En attente d’affectation par un Armateur agréé
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {role === 'DONNEUR_ORDRE' && mission.vehicle && onRate && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRate(mission.vehicle);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FFF4E5] hover:bg-[#FFEBD0] text-[#B85400] font-bold text-xs transition"
            >
              <Star size={13} weight="fill" className="text-[#F58220]" /> Noter
            </button>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="inline-flex items-center gap-1.5 bg-[#0D5BD7] group-hover:bg-[#0A4AB2] text-white font-bold text-xs px-4 py-2 rounded-xl shadow-sm transition"
          >
            <span>{actionLabel}</span>
            <ArrowRight size={13} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}
