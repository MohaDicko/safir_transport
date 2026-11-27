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
import SafirLogo, { SapGoldPartnerBadge } from './SafirLogo';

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
    chip: 'Safir Connect · Commander. Charger. Livrer.',
    headlineStart: 'Du port d’origine',
    headlineAccent: 'au Hub Bamako.',
    lead: 'La plateforme B2B qui connecte usines, distributeurs et transporteurs, nativement intégrée à SAP (Fret Sec, Citernes 15 °C & Conteneurs ISO 6346).',
    telemetryTitle: 'CORRIDOR DAKAR–BAMAKO · POSTGIS LIVE',
    telemetryBadge: 'HMAC-SHA256 ACTIF',
    kpi1Title: '5 Corridors',
    kpi1Desc: 'Dakar, Abidjan, Conakry, Lomé, Cotonou',
    kpi2Title: '2 ERP SAP',
    kpi2Desc: 'S/4HANA OData v4 & SAP B1',
    kpi3Title: 'Terrain PWA',
    kpi3Desc: 'QR Signé, 15 °C, EIR & Offline',
    subCard: 'Sélectionnez votre espace métier pour accéder au portail sécurisé.',
    selectedPill: 'Actif',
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
        title: 'Tour de Contrôle',
        grants: 'PostGIS, Audit HSE & Clôture SAP',
        btn: 'Tour de Contrôle DSI',
      },
      ARMATEUR_FLOTTE: {
        title: 'Armateur / Flotte',
        grants: 'Bourse, Camions, EIR & PV 15 °C',
        btn: 'Armateur Flotte',
      },
      DONNEUR_ORDRE: {
        title: 'Donneur d’Ordre B2B',
        grants: 'Ordres, Avance F-47 & Notation',
        btn: 'Donneur d’Ordre',
      },
      AGENT_TERRAIN: {
        title: 'Poste Corridor PWA',
        grants: 'QR Anti-fraude & Zone Blanche',
        btn: 'Poste Corridor PWA',
      },
    },
  },
  EN: {
    chip: 'Safir Connect · Order. Load. Deliver.',
    headlineStart: 'From origin sea port',
    headlineAccent: 'to Hub Bamako.',
    lead: 'The B2B platform connecting plants, distributors and carriers, natively integrated with SAP (Dry Freight, 15 °C Tankers & ISO 6346 Containers).',
    telemetryTitle: 'DAKAR–BAMAKO CORRIDOR · POSTGIS LIVE',
    telemetryBadge: 'HMAC-SHA256 ACTIVE',
    kpi1Title: '5 Corridors',
    kpi1Desc: 'Dakar, Abidjan, Conakry, Lomé, Cotonou',
    kpi2Title: '2 SAP ERPs',
    kpi2Desc: 'S/4HANA OData v4 & SAP B1',
    kpi3Title: 'Field PWA',
    kpi3Desc: 'Signed QR, 15 °C, EIR & Offline',
    subCard: 'Select an operational workspace to access your secured portal.',
    selectedPill: 'Active',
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
        title: 'CIO Control Tower',
        grants: 'PostGIS, HSE Audit & SAP Close',
        btn: 'CIO Control Tower',
      },
      ARMATEUR_FLOTTE: {
        title: 'Fleet Carrier',
        grants: 'Marketplace, Trucks, EIR & 15 °C',
        btn: 'Carrier Portal',
      },
      DONNEUR_ORDRE: {
        title: 'B2B Shipper',
        grants: 'Orders, F-47 Advance & Rating',
        btn: 'Shipper Portal',
      },
      AGENT_TERRAIN: {
        title: 'Corridor PWA',
        grants: 'Anti-fraud QR & Offline Sync',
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
        if (Array.isArray(list) && list.length > 0) setDemoAccounts(list);
      })
      .catch(() => {});
  }, []);

  const roleCards: {
    role: WebUserRole;
    title: string;
    grants: string;
    defaultEmail: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      role: 'DSI_ADMIN',
      title: t.roles.DSI_ADMIN.title,
      grants: t.roles.DSI_ADMIN.grants,
      defaultEmail: DEMO_SESSIONS.DSI_ADMIN.email,
      icon: UserCog,
    },
    {
      role: 'ARMATEUR_FLOTTE',
      title: t.roles.ARMATEUR_FLOTTE.title,
      grants: t.roles.ARMATEUR_FLOTTE.grants,
      defaultEmail: DEMO_SESSIONS.ARMATEUR_FLOTTE.email,
      icon: Truck,
    },
    {
      role: 'DONNEUR_ORDRE',
      title: t.roles.DONNEUR_ORDRE.title,
      grants: t.roles.DONNEUR_ORDRE.grants,
      defaultEmail: DEMO_SESSIONS.DONNEUR_ORDRE.email,
      icon: Building2,
    },
    {
      role: 'AGENT_TERRAIN',
      title: t.roles.AGENT_TERRAIN.title,
      grants: t.roles.AGENT_TERRAIN.grants,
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
      {/* Architectural Giant Pyramid Prism Watermark (Inspired by Safir Connect Pitch Deck) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 520"
        className="hidden lg:block absolute bottom-0 left-[-40px] w-[540px] h-auto pointer-events-none opacity-[0.14]"
      >
        <polygon points="300,10 10,510 300,320" fill="#3898FF" />
        <polygon points="300,10 590,510 300,320" fill="#0072CE" />
        <polygon points="10,510 590,510 300,320" fill="#0E3E85" />
      </svg>

      {/* Subtle Ambient Radial Glow */}
      <div
        aria-hidden="true"
        className="absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full pointer-events-none opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #0072CE 0%, transparent 70%)' }}
      />

      {/* Exact Tandem Diagonal Right Panel */}
      <div
        aria-hidden="true"
        className="hidden lg:block absolute inset-0 pointer-events-none transition-colors duration-300"
        style={{
          background: darkMode
            ? 'linear-gradient(135deg, #091A36 0%, #050E1E 100%)'
            : 'linear-gradient(135deg, #EDF3FB 0%, #F7FAFF 100%)',
          clipPath: 'polygon(53% 0, 100% 0, 100% 100%, 41% 100%)',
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
          <Globe className="w-4 h-4 text-[#005EB8]" aria-hidden="true" />
          <span>{lang}</span>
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
      <div className="relative z-10 lg:w-[48%] px-6 sm:px-14 py-10 lg:py-16 flex flex-col justify-between text-white">
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/15 text-xs font-semibold text-sky-200">
              <span className="w-2 h-2 rounded-full bg-[#38BDF8] pulse-dot" />
              <span>{t.chip}</span>
            </div>
            <SapGoldPartnerBadge />
          </div>

          <div>
            <SafirLogo variant="dark-bg" size="lg" showTagline subTitle="TRANSPORT" />
          </div>

          <div className="w-16 h-1 rounded-full bg-[#F37021] mt-7 mb-6" />

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] max-w-lg">
            {t.headlineStart}{' '}
            <span className="text-[#38BDF8]">{t.headlineAccent}</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-4 max-w-md leading-relaxed">
            {t.lead}
          </p>

          {/* Live Corridor Telemetry Preview Box */}
          <div className="mt-8 p-4 rounded-2xl bg-white/[0.06] border border-white/15 max-w-md shadow-lg">
            <div className="flex items-center justify-between text-xs text-slate-200 pb-2.5 border-b border-white/10">
              <span className="flex items-center gap-1.5 font-bold text-sky-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                {t.telemetryTitle}
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold">
                {t.telemetryBadge}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2.5 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-black/25 border border-white/10">
                <div className="text-[11px] text-slate-300 font-semibold">Jaugeage 15 °C</div>
                <div className="tabular-nums font-extrabold text-sky-200 mt-0.5 text-sm">
                  47 330 L
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25 border border-white/10">
                <div className="text-[11px] text-slate-300 font-semibold">Règl. 14 UEMOA</div>
                <div className="tabular-nums font-extrabold text-amber-300 mt-0.5 text-sm">
                  43,9 / 51 T
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-black/25 border border-white/10">
                <div className="text-[11px] text-slate-300 font-semibold">ISO 6346 / EIR</div>
                <div className="tabular-nums font-extrabold text-emerald-400 mt-0.5 text-sm">
                  VÉRIFIÉ (OK)
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Industrial KPIs */}
        <div className="hidden sm:grid grid-cols-3 gap-4 pt-7 border-t border-white/15 max-w-lg text-xs">
          <div>
            <div className="text-[#FB923C] font-extrabold text-xl tabular-nums">
              {t.kpi1Title}
            </div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.kpi1Desc}</div>
          </div>
          <div>
            <div className="text-[#38BDF8] font-extrabold text-xl tabular-nums">
              {t.kpi2Title}
            </div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.kpi2Desc}</div>
          </div>
          <div>
            <div className="text-emerald-400 font-extrabold text-xl tabular-nums">
              {t.kpi3Title}
            </div>
            <div className="text-slate-300 mt-0.5 font-medium">{t.kpi3Desc}</div>
          </div>
        </div>
      </div>

      {/* RIGHT LOGIN CARD (Airy 2x2 Role Grid + Clean Credentials) */}
      <div className="relative z-10 lg:w-[52%] px-5 sm:px-10 pb-10 lg:py-10 flex items-center justify-center">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="tdm-card tdm-orange-corner w-full max-w-[540px] p-6 sm:p-8 space-y-5 shadow-2xl"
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
            <p className="text-xs mt-2.5 text-[var(--tdm-muted)] font-medium">{t.subCard}</p>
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

          {/* 2x2 Tactile Role Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label={t.accountLabel}>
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
                  className={`text-left p-3.5 rounded-2xl border transition-all duration-150 flex items-start gap-3 cursor-pointer ${
                    active
                      ? 'border-[#005EB8] bg-[#005EB8]/[0.07] ring-1 ring-[#005EB8]/30 shadow-sm'
                      : 'border-[var(--tdm-border)] bg-[var(--tdm-surface)] hover:border-slate-400 hover:bg-[var(--tdm-surface-muted)]'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      active
                        ? 'bg-[#005EB8] text-white'
                        : 'bg-[var(--tdm-surface-muted)] text-[var(--tdm-muted)] border border-[var(--tdm-border)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`text-xs font-extrabold truncate ${
                          active ? 'text-[var(--tdm-blue)]' : 'text-[var(--tdm-text)]'
                        }`}
                      >
                        {rc.title}
                      </span>
                      {active && (
                        <span className="text-[11px] font-bold text-[var(--tdm-orange-text)] shrink-0">
                          ● {t.selectedPill}
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-0.5 text-[var(--tdm-muted)] leading-snug">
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
                className="block text-xs font-bold text-[var(--tdm-muted)] mb-1.5"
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
                className="block text-xs font-bold text-[var(--tdm-muted)] mb-1.5"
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
                className="block text-xs font-bold text-[var(--tdm-muted)] mb-1.5"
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
            className="w-full py-3.5 rounded-xl font-bold text-sm text-white bg-[#005EB8] hover:bg-[#00468C] flex items-center justify-center gap-2 shadow-md shadow-[#005EB8]/20 transition cursor-pointer disabled:opacity-60 min-h-[46px]"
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
