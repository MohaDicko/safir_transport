'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  Briefcase,
  Calculator,
  CaretDown,
  CaretLeft,
  CaretRight,
  CheckCircle,
  ClockCountdown,
  CurrencyCircleDollar,
  DeviceMobile,
  FileText,
  Globe,
  GlobeHemisphereWest,
  Key,
  Lightning,
  LockKey,
  MagnifyingGlass,
  Moon,
  Plus,
  QrCode,
  SealCheck,
  ShieldCheck,
  ShieldWarning,
  ShippingContainer,
  SignOut,
  Star,
  Sun,
  Truck,
  Warning,
  X,
} from '@phosphor-icons/react';
import CorridorMap from '@/components/CorridorMap';
import AnalyticsPanel from '@/components/AnalyticsPanel';
import MissionDrawer from '@/components/MissionDrawer';
import CreateMissionModal from '@/components/CreateMissionModal';
import RateVehicleModal from '@/components/RateVehicleModal';
import WaybillPrintModal from '@/components/WaybillPrintModal';
import SafirLogo from '@/components/SafirLogo';
import SapMonitorPanel from '@/components/SapMonitorPanel';
import CorridorControlPanel from '@/components/CorridorControlPanel';
import ShipmentCard, { PlateBadge } from '@/components/ShipmentCard';
import TandemLogin, { DEMO_SESSIONS, UserSession, WebUserRole } from '@/components/TandemLogin';
import { formatXof, getToken, safirApi, setToken } from '@/lib/api';

const SHELL_COPY = {
  FR: {
    searchPlaceholder: 'Rechercher dossier, plaque, ISO...',
    collapseMenu: 'Réduire le menu',
    logout: 'Déconnexion',
    sessionExpired: 'Votre session a expiré. Veuillez vous reconnecter.',
  },
  EN: {
    searchPlaceholder: 'Search mission, plate, ISO...',
    collapseMenu: 'Collapse menu',
    logout: 'Sign out',
    sessionExpired: 'Your session has expired. Please sign in again.',
  },
} as const;

type StatusTab = 'ALL' | 'PUBLISHED' | 'IN_TRANSIT' | 'EIR_PENDING' | 'CLOSED_SAP';

export default function SafirTransportPortal() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<UserSession[]>([]);
  const [booting, setBooting] = useState(true);
  const [sessionNotice, setSessionNotice] = useState('');
  const [viewKey, setViewKey] = useState<string>('cockpit');

  const [dashboard, setDashboard] = useState<any>(null);
  const [missions, setMissions] = useState<any[]>([]);
  const [fleet, setFleet] = useState<any[]>([]);
  const [corridors, setCorridors] = useState<any[]>([]);
  const [sapEvents, setSapEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [lang, setLang] = useState<'FR' | 'EN'>('FR');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusTab>('ALL');
  const [corridorFilter, setCorridorFilter] = useState<string>('ALL');
  const [vectorFilter, setVectorFilter] = useState<string>('ALL');

  // Modals & Drawers
  const [selectedMissionId, setSelectedMissionId] = useState<string | null>(null);
  const [printWaybillMission, setPrintWaybillMission] = useState<any>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [ratingVehicle, setRatingVehicle] = useState<any>(null);

  // Pricing Simulator
  const [simVector, setSimVector] = useState<'FRET_SEC' | 'HYDROCARBURES' | 'CONTENEURS'>('CONTENEURS');
  const [simCorridor, setSimCorridor] = useState('DKR-BKO');
  const [simContainerType, setSimContainerType] = useState("40' HC");
  const [simGenset, setSimGenset] = useState(false);
  const [simQty, setSimQty] = useState(45000);
  const [simResult, setSimResult] = useState<any>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5500);
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
      document.documentElement.classList.toggle('dark', next);
    }
  };

  const toggleLanguage = () => {
    const next = lang === 'FR' ? 'EN' : 'FR';
    setLang(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next.toLowerCase();
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const onUnauthorized = () => {
      setSession(null);
      setSessionNotice(SHELL_COPY[lang].sessionExpired);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('safir:unauthorized', onUnauthorized);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('safir:unauthorized', onUnauthorized);
    };
  }, [lang]);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
      }
    }
    safirApi
      .getDemoAccounts()
      .then((accs) => {
        if (Array.isArray(accs)) setDemoAccounts(accs);
      })
      .catch(() => {});

    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    safirApi
      .me()
      .then((u) => {
        setSession(u);
        setViewKey(
          u.role === 'DSI_ADMIN'
            ? 'cockpit'
            : u.role === 'ARMATEUR_FLOTTE'
            ? 'marketplace'
            : u.role === 'DONNEUR_ORDRE'
            ? 'shipper_orders'
            : 'corridor_qr',
        );
      })
      .catch(() => setToken(null))
      .finally(() => setBooting(false));
  }, []);

  const loadAll = useCallback(async () => {
    try {
      setErrorMsg(null);
      const [d, m, f, c, s] = await Promise.all([
        safirApi.getDashboard(),
        safirApi.getMissions(),
        safirApi.getFleet(),
        safirApi.getCorridors(),
        safirApi.getSapEvents(),
      ]);
      setDashboard(d);
      setMissions(m);
      setFleet(f);
      setCorridors(c);
      setSapEvents(s);
    } catch (err: any) {
      setErrorMsg(err.message || 'API NestJS inaccessible sur http://localhost:4000/api');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const role: WebUserRole = session?.role || 'DSI_ADMIN';

  const grants = useMemo(
    () => ({
      canPublishOrder: role === 'DONNEUR_ORDRE' || role === 'DSI_ADMIN',
      canAcceptAndAssign: role === 'ARMATEUR_FLOTTE' || role === 'DSI_ADMIN',
      canManageHse: role === 'ARMATEUR_FLOTTE' || role === 'DSI_ADMIN',
      canRateCarrier: role === 'DONNEUR_ORDRE' || role === 'DSI_ADMIN',
      canCloseSap: role === 'DSI_ADMIN',
    }),
    [role],
  );

  const getDefaultViewForRole = (r: WebUserRole) => {
    if (r === 'DSI_ADMIN') return 'cockpit';
    if (r === 'ARMATEUR_FLOTTE') return 'marketplace';
    if (r === 'DONNEUR_ORDRE') return 'shipper_orders';
    return 'corridor_qr';
  };

  const navConfig = useMemo(() => {
    if (role === 'AGENT_TERRAIN') {
      return {
        groupTitle: 'POSTE CORRIDOR PWA',
        items: [
          {
            key: 'corridor_qr',
            label: 'Contrôle QR & Offline',
            icon: QrCode,
          },
          {
            key: 'carrier_transit',
            label: 'Convois en transit',
            icon: ShippingContainer,
            badge: missions.filter((m) => m.vehicleId && m.status !== 'CLOSED_SAP').length,
          },
          {
            key: 'sap_console',
            label: 'Console SAP BTP',
            icon: Lightning,
          },
        ],
      };
    }
    if (role === 'ARMATEUR_FLOTTE') {
      return {
        groupTitle: 'ESPACE ARMATEUR',
        items: [
          {
            key: 'marketplace',
            label: 'Bourse de fret',
            icon: Briefcase,
            badge: missions.filter((m) => m.status === 'PUBLISHED').length,
          },
          {
            key: 'carrier_transit',
            label: 'Flotte en transit',
            icon: ShippingContainer,
            badge: missions.filter((m) => m.vehicleId && m.status !== 'CLOSED_SAP').length,
          },
          {
            key: 'fleet_hse',
            label: 'Parc & HSE',
            icon: Truck,
            badge: dashboard?.kpis?.hseBlockedTrucks || undefined,
          },
          {
            key: 'carrier_billing',
            label: 'Facturation & EIR',
            icon: CurrencyCircleDollar,
          },
          {
            key: 'sap_console',
            label: 'Console SAP BTP',
            icon: Lightning,
          },
        ],
      };
    }
    if (role === 'DONNEUR_ORDRE') {
      return {
        groupTitle: 'EXPÉDITEUR B2B',
        items: [
          {
            key: 'shipper_orders',
            label: 'Mes expéditions',
            icon: ShippingContainer,
            badge: missions.filter((m) => m.status !== 'CLOSED_SAP').length,
          },
          {
            key: 'shipper_map',
            label: 'Tracking & Free Time',
            icon: GlobeHemisphereWest,
            badge: dashboard?.kpis?.freeTimeAlertsCount || undefined,
          },
          {
            key: 'certified_carriers',
            label: 'Transporteurs certifiés',
            icon: Star,
          },
          {
            key: 'simulator',
            label: 'Simulateur tarif FCFA',
            icon: Calculator,
          },
          {
            key: 'sap_console',
            label: 'Console SAP BTP',
            icon: Lightning,
          },
        ],
      };
    }
    return {
      groupTitle: 'TOUR DE CONTRÔLE DSI',
      items: [
        {
          key: 'cockpit',
          label: 'Cockpit PostGIS',
          icon: GlobeHemisphereWest,
        },
        {
          key: 'dsi_missions',
          label: 'Dossiers & Clôture',
          icon: FileText,
          badge: missions.filter((m) => m.status !== 'CLOSED_SAP').length,
        },
        {
          key: 'fleet_hse',
          label: 'Audit HSE & Flottes',
          icon: Truck,
          badge: dashboard?.kpis?.hseBlockedTrucks || undefined,
        },
        {
          key: 'corridor_qr',
          label: 'Poste QR & Offline',
          icon: QrCode,
        },
        {
          key: 'sap_console',
          label: 'Console SAP BTP',
          icon: Lightning,
        },
      ],
    };
  }, [role, missions, dashboard]);

  const selectedMission = missions.find((m) => m.id === selectedMissionId) || null;

  const filteredMissions = useMemo(() => {
    let base = missions;
    if (role === 'ARMATEUR_FLOTTE' && viewKey === 'marketplace') {
      base = missions.filter((m) => m.status === 'PUBLISHED');
    } else if (role === 'ARMATEUR_FLOTTE' && viewKey === 'carrier_transit') {
      base = missions.filter((m) => Boolean(m.vehicleId));
    }

    return base.filter((m) => {
      if (statusFilter !== 'ALL' && m.status !== statusFilter) return false;
      if (corridorFilter !== 'ALL' && m.corridorCode !== corridorFilter) return false;
      if (vectorFilter !== 'ALL' && m.vector !== vectorFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        m.reference.toLowerCase().includes(q) ||
        m.shipperName.toLowerCase().includes(q) ||
        m.corridorCode.toLowerCase().includes(q) ||
        (m.container?.containerNumber || '').toLowerCase().includes(q) ||
        (m.vehicle?.plateNumber || '').toLowerCase().includes(q)
      );
    });
  }, [missions, role, viewKey, statusFilter, corridorFilter, vectorFilter, searchQuery]);

  const statusCounts = useMemo(
    () => ({
      ALL: missions.length,
      PUBLISHED: missions.filter((m) => m.status === 'PUBLISHED').length,
      IN_TRANSIT: missions.filter((m) => m.status === 'IN_TRANSIT').length,
      EIR_PENDING: missions.filter((m) => m.status === 'EIR_PENDING').length,
      CLOSED_SAP: missions.filter((m) => m.status === 'CLOSED_SAP').length,
    }),
    [missions],
  );

  const alertTotalCount =
    (dashboard?.kpis?.freeTimeAlertsCount || 0) + (dashboard?.kpis?.hseBlockedTrucks || 0);

  const handleCreatedMission = async (created: any) => {
    setShowCreateModal(false);
    await loadAll();
    setSelectedMissionId(created.id);
    showToast(`Ordre ${created.reference} publié sur la Place de Marché Safir Transport.`);
  };

  const handleAssign = async (missionId: string, vehicleId: string) => {
    try {
      setErrorMsg(null);
      await safirApi.assignVehicle(missionId, vehicleId);
      showToast('Camion affecté — Purchase Order SAP S/4HANA généré.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleCompleteMilestone = async (missionId: string, stepId: string) => {
    try {
      setErrorMsg(null);
      await safirApi.completeMilestone(missionId, stepId, { evidenceRef: 'VAL-CORRIDOR-OK' });
      showToast('Jalon corridor validé.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleRecordDischarge = async (
    missionId: string,
    payload: { unloadedLitersObs: number; unloadingTempC: number; sealsIntact: boolean },
  ) => {
    try {
      setErrorMsg(null);
      const res = await safirApi.recordHydrocarbonDischarge(missionId, payload);
      if (res.metrology.exceedsTolerance) {
        showToast(
          `PV 15 °C validé : freinte ${res.metrology.freintePercent}% (> 0,3%) — Note de débit SAP de ${formatXof(res.metrology.penaltyDebitNoteXof)} émise.`,
        );
      } else {
        showToast(`PV 15 °C validé : freinte ${res.metrology.freintePercent}% conforme.`);
      }
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleUploadEir = async (
    missionId: string,
    payload: { eirReceiptNumber: string; hasDamage: boolean; damagePenaltyXof: number },
  ) => {
    try {
      setErrorMsg(null);
      await safirApi.uploadContainerEir(missionId, payload);
      showToast('Reçu EIR validé — Verrou de paiement SAP levé.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleCloseSap = async (missionId: string) => {
    try {
      setErrorMsg(null);
      await safirApi.closeMissionSap(missionId);
      showToast('Clôture SAP S/4HANA exécutée : SES + Facture fret nettingée.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDisburseAdvance = async (missionId: string, method: string) => {
    try {
      setErrorMsg(null);
      await safirApi.disburseAdvance(missionId, method);
      showToast('Avance frais de route (40 % · SAP F-47) débloquée.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleAddAttachment = async (missionId: string, payload: any) => {
    try {
      setErrorMsg(null);
      await safirApi.addAttachment(missionId, payload);
      showToast('Pièce justificative jointe au dossier.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleReportIncident = async (missionId: string, payload: any) => {
    try {
      setErrorMsg(null);
      await safirApi.reportIncident(missionId, payload);
      showToast('Incident corridor enregistré et diffusé à la Tour de Contrôle.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleResolveIncident = async (missionId: string, incId: string) => {
    try {
      setErrorMsg(null);
      await safirApi.resolveIncident(missionId, incId);
      showToast('Alerte incident levée.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleImportFromSafirCommerce = async () => {
    try {
      setErrorMsg(null);
      const created = await safirApi.triggerSafirCommerceWebhook();
      showToast(`Ordre Safir Commerce importé via SAP Event Mesh (${created.reference}).`);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleRenewHse = async (vehicleId: string) => {
    try {
      await safirApi.renewVehicleHse(vehicleId);
      showToast('Certificats HSE renouvelés — Véhicule débloqué au matching.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSimulatePricing = async () => {
    try {
      const res = await safirApi.simulatePricing({
        vector: simVector,
        corridorCode: simCorridor,
        containerType: simContainerType,
        requiresGenset: simGenset,
        tonnage: simVector === 'FRET_SEC' ? Number(simQty) : undefined,
        liters15C: simVector === 'HYDROCARBURES' ? Number(simQty) : undefined,
      });
      setSimResult(res);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleQuickSwitchAccount = async (email: string) => {
    try {
      const res = await safirApi.login({ email, password: 'Safir2026!' });
      setToken(res.accessToken);
      setSession(res.user);
      setViewKey(getDefaultViewForRole(res.user.role));
      setStatusFilter('ALL');
      setSearchQuery('');
      showToast(`Profil actif : ${res.user.fullName}`);
    } catch (err: any) {
      setErrorMsg(err.message || 'Impossible de basculer de profil');
    }
  };

  const handleLogout = () => {
    setToken(null);
    setSession(null);
    setSessionNotice('');
  };

  const shellCopy = SHELL_COPY[lang];

  if (booting) {
    return (
      <div className="min-h-screen bg-[var(--tdm-bg)] flex items-center justify-center p-6">
        <div className="tdm-card p-8 text-center space-y-3">
          <SafirLogo variant={darkMode ? 'dark-bg' : 'light-bg'} size="md" subTitle="TRANSPORT" />
          <div className="text-xs font-semibold text-[var(--tdm-muted)]">
            Initialisation sécurisée SAP BTP &amp; PostGIS...
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <TandemLogin
        onLogin={(s) => {
          setSessionNotice('');
          setSession(s);
          setViewKey(getDefaultViewForRole(s.role));
          setStatusFilter('ALL');
        }}
        darkMode={darkMode}
        onToggleDark={toggleDarkMode}
        lang={lang}
        onToggleLang={toggleLanguage}
        sessionNotice={sessionNotice}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[var(--tdm-bg)] text-[var(--tdm-text)]">
      {/* ==================== SIDEBAR SAFIR ==================== */}
      <aside
        className={`no-print hidden lg:flex lg:flex-col ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[264px]'
        } tdm-sidebar-gradient text-[#DBE6F7] shrink-0 sticky top-0 h-screen transition-all duration-200 select-none`}
      >
        <div className="px-4 h-[68px] border-b border-white/[0.08] flex items-center justify-center lg:justify-start">
          <SafirLogo variant="dark-bg" size="sm" collapsed={sidebarCollapsed} showPoweredBy />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          <div className="space-y-1">
            {!sidebarCollapsed && (
              <div className="px-3 pb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.12em] text-[#9BB0D1]">
                <span>{navConfig.groupTitle}</span>
                <CaretDown size={12} />
              </div>
            )}

            {navConfig.items.map((item) => {
              const Icon = item.icon;
              const active = viewKey === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setViewKey(item.key);
                    setStatusFilter('ALL');
                  }}
                  title={item.label}
                  className={`w-full tdm-nav-link ${active ? 'tdm-nav-link-active' : ''}`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon size={19} weight="regular" className="shrink-0 opacity-95" />
                    {!sidebarCollapsed && <span className="truncate whitespace-nowrap">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge !== undefined && item.badge > 0 && (
                    <span className="min-w-[22px] h-[20px] px-1.5 rounded-full bg-[#F37021] text-white text-[11px] font-extrabold grid place-items-center leading-none shrink-0">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {role !== 'DONNEUR_ORDRE' && (
            <div className="space-y-1 pt-3 border-t border-white/[0.06]">
              {!sidebarCollapsed && (
                <div className="px-3 pb-1.5 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#7F93B7]">
                  <span>TERMINAUX MOBILES</span>
                  <CaretDown size={12} />
                </div>
              )}

              <Link href="/chauffeur" className="w-full tdm-nav-link">
                <span className="flex items-center gap-3">
                  <DeviceMobile size={20} className="shrink-0 opacity-90" />
                  {!sidebarCollapsed && <span>App Chauffeur PWA</span>}
                </span>
              </Link>

              <a
                href="http://localhost:8081"
                target="_blank"
                rel="noreferrer"
                className="w-full tdm-nav-link"
              >
                <span className="flex items-center gap-3">
                  <Key size={20} className="shrink-0 opacity-90" />
                  {!sidebarCollapsed && <span>Mobile React Native</span>}
                </span>
              </a>
            </div>
          )}
        </nav>

        <div className="p-3">
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="w-full flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-[10px] bg-white/[0.05] hover:bg-white/10 text-[13.5px] font-medium text-[#9FB3D6] hover:text-white transition"
          >
            {sidebarCollapsed ? <CaretRight size={18} /> : <CaretLeft size={18} />}
            {!sidebarCollapsed && <span>Réduire le menu</span>}
          </button>
        </div>
      </aside>

      {/* ==================== MAIN WORKSPACE ==================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* TOP COMMAND HEADER (Airy, Zero Truncation) */}
        <header className="no-print sticky top-0 z-30 min-h-[68px] tdm-topbar-glass px-4 sm:px-7 flex items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-[340px]">
            <MagnifyingGlass
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--tdm-muted)]"
            />
            <input
              ref={searchInputRef}
              value={searchQuery}
              aria-label={shellCopy.searchPlaceholder}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (
                  e.target.value.trim() &&
                  !['dsi_missions', 'marketplace', 'carrier_transit', 'shipper_orders'].includes(viewKey)
                ) {
                  setViewKey(
                    role === 'DSI_ADMIN'
                      ? 'dsi_missions'
                      : role === 'ARMATEUR_FLOTTE' || role === 'AGENT_TERRAIN'
                      ? 'carrier_transit'
                      : 'shipper_orders',
                  );
                }
              }}
              placeholder={shellCopy.searchPlaceholder}
              className="w-full h-[40px] pl-10 pr-16 text-[13px] bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] rounded-xl text-[var(--tdm-text)] placeholder-[var(--tdm-muted)] focus:outline-none focus:border-[#005EB8] focus:ring-4 focus:ring-[#005EB8]/15 transition"
            />
            <kbd className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] font-semibold text-[var(--tdm-muted)] bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-md">
              Ctrl K
            </kbd>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Live Industrial System Health Pill */}
            <div className="hidden 2xl:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] text-xs whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-500 pulse-dot shrink-0" />
              <span className="font-bold text-emerald-700">SAP BTP Live</span>
              <span className="text-[var(--tdm-border)]">·</span>
              <span className="text-[var(--tdm-muted)] tabular-nums font-semibold">18 ms</span>
            </div>

            {/* Quick Role & ERP Switcher */}
            <select
              aria-label="Basculer de profil utilisateur"
              value={session.email}
              onChange={(e) => handleQuickSwitchAccount(e.target.value)}
              className="hidden md:block bg-[#005EB8]/10 text-[#005EB8] border border-[#005EB8]/25 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer focus:outline-none max-w-[215px] min-h-[38px]"
            >
              {(demoAccounts.length > 0 ? demoAccounts : Object.values(DEMO_SESSIONS)).map((acc) => (
                <option key={acc.email} value={acc.email}>
                  {acc.fullName.split('(')[0].trim()} · {acc.role === 'DSI_ADMIN' ? 'DSI' : acc.role === 'ARMATEUR_FLOTTE' ? 'Armateur' : acc.role === 'DONNEUR_ORDRE' ? 'Client' : 'PWA'}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label="Console SAP & Event Mesh"
              title="Console SAP & Event Mesh"
              onClick={() => setViewKey('sap_console')}
              className="relative w-9 h-9 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] hover:brightness-95 flex items-center justify-center text-[var(--tdm-text)] transition cursor-pointer"
            >
              <Bell size={18} />
              {alertTotalCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#F37021] text-white text-[11px] font-extrabold flex items-center justify-center">
                  {alertTotalCount}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label="Basculer le thème clair ou sombre"
              onClick={toggleDarkMode}
              className="w-9 h-9 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] hover:brightness-95 flex items-center justify-center transition cursor-pointer"
            >
              {darkMode ? (
                <Sun size={17} weight="fill" className="text-[#F37021]" />
              ) : (
                <Moon size={16} weight="fill" className="text-[#0A1F44]" />
              )}
            </button>

            <button
              type="button"
              aria-label="Changer de langue (FR/EN)"
              onClick={toggleLanguage}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--tdm-border)] bg-[var(--tdm-surface-muted)] text-xs font-bold text-[var(--tdm-text)] min-h-[36px] cursor-pointer"
            >
              <Globe size={15} className="text-[#005EB8]" />
              <span>{lang}</span>
            </button>

            <div className="hidden xl:flex items-center gap-2.5 pl-2.5 border-l border-[var(--tdm-border)]">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#005EB8] to-[#0072CE] text-white font-extrabold text-xs flex items-center justify-center shadow-sm shrink-0">
                {session.initials || 'ST'}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-extrabold text-[var(--tdm-text)] whitespace-nowrap">
                  {session.fullName.split('(')[0].trim()}
                </div>
                <div className="text-[11px] font-bold text-[var(--tdm-orange-text)] whitespace-nowrap">
                  {session.sapErpType || 'S4HANA'} · {session.role}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--tdm-border)] bg-[var(--tdm-surface)] hover:bg-[var(--tdm-surface-muted)] text-xs font-semibold text-[var(--tdm-text)] transition min-h-[38px] cursor-pointer"
            >
              <SignOut size={15} />
              <span className="hidden sm:inline">{shellCopy.logout}</span>
            </button>
          </div>
        </header>

        {/* Mobile Nav */}
        <div className="flex lg:hidden bg-[var(--tdm-surface)] border-b border-[var(--tdm-border)] px-4 py-2 gap-1.5 overflow-x-auto">
          {navConfig.items.map((item) => (
            <button
              key={item.key}
              onClick={() => setViewKey(item.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                viewKey === item.key ? 'bg-[#0A1F44] text-white' : 'text-slate-600 bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* ==================== ROLE-SEPARATED SCREENS ==================== */}
        <main className="px-4 sm:px-8 py-6 max-w-[1360px] w-full mx-auto space-y-6 flex-1">
          {loading && !dashboard && (
            <div className="py-24 text-center text-xs text-slate-500">
              Chargement de Safir Transport...
            </div>
          )}

          {/* =========================================================================
              SCREEN A: DSI COCKPIT GÉOSPATIAL & GOUVERNANCE (Default for DSI_ADMIN)
             ========================================================================= */}
          {viewKey === 'cockpit' && dashboard && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F58220]">
                    Gouvernance Centrale · SAP BTP Kyma Runtime
                  </span>
                  <h1 className="text-2xl font-extrabold text-saphir-900 tracking-tight mt-0.5">
                    Tour de contrôle multi-vectorielle
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Supervision temps réel du Hub Bamako, des 5 corridors portuaires, de la conformité HSE et des écritures SAP.
                  </p>
                </div>
                <button
                  onClick={() => setViewKey('dsi_missions')}
                  className="inline-flex items-center gap-2 bg-[#0D5BD7] hover:bg-[#0A4AB2] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition"
                >
                  <span>Superviser les dossiers ({missions.length})</span>
                  <ArrowRight size={14} weight="bold" />
                </button>
              </div>

              {/* 5 Executive Logistics KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                <div className="tdm-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Dossiers Actifs
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#EEF4FC] text-[#0D5BD7] flex items-center justify-center">
                      <ShippingContainer size={18} weight="duotone" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-saphir-900 mt-2 font-mono tabular-nums">
                    {dashboard.kpis.activeMissions}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Hydro {dashboard.byVector.HYDROCARBURES} · Cont {dashboard.byVector.CONTENEURS} · Sec {dashboard.byVector.FRET_SEC}
                  </div>
                </div>

                <div className="tdm-card tdm-orange-corner p-5">
                  <div className="flex items-center justify-between pr-4">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--tdm-muted)]">
                      Volume Fret Engagé
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#EAFBF4] text-[#0D9468] flex items-center justify-center">
                      <CurrencyCircleDollar size={18} weight="duotone" />
                    </div>
                  </div>
                  <div className="text-xl font-extrabold text-[var(--tdm-text)] mt-2 tabular-nums">
                    {formatXof(dashboard.kpis.totalFreightVolumeXof)}
                  </div>
                  <div className="text-xs text-[#087450] font-semibold mt-1">
                    PO synchronisés S/4HANA &amp; B1
                  </div>
                </div>

                <div className="tdm-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Alertes Free Time
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#FFF4E5] text-[#F58220] flex items-center justify-center">
                      <ClockCountdown size={18} weight="duotone" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-[#F58220] mt-2 font-mono tabular-nums">
                    {dashboard.kpis.freeTimeAlertsCount}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Seuils surestaries J-3 / J-1</div>
                </div>

                <div className="tdm-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Bloqués HSE
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
                      <ShieldWarning size={18} weight="duotone" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-red-600 mt-2 font-mono tabular-nums">
                    {dashboard.kpis.hseBlockedTrucks}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Exclusion auto matching</div>
                </div>

                <div className="tdm-card p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Verrous EIR SAP
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-[#EEF4FC] text-[#0A1F44] flex items-center justify-center">
                      <LockKey size={18} weight="duotone" />
                    </div>
                  </div>
                  <div className="text-2xl font-extrabold text-saphir-900 mt-2 font-mono tabular-nums">
                    {dashboard.kpis.eirBlockedPayments}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">Attente reçu parc vide</div>
                </div>
              </div>

              {/* Map + Operational Risk Rail */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="xl:col-span-2">
                  <CorridorMap corridors={corridors} fleet={fleet} />
                </div>

                <div className="tdm-card tdm-orange-corner p-5 flex flex-col">
                  <h2 className="text-base font-extrabold text-saphir-900 mb-3">
                    Points de vigilance immédiats
                  </h2>
                  <div className="divide-y divide-slate-100 flex-1 text-xs">
                    {dashboard.freeTimeAlerts.map((a: any) => (
                      <div key={a.missionId} className="py-3.5 flex items-center justify-between gap-3">
                        <div>
                          <div className="font-mono font-bold text-saphir-900">
                            {a.containerNumber} · {a.shippingLine}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            Franchise vide : <strong>{a.freeTimeDeadline}</strong> ({a.alertLevel})
                          </div>
                        </div>
                        <button
                          onClick={() => setSelectedMissionId(a.missionId)}
                          className="px-3 py-1.5 rounded-xl bg-[#0D5BD7] text-white font-bold"
                        >
                          Dossier
                        </button>
                      </div>
                    ))}
                    {dashboard.hseBlockedVehicles.map((v: any) => (
                      <div key={v.id} className="py-3.5 flex items-center justify-between gap-3">
                        <div>
                          <PlateBadge plate={v.plateNumber} />
                          <div className="text-red-600 font-semibold mt-1">
                            {v.hseCompliance.expiredCertificates.map((c: any) => c.label).join(', ')}
                          </div>
                        </div>
                        <button
                          onClick={() => setViewKey('fleet_hse')}
                          className="px-3 py-1.5 rounded-xl bg-red-50 text-red-700 font-bold"
                        >
                          Auditer
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Analytics + Recent SAP Stream */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <AnalyticsPanel missions={missions} />

                <div className="tdm-card p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-sm font-bold text-saphir-900">
                        Flux Temps Réel — SAP Event Mesh
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Synchronisation Safir Commerce ↔ SAP S/4HANA & Business One
                      </p>
                    </div>
                    <button
                      onClick={() => setViewKey('sap_console')}
                      className="text-xs font-bold text-[#0D5BD7] hover:underline"
                    >
                      Console ERP →
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {dashboard.recentSapEvents.slice(0, 5).map((ev: any) => (
                      <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#0D5BD7]">
                              {ev.sapDocNumber}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                              {ev.targetSystem}
                            </span>
                          </div>
                          <p className="text-slate-600 truncate mt-0.5">{ev.summary}</p>
                        </div>
                        {ev.amountXof !== undefined && (
                          <span
                            className={`font-mono font-extrabold whitespace-nowrap tabular-nums ${
                              ev.amountXof < 0 ? 'text-red-600' : 'text-saphir-900'
                            }`}
                          >
                            {formatXof(ev.amountXof)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================================
              SCREEN B: SHIPPER MAP VIEW (For DONNEUR_ORDRE)
             ========================================================================= */}
          {viewKey === 'shipper_map' && dashboard && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F58220]">
                    {session.organization}
                  </span>
                  <h1 className="text-2xl font-extrabold text-saphir-900 tracking-tight mt-0.5">
                    Tracking Corridors & Franchises Conteneurs
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Localisez vos cargaisons en temps réel et anticipez les échéances Free Time armateurs.
                  </p>
                </div>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center gap-2 bg-[#0D5BD7] hover:bg-[#0A4AB2] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition"
                >
                  <Plus size={15} weight="bold" /> Nouvel ordre de transport
                </button>
              </div>
              <CorridorMap corridors={corridors} fleet={fleet} />
            </div>
          )}

          {/* =========================================================================
              SCREEN C: FREIGHT MARKETPLACE / EXPEDITIONS / DSI DOSSIERS
             ========================================================================= */}
          {['dsi_missions', 'marketplace', 'carrier_transit', 'shipper_orders'].includes(viewKey) && (
            <div className="space-y-5">
              {/* Distinct Role Header */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F58220]">
                    {session.organization} · {session.jobTitle}
                  </span>
                  <h1 className="text-2xl font-extrabold text-saphir-900 tracking-tight mt-0.5">
                    {viewKey === 'marketplace'
                      ? 'Bourse de Fret B2B — Appels d’offres ouverts'
                      : viewKey === 'carrier_transit'
                      ? 'Exploitation de ma flotte en transit'
                      : viewKey === 'shipper_orders'
                      ? 'Mes expéditions & commandes de transport'
                      : 'Dossiers de transport & Clôture comptable SAP'}
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    {viewKey === 'marketplace'
                      ? 'Positionnez vos camions conformes HSE sur les demandes des industriels et miniers.'
                      : viewKey === 'carrier_transit'
                      ? 'Validez les étapes corridors et transmettez vos PV de dépotage 15 °C et reçus EIR.'
                      : viewKey === 'shipper_orders'
                      ? 'Suivez l’acheminement depuis les ports jusqu’à Bamako, validez vos réceptions et évaluez les transporteurs.'
                      : 'Contrôlez les preuves documentaires (POD, 15 °C, EIR) et déclenchez la facturation nettingée dans SAP S/4HANA.'}
                  </p>
                </div>

                {grants.canPublishOrder && (
                  <button
                    onClick={() => setShowCreateModal(true)}
                    className="inline-flex items-center gap-2 bg-[#0D5BD7] hover:bg-[#0A4AB2] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition"
                  >
                    <Plus size={15} weight="bold" /> Publier un ordre de fret
                  </button>
                )}
              </div>

              {/* Shipper / Carrier Contextual KPI Strip */}
              {role === 'DONNEUR_ORDRE' && dashboard && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="tdm-card p-4 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-400">Ordres en cours</div>
                      <div className="text-2xl font-extrabold text-saphir-900 font-mono mt-1">
                        {dashboard.kpis.activeMissions}
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-2xl bg-[#EEF4FC] text-[#0D5BD7] flex items-center justify-center">
                      <ShippingContainer size={22} weight="duotone" />
                    </div>
                  </div>
                  <div className="tdm-card p-4 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-400">Budget Fret Engagé</div>
                      <div className="text-lg font-extrabold text-saphir-900 font-mono mt-1 tabular-nums">
                        {formatXof(dashboard.kpis.totalFreightVolumeXof)}
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-2xl bg-[#EAFBF4] text-[#0D9468] flex items-center justify-center">
                      <CurrencyCircleDollar size={22} weight="duotone" />
                    </div>
                  </div>
                  <div className="tdm-card p-4 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-bold uppercase text-slate-400">Alertes Free Time</div>
                      <div className="text-2xl font-extrabold text-[#F58220] font-mono mt-1">
                        {dashboard.kpis.freeTimeAlertsCount}
                      </div>
                    </div>
                    <div className="w-10 h-10 rounded-2xl bg-[#FFF4E5] text-[#F58220] flex items-center justify-center">
                      <ClockCountdown size={22} weight="duotone" />
                    </div>
                  </div>
                </div>
              )}

              {/* Filters Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {viewKey !== 'marketplace' ? (
                  <div className="bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-2xl p-1.5 inline-flex flex-wrap items-center gap-1 shadow-sm">
                    {[
                      { key: 'ALL' as StatusTab, label: 'Tous', count: statusCounts.ALL },
                      { key: 'PUBLISHED' as StatusTab, label: 'Offres ouvertes', count: statusCounts.PUBLISHED },
                      { key: 'IN_TRANSIT' as StatusTab, label: 'En transit', count: statusCounts.IN_TRANSIT },
                      { key: 'EIR_PENDING' as StatusTab, label: 'Verrou EIR', count: statusCounts.EIR_PENDING, warn: true },
                      { key: 'CLOSED_SAP' as StatusTab, label: 'Facturés SAP', count: statusCounts.CLOSED_SAP },
                    ].map((st) => {
                      const active = statusFilter === st.key;
                      return (
                        <button
                          key={st.key}
                          onClick={() => setStatusFilter(st.key)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                            active
                              ? 'bg-[#0A1F44] text-white shadow-sm'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {st.warn && !active && <span className="w-2 h-2 rounded-full bg-[#F58220]" />}
                          <span>{st.label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                              active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {st.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs font-bold text-[#0D5BD7] bg-[#EEF4FC] px-3.5 py-2 rounded-xl">
                    {filteredMissions.length} appel(s) d’offres prêt(s) pour affectation immédiate
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <select
                    value={corridorFilter}
                    onChange={(e) => setCorridorFilter(e.target.value)}
                    className="bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">Tous les corridors (5)</option>
                    {corridors.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={vectorFilter}
                    onChange={(e) => setVectorFilter(e.target.value)}
                    className="bg-[var(--tdm-surface)] border border-[var(--tdm-border)] rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700"
                  >
                    <option value="ALL">Tous vecteurs</option>
                    <option value="HYDROCARBURES">Hydrocarbures</option>
                    <option value="CONTENEURS">Conteneurs</option>
                    <option value="FRET_SEC">Fret Sec</option>
                  </select>
                </div>
              </div>

              {/* Purpose-Built Logistics Shipment Cards! */}
              <div className="space-y-4">
                {filteredMissions.length === 0 ? (
                  <div className="tdm-card p-12 text-center text-sm text-slate-500">
                    Aucun dossier de transport pour ces critères.
                  </div>
                ) : (
                  filteredMissions.map((m) => (
                    <ShipmentCard
                      key={m.id}
                      mission={m}
                      corridor={corridors.find((c) => c.code === m.corridorCode)}
                      role={role}
                      onOpen={() => setSelectedMissionId(m.id)}
                      onRate={(veh) => setRatingVehicle(veh)}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {/* =========================================================================
              SCREEN D: FLEET, HSE & CERTIFIED CARRIERS DIRECTORY
             ========================================================================= */}
          {(viewKey === 'fleet_hse' || viewKey === 'certified_carriers') && (
            <div className="space-y-5">
              <div>
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F58220]">
                  Qualité, Sécurité & Habilitations Terrain
                </span>
                <h1 className="text-2xl font-extrabold text-saphir-900 tracking-tight mt-0.5">
                  {role === 'DONNEUR_ORDRE'
                    ? 'Répertoire des Transporteurs Safir Certifiés'
                    : role === 'ARMATEUR_FLOTTE'
                    ? 'Gestion de mon Parc & Conformité HSE'
                    : 'Audit Central des Flottes, HSE & Certifications'}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5">
                  {role === 'DONNEUR_ORDRE'
                    ? 'Évaluez vos transporteurs sur la ponctualité, l’intégrité cargaison et la discipline HSE.'
                    : 'Contrôle automatique des certificats obligatoires (jaugeage ONAP, étanchéité, ADR, permis HSE).'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fleet.map((v) => {
                  const compliant = v.hseCompliance.compliant;
                  return (
                    <div key={v.id} className="tdm-card p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <PlateBadge plate={v.plateNumber} />
                            <span className="px-2.5 py-0.5 rounded-lg bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] text-[11px] font-bold text-slate-600">
                              {v.vector.replace('_', ' ')}
                            </span>
                          </div>

                          {v.certificationLevel === 'CERTIFIE_OR' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF4E5] text-[#B85400] border border-[#F8D39D] text-[11px] font-bold">
                              <SealCheck size={14} weight="fill" /> Safir Certifié Or
                            </span>
                          ) : v.certificationLevel === 'VERIFIE' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAFBF4] text-[#087450] text-[11px] font-bold">
                              <SealCheck size={14} weight="fill" /> Vérifié
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-[11px] font-bold">
                              Sous surveillance
                            </span>
                          )}
                        </div>

                        <div className="mt-3">
                          <div className="text-base font-extrabold text-saphir-900">{v.carrierName}</div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Chauffeur : <strong>{v.driverName}</strong> ({v.driverPhone}) ·{' '}
                            {v.driverRole === 'PROPRIETAIRE_CHAUFFEUR'
                              ? 'Propriétaire-Chauffeur'
                              : 'Chauffeur Salarié Flotte'}
                          </div>
                        </div>

                        {/* Specs strip */}
                        <div className="mt-3 p-3 rounded-xl bg-[var(--tdm-surface-muted)] border border-[var(--tdm-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-slate-700">
                            {v.capacityLiters
                              ? `${v.capacityLiters.toLocaleString('fr-FR')} L (${v.compartments?.length} cuves)`
                              : `${v.capacityTons} T · ${v.axleCount} essieux`}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {v.trackingMode === 'GPS_EMBARQUE'
                              ? '● Traceur GPS Embarqué'
                              : '○ Tracking App Mobile'}
                          </span>
                        </div>

                        {!compliant && (
                          <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
                            <ShieldWarning size={16} weight="fill" className="shrink-0" />
                            <span>
                              Bloqué au matching :{' '}
                              {v.hseCompliance.expiredCertificates.map((c: any) => c.label).join(', ')} expiré
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[var(--tdm-border)] flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Star size={17} weight="fill" className="text-[#F58220]" />
                          <span className="font-mono text-sm font-extrabold text-saphir-900">
                            {v.rating?.toFixed(1)}
                          </span>
                          <span className="text-xs text-slate-400">
                            ({v.ratingCount} avis · {v.completedTrips} voyages)
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {grants.canRateCarrier && (
                            <button
                              onClick={() => setRatingVehicle(v)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEF4FC] hover:bg-[#D8E6F8] text-[#0D5BD7] font-bold text-xs transition"
                            >
                              <Star size={13} weight="fill" /> Évaluer
                            </button>
                          )}
                          {grants.canManageHse && !compliant && (
                            <button
                              onClick={() => handleRenewHse(v.id)}
                              className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition"
                            >
                              Renouveler HSE
                            </button>
                          )}
                          {compliant && (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#087450]">
                              <ShieldCheck size={16} weight="fill" /> HSE Valide
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =========================================================================
              SCREEN E0: CORRIDOR QR CHECKPOINT & OFFLINE PWA
             ========================================================================= */}
          {viewKey === 'corridor_qr' && (
            <CorridorControlPanel
              missions={missions}
              onRefresh={loadAll}
              onToast={showToast}
            />
          )}

          {/* =========================================================================
              SCREEN E1: SAP INTEGRATION SUITE & EVENT MESH MONITOR
             ========================================================================= */}
          {viewKey === 'sap_console' && (
            <SapMonitorPanel
              canTriggerWebhook={role === 'DSI_ADMIN'}
              onImportSafirCommerce={handleImportFromSafirCommerce}
            />
          )}

          {/* =========================================================================
              SCREEN E2: CARRIER BILLING / SHIPPER SIMULATOR
             ========================================================================= */}
          {['simulator', 'carrier_billing'].includes(viewKey) && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F58220]">
                    Finance Fret & ERP
                  </span>
                  <h1 className="text-2xl font-extrabold text-saphir-900 tracking-tight mt-0.5">
                    {viewKey === 'carrier_billing'
                      ? 'Facturation Transporteur & Déblocage EIR (FCFA)'
                      : viewKey === 'simulator'
                      ? 'Simulateur de Grilles Tarifaires Fret (FCFA)'
                      : 'Console d’Intégration SAP S/4HANA & Business One'}
                  </h1>
                </div>
                {role === 'DSI_ADMIN' && (
                  <button
                    onClick={handleImportFromSafirCommerce}
                    className="inline-flex items-center gap-2 bg-[#1260EC] hover:bg-[#0A4BD0] text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition"
                  >
                    <Lightning size={15} weight="fill" /> Simuler réception ordre Safir Commerce (EDA)
                  </button>
                )}
              </div>

              {viewKey === 'carrier_billing' ? (
                <div className="space-y-3">
                  {missions
                    .filter((m) => Boolean(m.vehicleId))
                    .map((m) => (
                      <div
                        key={m.id}
                        onClick={() => setSelectedMissionId(m.id)}
                        className="tdm-card p-5 hover:shadow-md cursor-pointer flex flex-wrap items-center justify-between gap-4"
                      >
                        <div>
                          <div className="font-mono font-extrabold text-saphir-900 text-sm">
                            {m.reference} · {m.sapErp.purchaseOrderNumber || 'PO en attente'}
                          </div>
                          <div className="text-xs text-slate-500 mt-1">
                            Donneur d’ordre : {m.shipperName} · Camion : {m.vehicle?.plateNumber}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold ${
                              m.sapErp.paymentStatus === 'BLOCKED_EIR'
                                ? 'bg-red-50 text-red-700'
                                : m.sapErp.paymentStatus === 'POSTED_S4HANA'
                                ? 'bg-[#EAFBF4] text-[#087450]'
                                : 'bg-[#EEF4FC] text-[#0D5BD7]'
                            }`}
                          >
                            {m.sapErp.paymentStatus === 'BLOCKED_EIR'
                              ? 'Bloqué : Reçu EIR manquant'
                              : m.sapErp.paymentStatus === 'POSTED_S4HANA'
                              ? `Facturé (${m.sapErp.freightInvoiceNumber})`
                              : 'En cours d’exécution'}
                          </span>
                          <span className="font-mono text-base font-extrabold text-saphir-900 tabular-nums">
                            {formatXof(m.pricing.netPayableXof)}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className={`${role === 'DSI_ADMIN' ? 'lg:col-span-5' : 'lg:col-span-7'} tdm-card tdm-orange-corner p-6 space-y-4`}>
                    <h2 className="text-base font-extrabold text-saphir-900">
                      Calculateur de Tarif Multi-Vectoriel (FCFA)
                    </h2>

                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">Vecteur</label>
                        <select
                          value={simVector}
                          onChange={(e) => setSimVector(e.target.value as any)}
                          className="horizon-input"
                        >
                          <option value="CONTENEURS">Conteneurs (Forfait Boîte)</option>
                          <option value="HYDROCARBURES">Hydrocarbures (Litre/Km)</option>
                          <option value="FRET_SEC">Fret Sec (Tonne/Km)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">Corridor</label>
                        <select
                          value={simCorridor}
                          onChange={(e) => setSimCorridor(e.target.value)}
                          className="horizon-input"
                        >
                          {corridors.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.name} ({c.distanceKm} km)
                            </option>
                          ))}
                        </select>
                      </div>

                      {simVector === 'CONTENEURS' ? (
                        <>
                          <div>
                            <label className="block text-slate-600 font-semibold mb-1">Typologie</label>
                            <select
                              value={simContainerType}
                              onChange={(e) => setSimContainerType(e.target.value)}
                              className="horizon-input"
                            >
                              <option value="20' DC">1×20&apos; DC</option>
                              <option value="40' HC">1×40&apos; HC</option>
                              <option value="40' Reefer">1×40&apos; Reefer</option>
                            </select>
                          </div>
                          <div className="flex items-end pb-2">
                            <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={simGenset}
                                onChange={(e) => setSimGenset(e.target.checked)}
                              />
                              Genset (+350 000 FCFA)
                            </label>
                          </div>
                        </>
                      ) : (
                        <div className="col-span-2">
                          <label className="block text-slate-600 font-semibold mb-1">
                            {simVector === 'HYDROCARBURES' ? 'Volume 15 °C (Litres)' : 'Poids Net (Tonnes)'}
                          </label>
                          <input
                            type="number"
                            value={simQty}
                            onChange={(e) => setSimQty(Number(e.target.value))}
                            className="horizon-input font-mono"
                          />
                        </div>
                      )}
                    </div>

                    <button
                      onClick={handleSimulatePricing}
                      className="w-full bg-[#0D5BD7] hover:bg-[#0A4AB2] text-white font-bold py-3 rounded-xl text-xs shadow-sm transition"
                    >
                      Estimer le coût total (FCFA)
                    </button>

                    {simResult && (
                      <div className="rounded-2xl border border-[var(--tdm-border)] overflow-hidden text-xs divide-y divide-slate-100">
                        <div className="px-4 py-2.5 flex justify-between">
                          <span className="text-slate-500">Fret de base ({simResult.model})</span>
                          <span className="font-mono font-bold">{formatXof(simResult.baseFreightXof)}</span>
                        </div>
                        <div className="px-4 py-2.5 flex justify-between">
                          <span className="text-slate-500">Péages corridors</span>
                          <span className="font-mono">{formatXof(simResult.tollsXof)}</span>
                        </div>
                        <div className="px-4 py-2.5 flex justify-between">
                          <span className="text-slate-500">Frais portuaires</span>
                          <span className="font-mono">{formatXof(simResult.portFeesXof)}</span>
                        </div>
                        <div className="px-4 py-3 flex justify-between font-extrabold text-sm bg-[#0A1F44] text-white">
                          <span>Total Brut Estimé</span>
                          <span className="font-mono text-[#F58220]">
                            {formatXof(simResult.grossTotalXof)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {role === 'DSI_ADMIN' && (
                    <div className="lg:col-span-7 space-y-3">
                      {sapEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="tdm-card px-5 py-3.5 flex items-center justify-between gap-4 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-extrabold text-[#0D5BD7]">
                                {ev.sapDocNumber}
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold text-[10px]">
                                {ev.targetSystem}
                              </span>
                              <span className="font-mono text-slate-400">{ev.missionRef}</span>
                            </div>
                            <p className="text-slate-600 mt-1">{ev.summary}</p>
                          </div>
                          {ev.amountXof !== undefined && (
                            <span
                              className={`font-mono font-extrabold whitespace-nowrap tabular-nums ${
                                ev.amountXof < 0 ? 'text-red-600' : 'text-saphir-900'
                              }`}
                            >
                              {formatXof(ev.amountXof)}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </main>

        <footer className="no-print border-t border-[var(--tdm-border)] bg-[var(--tdm-surface)] px-6 py-2.5 text-[11px] text-[var(--tdm-muted)] flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck size={15} weight="fill" className="text-[#0072CE]" />
            Safir Connect Framework · OAuth 2.0 / OIDC / SAP IAS · ISO 27001
          </span>
          <span className="font-semibold">
            Charte Tandem × Safir Consulting · SAP S/4HANA &amp; SAP Business One
          </span>
        </footer>
      </div>

      {/* FLOATING TOASTS */}
      <div className="fixed bottom-5 right-5 z-50 space-y-2 max-w-md w-full pointer-events-none">
        {toast && (
          <div className="pointer-events-auto tdm-card border border-emerald-500/40 px-4 py-3 flex items-start justify-between gap-3 text-xs shadow-lg">
            <span className="flex items-start gap-2 font-semibold text-saphir-900">
              <CheckCircle size={17} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />
              {toast}
            </span>
            <button onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700">
              <X size={15} />
            </button>
          </div>
        )}
        {errorMsg && (
          <div className="pointer-events-auto tdm-card border border-red-500/40 px-4 py-3 flex items-start justify-between gap-3 text-xs shadow-lg">
            <span className="flex items-start gap-2 font-semibold text-red-700">
              <Warning size={17} weight="fill" className="text-red-600 shrink-0 mt-0.5" />
              {errorMsg}
            </span>
            <button onClick={() => setErrorMsg(null)} className="text-red-400 hover:text-red-700">
              <X size={15} />
            </button>
          </div>
        )}
      </div>

      {/* UNIFIED DRAWER & MODALS */}
      {selectedMission && (
        <MissionDrawer
          mission={selectedMission}
          fleet={fleet}
          userRole={role}
          onClose={() => setSelectedMissionId(null)}
          onPrintWaybill={() => setPrintWaybillMission(selectedMission)}
          onAssign={handleAssign}
          onDisburseAdvance={handleDisburseAdvance}
          onAddAttachment={handleAddAttachment}
          onReportIncident={handleReportIncident}
          onResolveIncident={handleResolveIncident}
          onCompleteMilestone={handleCompleteMilestone}
          onRecordDischarge={handleRecordDischarge}
          onUploadEir={handleUploadEir}
          onCloseSap={handleCloseSap}
          onRateVehicle={(v) => setRatingVehicle(v)}
        />
      )}

      {printWaybillMission && (
        <WaybillPrintModal
          mission={printWaybillMission}
          corridor={corridors.find((c) => c.code === printWaybillMission.corridorCode)}
          onClose={() => setPrintWaybillMission(null)}
        />
      )}

      {showCreateModal && grants.canPublishOrder && (
        <CreateMissionModal
          corridors={corridors}
          defaultShipper={
            role === 'DONNEUR_ORDRE' ? session.organization : 'TotalEnergies Marketing Mali'
          }
          lockShipper={role === 'DONNEUR_ORDRE'}
          onClose={() => setShowCreateModal(false)}
          onCreated={handleCreatedMission}
          onError={(msg) => setErrorMsg(msg)}
        />
      )}

      {ratingVehicle && grants.canRateCarrier && (
        <RateVehicleModal
          vehicle={ratingVehicle}
          defaultRater={session.organization}
          onClose={() => setRatingVehicle(null)}
          onRated={async () => {
            setRatingVehicle(null);
            showToast('Évaluation enregistrée — Certification Safir mise à jour.');
            await loadAll();
          }}
          onError={(msg) => setErrorMsg(msg)}
        />
      )}
    </div>
  );
}
