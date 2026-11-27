'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  Truck,
  UserCog,
} from 'lucide-react';
import { safirApi, setToken } from '@/lib/api';
import SafirLogo from './SafirLogo';

export type WebUserRole =
  | 'DSI_ADMIN'
  | 'ARMATEUR_FLOTTE'
  | 'DONNEUR_ORDRE'
  | 'AGENT_TERRAIN';

export interface UserSession {
  id?: string;
  role: WebUserRole;
  fullName: string;
  initials: string;
  jobTitle: string;
  organization: string;
  email: string;
  sapErpType?: 'S4HANA' | 'SAP_B1';
  corridorFocus?: string;
}

export const DEMO_SESSIONS: Record<WebUserRole, UserSession> = {
  DSI_ADMIN: {
    id: 'usr-dsi-01',
    role: 'DSI_ADMIN',
    fullName: 'Mohamed DICKO (DSI Tour de Contrôle — S/4HANA)',
    initials: 'MD',
    jobTitle: 'Solution Architect · DSI & SAP BTP',
    organization: 'SAFIR Consulting · Hub Bamako',
    email: 'm.dicko@safirconsulting.net',
    sapErpType: 'S4HANA',
  },
  ARMATEUR_FLOTTE: {
    id: 'usr-arm-01',
    role: 'ARMATEUR_FLOTTE',
    fullName: 'Amadou COULIBALY (Armateur Flotte — S/4HANA)',
    initials: 'AC',
    jobTitle: 'Directeur Exploitation & Chef de Parc',
    organization: 'Sogetra Hydrocarbures & Conteneurs Mali',
    email: 'exploitation@sogetra-mali.ml',
    sapErpType: 'S4HANA',
  },
  DONNEUR_ORDRE: {
    id: 'usr-do-01',
    role: 'DONNEUR_ORDRE',
    fullName: 'Fatoumata KEÏTA (Donneur d’Ordre — S/4HANA)',
    initials: 'FK',
    jobTitle: 'Directrice Supply Chain & Dépôts',
    organization: 'TotalEnergies Marketing Mali',
    email: 'f.keita@totalenergies.ml',
    sapErpType: 'S4HANA',
  },
  AGENT_TERRAIN: {
    id: 'usr-pwa-01',
    role: 'AGENT_TERRAIN',
    fullName: 'Oumar TRAORÉ (Poste Contrôle & Chauffeur PWA)',
    initials: 'OT',
    jobTitle: 'Contrôleur Corridor / Tablette Piste & Douane',
    organization: 'Poste Frontière Kidira / Hub Sotuba',
    email: 'poste.kidira@safir-transport.ml',
    sapErpType: 'S4HANA',
  },
};

const COPY = {
  FR: {
    chip: 'Architecture DSI · SAP S/4HANA & SAP Business One',
    headlineStart: 'Du port d’origine',
    headlineAccent: 'au Hub Bamako.',
    leadBefore: 'Interfaces et droits d’accès (RBAC/ABAC) strictement cloisonnés entre',
    leadRoles: ['Tour de Contrôle DSI', 'Armateurs de Flottes', 'Donneurs d’Ordre', 'Postes Corridor PWA'],
    telemetryTitle: 'CORRIDOR DAKAR–BAMAKO · POSTGIS LIVE',
    telemetryBadge: 'HMAC-SHA256 ACTIF',
    kpi1Title: '5 Corridors',
    kpi1Desc: 'Dakar, Abidjan, Conakry, Lomé, Cotonou',
    kpi2Title: '2 ERP SAP',
    kpi2Desc: 'S/4HANA OData v4 & SAP B1',
    kpi3Title: 'Terrain PWA',
    kpi3Desc: 'QR Signé, 15 °C, EIR & Offline',
    subCard: 'Choisissez un espace métier pour accéder à votre portail sécurisé.',
    selectedPill: 'SÉLECTIONNÉ',
    accountLabel: 'Profil rattaché',
    emailLabel: 'Email professionnel',
    passLabel: 'Mot de passe',
    submitPrefix: 'Ouvrir l’espace',
    authenticating: 'Authentification JWT...',
    showPass: 'Afficher ou masquer le mot de passe',
    toggleTheme: 'Basculer le thème clair ou sombre',
    toggleLang: 'Changer de langue (FR/EN)',
    roles: {
      DSI_ADMIN: {
        title: 'Direction DSI & Tour de Contrôle SAP',
        grants: 'Cockpit PostGIS, audit HSE, rejeu SAP BTP et clôture nettingée',
        shortTag: 'DSI · S/4HANA',
        btn: 'Tour de Contrôle DSI',
      },
      ARMATEUR_FLOTTE: {
        title: 'Armateur / Chef de Parc Flotte',
        grants: 'Bourse de fret, affectation camions, conformité HSE, EIR & PV 15 °C',
        shortTag: 'Flotte B2B',
        btn: 'Armateur Flotte',
      },
      DONNEUR_ORDRE: {
        title: 'Donneur d’Ordre (Pétrolier / Mine / Industrie)',
        grants: 'Publication d’ordres, avance 40 % SAP F-47, Free Time & notation ★',
        shortTag: 'Client Chargeur',
        btn: 'Donneur d’Ordre',
      },
      AGENT_TERRAIN: {
        title: 'Poste Contrôle Corridor / Chauffeur PWA',
        grants: 'Scan QR anti-fraude, file hors-ligne zone blanche & jalons GPS',
        shortTag: 'Terrain PWA',
        btn: 'Poste Corridor PWA',
      },
    },
  },
  EN: {
    chip: 'CIO Architecture · SAP S/4HANA & SAP Business One',
    headlineStart: 'From origin sea port',
    headlineAccent: 'to Hub Bamako.',
    leadBefore: 'Strict role-isolated workspaces (RBAC/ABAC) across',
    leadRoles: ['CIO Control Tower', 'Fleet Carriers', 'B2B Shippers', 'Corridor PWA Checkpoints'],
    telemetryTitle: 'DAKAR–BAMAKO CORRIDOR · POSTGIS LIVE',
    telemetryBadge: 'HMAC-SHA256 ACTIVE',
    kpi1Title: '5 Corridors',
    kpi1Desc: 'Dakar, Abidjan, Conakry, Lomé, Cotonou',
    kpi2Title: '2 SAP ERPs',
    kpi2Desc: 'S/4HANA OData v4 & SAP B1',
    kpi3Title: 'Field PWA',
    kpi3Desc: 'Signed QR, 15 °C, EIR & Offline',
    subCard: 'Select an operational workspace to access your secured portal.',
    selectedPill: 'SELECTED',
    accountLabel: 'Assigned profile',
    emailLabel: 'Work email',
    passLabel: 'Password',
    submitPrefix: 'Open workspace',
    authenticating: 'Signing in...',
    showPass: 'Show or hide password',
    toggleTheme: 'Toggle light or dark theme',
    toggleLang: 'Switch language (FR/EN)',
    roles: {
      DSI_ADMIN: {
        title: 'CIO Control Tower & SAP Governance',
        grants: 'PostGIS cockpit, HSE audit, SAP BTP replay & netted invoicing',
        shortTag: 'CIO · S/4HANA',
        btn: 'CIO Control Tower',
      },
      ARMATEUR_FLOTTE: {
        title: 'Fleet Carrier / Dispatch Manager',
        grants: 'Freight marketplace, truck dispatch, HSE compliance, EIR & 15 °C PV',
        shortTag: 'Carrier B2B',
        btn: 'Carrier Portal',
      },
      DONNEUR_ORDRE: {
        title: 'B2B Shipper (Oil & Gas / Mining / Plant)',
        grants: 'Publish freight orders, 40% SAP F-47 advance, Free Time & ★ rating',
        shortTag: 'Shipper B2B',
        btn: 'Shipper Portal',
      },
      AGENT_TERRAIN: {
        title: 'Corridor Checkpoint / Driver PWA',
        grants: 'Anti-fraud QR verification, offline queue sync & GPS milestones',
        shortTag: 'Field PWA',
        btn: 'Corridor PWA',
      },
    },
  },
} as const;

interface TandemLoginProps {
  onLogin: (session: UserSession) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  lang: 'FR' | 'EN';
  onToggleLang: () => void;
  sessionNotice?: string;
}

export default function TandemLogin({
  onLogin,
  darkMode,
  onToggleDark,
  lang,
  onToggleLang,
  sessionNotice,
}: TandemLoginProps) {
  const [selectedRole, setSelectedRole] = useState<WebUserRole>('DSI_ADMIN');
  const [demoAccounts, setDemoAccounts] = useState<UserSession[]>([]);
  const [email, setEmail] = useState(DEMO_SESSIONS.DSI_ADMIN.email);
  const [password, setPassword] = useState('Safir2026!');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');

  const t = COPY[lang];

  useEffect(() => {
    safirApi
      .getDemoAccounts()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) {
          setDemoAccounts(list);
        }
      })
      .catch(() => {});
  }, []);

  const roleCards: {
    role: WebUserRole;
    title: string;
    grants: string;
    shortTag: string;
    defaultEmail: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      role: 'DSI_ADMIN',
      title: t.roles.DSI_ADMIN.title,
      grants: t.roles.DSI_ADMIN.grants,
      shortTag: t.roles.DSI_ADMIN.shortTag,
      defaultEmail: DEMO_SESSIONS.DSI_ADMIN.email,
      icon: UserCog,
    },
    {
      role: 'ARMATEUR_FLOTTE',
      title: t.roles.ARMATEUR_FLOTTE.title,
      grants: t.roles.ARMATEUR_FLOTTE.grants,
      shortTag: t.roles.ARMATEUR_FLOTTE.shortTag,
      defaultEmail: DEMO_SESSIONS.ARMATEUR_FLOTTE.email,
      icon: Truck,
    },
    {
      role: 'DONNEUR_ORDRE',
      title: t.roles.DONNEUR_ORDRE.title,
      grants: t.roles.DONNEUR_ORDRE.grants,
      shortTag: t.roles.DONNEUR_ORDRE.shortTag,
      defaultEmail: DEMO_SESSIONS.DONNEUR_ORDRE.email,
      icon: Building2,
    },
    {
      role: 'AGENT_TERRAIN',
      title: t.roles.AGENT_TERRAIN.title,
      grants: t.roles.AGENT_TERRAIN.grants,
      shortTag: t.roles.AGENT_TERRAIN.shortTag,
      defaultEmail: DEMO_SESSIONS.AGENT_TERRAIN.email,
      icon: QrCode,
    },
  ];

  const matchingAccounts = demoAccounts.filter((a) => a.role === selectedRole);

  function handleSelectRole(role: WebUserRole, defaultEmail: string) {
    setSelectedRole(role);
    const first = demoAccounts.find((a) => a.role === role);
    setEmail(first?.email || defaultEmail);
    setServerError('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setServerError('');
    setSubmitting(true);
    try {
      const res = await safirApi.login({ email, password });
      setToken(res.accessToken);
      onLogin(res.user);
    } catch (err: any) {
      setServerError(err.message || 'Identifiants invalides (Mot de passe démo : Safir2026!)');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full relative overflow-hidden flex flex-col lg:flex-row bg-[#06152E]">
      {/* Background Industrial Grid & Radial Ambient Glow */}
      <div className="absolute inset-0 industrial-grid-bg opacity-70 pointer-events-none" />
      <div
        className="absolute -top-32 -left-32 w-96 h-96 rounded-full pointer-events-none opacity-20 blur-3xl"
        style={{ background: 'radial-gradient(circle, #0072CE 0%, transparent 70%)' }}
      />
      <div
        className="absolute -bottom-32 left-1/3 w-96 h-96 rounded-full pointer-events-none opacity-15 blur-3xl"
        style={{ background: 'radial-gradient(circle, #F37021 0%, transparent 70%)' }}
      />

      {/* Exact Tandem Diagonal Right Panel */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute inset-0 pointer-events-none transition-colors duration-300"
        style={{
          background: darkMode
            ? 'linear-gradient(135deg, #091A36 0%, #050E1E 100%)'
            : 'linear-gradient(135deg, #EDF3FB 0%, #F7FAFF 100%)',
          clipPath: 'polygon(54% 0, 100% 0, 100% 100%, 40% 100%)',
        }}
      />

      {/* Top-Right Tandem Pills */}
      <div className="relative lg:absolute lg:top-6 lg:right-6 z-30 flex items-center justify-end gap-3 px-6 pt-5 lg:p-0">
        <button
          type="button"
          onClick={onToggleLang}
          aria-label={t.toggleLang}
          className="tdm-pill-btn px-4 py-2 text-xs font-bold flex items-center gap-2 min-h-[40px]"
        >
          <Globe className="w-4 h-4 text-[#0072CE]" aria-hidden="true" />
          <span>{lang}</span>
          <span className="text-[10px] opacity-60" aria-hidden="true">
            ▾
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleDark}
          aria-label={t.toggleTheme}
          title={t.toggleTheme}
          className="tdm-pill-btn w-10 h-10 flex items-center justify-center"
        >
          {darkMode ? (
            <Sun className="w-4 h-4 text-[#F37021]" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-[#0A1F44]" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* LEFT BRANDING */}
      <div className="relative z-10 lg:w-[48%] px-6 sm:px-14 py-8 lg:py-14 flex flex-col justify-between text-white">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.08] backdrop-blur-md border border-white/15 text-[11px] font-semibold text-sky-200 mb-5 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-[#38BDF8] pulse-dot" />
            <span>{t.chip}</span>
          </div>

          <div>
            <SafirLogo variant="dark-bg" size="lg" showTagline subTitle="TRANSPORT" />
          </div>

          <div className="w-16 h-1.5 rounded-full bg-gradient-to-r from-[#F37021] to-[#FFA43A] mt-6 mb-5 shadow-sm" />

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.10] max-w-lg">
            {t.headlineStart}{' '}
            <span className="text-[#38BDF8]">{t.headlineAccent}</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-md leading-relaxed font-normal">
            {t.leadBefore}{' '}
            <strong className="text-white font-bold">{t.leadRoles[0]}</strong>,{' '}
            <strong className="text-white font-bold">{t.leadRoles[1]}</strong>,{' '}
            <strong className="text-white font-bold">{t.leadRoles[2]}</strong> &amp;{' '}
            <strong className="text-white font-bold">{t.leadRoles[3]}</strong>.
          </p>

          {/* Live Corridor Telemetry Preview Box */}
          <div className="mt-7 p-4 rounded-2xl bg-white/[0.06] backdrop-blur-lg border border-white/10 max-w-md shadow-lg">
            <div className="flex items-center justify-between text-[11px] text-slate-300 pb-2 border-b border-white/10">
              <span className="flex items-center gap-1.5 font-bold text-sky-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {t.telemetryTitle}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                {t.telemetryBadge}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-black/25 border border-white/5">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                  Jaugeage 15 °C
                </div>
                <div className="tabular-nums font-bold text-sky-200 mt-0.5 text-sm">
                  47 330 L
                </div>
              </div>
              <div className="p-2 rounded-xl bg-black/25 border border-white/5">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                  Règl. 14 UEMOA
                </div>
                <div className="tabular-nums font-bold text-amber-200 mt-0.5 text-sm">
                  43,9 / 51 T
                </div>
              </div>
              <div className="p-2 rounded-xl bg-black/25 border border-white/5">
                <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                  ISO 6346 / EIR
                </div>
                <div className="tabular-nums font-bold text-emerald-400 mt-0.5 text-sm">
                  VÉRIFIÉ (OK)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Industrial KPIs */}
        <div className="hidden sm:grid grid-cols-3 gap-4 pt-6 border-t border-white/15 max-w-lg text-xs">
          <div className="p-2 rounded-xl hover:bg-white/[0.04] transition">
            <div className="text-[#F37021] font-black text-xl tabular-nums tracking-tight">
              {t.kpi1Title}
            </div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.kpi1Desc}</div>
          </div>
          <div className="p-2 rounded-xl hover:bg-white/[0.04] transition">
            <div className="text-[#38BDF8] font-black text-xl tabular-nums tracking-tight">
              {t.kpi2Title}
            </div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.kpi2Desc}</div>
          </div>
          <div className="p-2 rounded-xl hover:bg-white/[0.04] transition">
            <div className="text-emerald-400 font-black text-xl tabular-nums tracking-tight">
              {t.kpi3Title}
            </div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.kpi3Desc}</div>
          </div>
        </div>
      </div>

      {/* RIGHT LOGIN CARD */}
      <div className="relative z-10 lg:w-[52%] px-5 sm:px-10 pb-10 lg:py-8 flex items-center justify-center">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="tdm-card tdm-orange-corner w-full max-w-[520px] p-6 sm:p-8 space-y-4 shadow-2xl"
        >
          <div className="text-center">
            <div className="inline-flex justify-center">
              <SafirLogo
                variant={darkMode ? 'dark-bg' : 'light-bg'}
                size="md"
                showTagline
                subTitle="TRANSPORT"
              />
            </div>
            <p className="text-xs mt-2 text-[var(--tdm-muted)] font-medium">{t.subCard}</p>
          </div>

          {sessionNotice && (
            <div
              role="status"
              aria-live="polite"
              className="text-xs bg-amber-500/10 text-amber-800 border border-amber-300/60 px-3.5 py-2.5 rounded-xl font-medium"
            >
              {sessionNotice}
            </div>
          )}

          {/* 4 Tactile Role Cards */}
          <div className="space-y-2" role="radiogroup" aria-label={t.accountLabel}>
            {roleCards.map((rc) => {
              const Icon = rc.icon;
              const active = selectedRole === rc.role;
              return (
                <button
                  key={rc.role}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleSelectRole(rc.role, rc.defaultEmail)}
                  className={`w-full text-left p-3 rounded-2xl border transition-all duration-150 flex items-start gap-3 cursor-pointer relative ${
                    active
                      ? 'border-[#0072CE] bg-[#0072CE]/[0.08] shadow-sm ring-1 ring-[#0072CE]/40'
                      : 'border-[var(--tdm-border)] bg-[var(--tdm-surface)] hover:border-slate-400 hover:bg-[var(--tdm-surface-muted)]'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      active
                        ? 'bg-[#0072CE] text-white shadow-md'
                        : 'bg-[var(--tdm-surface-muted)] text-[var(--tdm-muted)] border border-[var(--tdm-border)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-black tracking-tight ${
                          active ? 'text-[#0072CE]' : 'text-[var(--tdm-text)]'
                        }`}
                      >
                        {rc.title}
                      </span>
                      {active ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#F37021] bg-[#F37021]/10 px-2 py-0.5 rounded-full border border-[#F37021]/30 shrink-0">
                          {t.selectedPill}
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-[var(--tdm-muted)] opacity-70 shrink-0">
                          {rc.shortTag}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-[11px] mt-0.5 leading-snug ${
                        active ? 'text-[var(--tdm-text)] font-medium' : 'text-[var(--tdm-muted)]'
                      }`}
                    >
                      {rc.grants}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {matchingAccounts.length > 0 && (
            <div>
              <label
                htmlFor="demo-profile-select"
                className="block text-[11px] font-bold text-[var(--tdm-muted)] mb-1"
              >
                {t.accountLabel} ({matchingAccounts.length})
              </label>
              <select
                id="demo-profile-select"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="horizon-input text-xs font-semibold"
              >
                {matchingAccounts.map((acc) => (
                  <option key={acc.email} value={acc.email}>
                    {acc.fullName} {acc.sapErpType ? `[${acc.sapErpType}]` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label
                htmlFor="login-email"
                className="block text-[11px] font-bold text-[var(--tdm-muted)] mb-1"
              >
                {t.emailLabel}
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="horizon-input text-xs"
                autoComplete="username"
                required
              />
            </div>
            <div className="sm:col-span-5">
              <label
                htmlFor="login-password"
                className="block text-[11px] font-bold text-[var(--tdm-muted)] mb-1"
              >
                {t.passLabel}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="horizon-input pr-9 text-xs"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--tdm-muted)] hover:text-[var(--tdm-text)] cursor-pointer p-1"
                  aria-label={t.showPass}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {serverError && (
            <div
              role="alert"
              aria-live="polite"
              className="text-xs bg-red-50 text-red-800 border border-red-200 px-3 py-2 rounded-xl flex items-center gap-2"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl font-bold text-xs sm:text-sm text-white bg-[#0072CE] hover:bg-[#00569E] flex items-center justify-center gap-2 shadow-md shadow-[#0072CE]/20 transition cursor-pointer disabled:opacity-60 min-h-[44px]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>{t.authenticating}</span>
              </>
            ) : (
              <>
                <span>
                  {t.submitPrefix} {t.roles[selectedRole].btn}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
