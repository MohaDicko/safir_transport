import {
  ContainerType,
  Corridor,
  FuelProduct,
  HseCertificate,
  HseCertificateType,
  LogisticsVector,
  MissionPricing,
  Vehicle,
} from './types';

// ISO 6346 Letter value mapping (skips multiples of 11: 11, 22, 33)
const ISO6346_LETTER_VALUES: Record<string, number> = {
  A: 10, B: 12, C: 13, D: 14, E: 15, F: 16, G: 17, H: 18, I: 19,
  J: 20, K: 21, L: 23, M: 24, N: 25, O: 26, P: 27, Q: 28, R: 29,
  S: 30, T: 31, U: 32, V: 34, W: 35, X: 36, Y: 37, Z: 38,
};

export function computeIso6346CheckDigit(prefix10: string): number | null {
  const clean = prefix10.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z]{4}[0-9]{6}$/.test(clean)) return null;

  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const ch = clean[i];
    const val = i < 4 ? ISO6346_LETTER_VALUES[ch] : Number(ch);
    sum += val * Math.pow(2, i);
  }
  const remainder = sum % 11;
  return remainder === 10 ? 0 : remainder;
}

export function validateIso6346(containerNumber: string): {
  valid: boolean;
  normalized: string;
  expectedCheckDigit: number | null;
  reason?: string;
} {
  const normalized = containerNumber.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z]{4}[0-9]{7}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      expectedCheckDigit: null,
      reason: 'Format ISO 6346 invalide (attendu : 4 lettres + 7 chiffres, ex. MSCU1234567).',
    };
  }
  const expected = computeIso6346CheckDigit(normalized.slice(0, 10));
  const actual = Number(normalized[10]);
  if (expected !== actual) {
    return {
      valid: false,
      normalized,
      expectedCheckDigit: expected,
      reason: `Clé de contrôle ISO 6346 incorrecte (reçu ${actual}, attendu ${expected}).`,
    };
  }
  return { valid: true, normalized, expectedCheckDigit: expected };
}

// Thermal expansion coefficients (per °C) for petroleum products (ASTM D1250 simplified)
const THERMAL_COEFFICIENTS: Record<FuelProduct, number> = {
  GASOIL: 0.00085,
  SUPER: 0.0012,
  JET_A1: 0.00095,
};

const FUEL_PENALTY_PRICE_PER_LITER_XOF: Record<FuelProduct, number> = {
  GASOIL: 790,
  SUPER: 845,
  JET_A1: 820,
};

export function normalizeVolumeTo15C(
  observedLiters: number,
  temperatureC: number,
  product: FuelProduct,
): number {
  const alpha = THERMAL_COEFFICIENTS[product] ?? 0.00085;
  const v15 = observedLiters * (1 - alpha * (temperatureC - 15));
  return Math.round(v15 * 100) / 100;
}

export function evaluateHydrocarbonFreinte(params: {
  loadedLiters15C: number;
  unloadedLitersObs: number;
  unloadingTempC: number;
  product: FuelProduct;
  tolerancePercent?: number;
}) {
  const tolerance = params.tolerancePercent ?? 0.3;
  const unloadedLiters15C = normalizeVolumeTo15C(
    params.unloadedLitersObs,
    params.unloadingTempC,
    params.product,
  );
  const freinteLiters = Math.max(0, Math.round((params.loadedLiters15C - unloadedLiters15C) * 100) / 100);
  const freintePercent =
    params.loadedLiters15C > 0
      ? Math.round((freinteLiters / params.loadedLiters15C) * 10000) / 100
      : 0;

  const allowedLossLiters = (params.loadedLiters15C * tolerance) / 100;
  const excessLossLiters =
    freintePercent > tolerance
      ? Math.round((freinteLiters - allowedLossLiters) * 100) / 100
      : 0;
  const unitPrice = FUEL_PENALTY_PRICE_PER_LITER_XOF[params.product] ?? 800;
  const penaltyDebitNoteXof = Math.round(excessLossLiters * unitPrice);

  return {
    unloadedLiters15C,
    freinteLiters,
    freintePercent,
    tolerancePercent: tolerance,
    exceedsTolerance: freintePercent > tolerance,
    excessLossLiters,
    penaltyDebitNoteXof,
  };
}

// UEMOA Règlement 14 (charge à l'essieu & PTRA corridors ouest-africains)
export function evaluateUemoaReglement14(params: {
  vgmTons: number;
  tareTons: number;
  axleCount: number;
}) {
  const maxPtraByAxles: Record<number, number> = {
    4: 38,
    5: 46,
    6: 51,
    7: 54,
  };
  const maxAllowedTons = maxPtraByAxles[params.axleCount] ?? 51;
  const totalGrossTons = Math.round((params.vgmTons + params.tareTons) * 100) / 100;
  const avgAxleLoadTons = Math.round((totalGrossTons / params.axleCount) * 100) / 100;
  const compliant = totalGrossTons <= maxAllowedTons && avgAxleLoadTons <= 11.5;

  return {
    compliant,
    totalGrossTons,
    maxAllowedTons,
    avgAxleLoadTons,
    reason: compliant
      ? 'Conforme au Règlement 14 de l’UEMOA'
      : `Surcharge Règlement 14 UEMOA : PTRA ${totalGrossTons}t > limite ${maxAllowedTons}t (${params.axleCount} essieux)`,
  };
}

// HSE Compliance check for Hydrocarbures tankers
const REQUIRED_TANKER_CERTS: HseCertificateType[] = [
  'CERTIFICAT_JAUGEAGE',
  'TEST_ETANCHEITE',
  'AGREMENT_MATIERES_DANGEREUSES',
  'PERMIS_CHAUFFEUR_HSE',
];

export function evaluateVehicleHseCompliance(
  vehicle: Vehicle,
  referenceDate: Date = new Date(),
): {
  compliant: boolean;
  status: 'COMPLIANT' | 'BLOCKED_EXPIRED';
  expiredCertificates: HseCertificate[];
  missingCertificateTypes: HseCertificateType[];
} {
  if (vehicle.vector !== 'HYDROCARBURES') {
    return {
      compliant: true,
      status: 'COMPLIANT',
      expiredCertificates: [],
      missingCertificateTypes: [],
    };
  }

  const todayMs = referenceDate.getTime();
  const expiredCertificates = vehicle.hseCertificates.filter(
    (c) => new Date(c.expiresAt).getTime() < todayMs,
  );
  const presentTypes = new Set(vehicle.hseCertificates.map((c) => c.type));
  const missingCertificateTypes = REQUIRED_TANKER_CERTS.filter((t) => !presentTypes.has(t));

  const compliant = expiredCertificates.length === 0 && missingCertificateTypes.length === 0;
  return {
    compliant,
    status: compliant ? 'COMPLIANT' : 'BLOCKED_EXPIRED',
    expiredCertificates,
    missingCertificateTypes,
  };
}

// Free Time & Detention Alert Engine (J-3, J-1, Overdue)
export function evaluateContainerFreeTime(
  freeTimeDeadlineIso: string,
  referenceDate: Date = new Date(),
): {
  daysRemaining: number;
  alertLevel: 'OK' | 'ALERT_J3' | 'ALERT_J1' | 'OVERDUE_DETENTION';
  estimatedDetentionXof: number;
} {
  const msPerDay = 1000 * 60 * 60 * 24;
  const diffDays = Math.ceil(
    (new Date(freeTimeDeadlineIso).getTime() - referenceDate.getTime()) / msPerDay,
  );

  if (diffDays < 0) {
    return {
      daysRemaining: diffDays,
      alertLevel: 'OVERDUE_DETENTION',
      estimatedDetentionXof: Math.abs(diffDays) * 45000, // 45 000 XOF/jour de surestaries/détention
    };
  }
  if (diffDays <= 1) {
    return { daysRemaining: diffDays, alertLevel: 'ALERT_J1', estimatedDetentionXof: 0 };
  }
  if (diffDays <= 3) {
    return { daysRemaining: diffDays, alertLevel: 'ALERT_J3', estimatedDetentionXof: 0 };
  }
  return { daysRemaining: diffDays, alertLevel: 'OK', estimatedDetentionXof: 0 };
}

// Complex Multi-Vector Pricing Engine
export function calculateMissionPricing(params: {
  vector: LogisticsVector;
  corridor: Corridor;
  tonnage?: number;
  liters15C?: number;
  containerType?: ContainerType;
  requiresGenset?: boolean;
  demurrageDetentionXof?: number;
  penaltiesXof?: number;
}): MissionPricing {
  const tollsXof = params.corridor.tollEstimateXof;
  const portFeesXof = params.vector === 'CONTENEURS' ? params.corridor.portFeeEstimateXof : 0;
  const demurrageDetentionXof = params.demurrageDetentionXof ?? 0;
  const penaltiesXof = params.penaltiesXof ?? 0;

  let model: MissionPricing['model'] = 'TONNE_KM';
  let unitRateXof = 48;
  let baseFreightXof = 0;

  if (params.vector === 'CONTENEURS') {
    model = 'FORFAIT_BOITE';
    const is20 = params.containerType === "20' DC";
    const baseBox = is20 ? 1450000 : 2150000;
    const distanceFactor = params.corridor.distanceKm / 1200;
    const gensetSurcharge = params.requiresGenset ? 350000 : 0;
    unitRateXof = Math.round(baseBox * distanceFactor) + gensetSurcharge;
    baseFreightXof = unitRateXof;
  } else if (params.vector === 'HYDROCARBURES') {
    model = 'LITRE_KM';
    unitRateXof = 0.055; // 0.055 XOF / Litre / Km (~66 XOF/L sur 1200 km)
    const liters = params.liters15C ?? 45000;
    baseFreightXof = Math.round(liters * params.corridor.distanceKm * unitRateXof);
  } else {
    model = 'TONNE_KM';
    unitRateXof = 48; // 48 XOF / Tonne / Km
    const tons = params.tonnage ?? 30;
    baseFreightXof = Math.round(tons * params.corridor.distanceKm * unitRateXof);
  }

  const grossTotalXof = baseFreightXof + tollsXof + portFeesXof + demurrageDetentionXof;
  const netPayableXof = Math.max(0, grossTotalXof - penaltiesXof);
  const advancePercent = 40;
  const advanceAmountXof = Math.round(grossTotalXof * (advancePercent / 100));
  const balanceRemainingXof = Math.max(0, netPayableXof - advanceAmountXof);

  return {
    model,
    unitRateXof,
    baseFreightXof,
    tollsXof,
    portFeesXof,
    demurrageDetentionXof,
    grossTotalXof,
    penaltiesXof,
    netPayableXof,
    advancePercent,
    advanceAmountXof,
    balanceRemainingXof,
  };
}
