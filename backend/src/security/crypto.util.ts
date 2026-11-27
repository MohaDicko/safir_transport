import * as crypto from 'crypto';

const AUTH_SECRET =
  process.env.SAFIR_JWT_SECRET || 'SAFIR_CONNECT_BTP_IAS_HMAC_SECRET_2026';
const QR_HMAC_SECRET =
  process.env.SAFIR_QR_HMAC_SECRET || 'SAFIR_TRANSPORT_ECMR_QR_HMAC_2026';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  role: 'DSI_ADMIN' | 'ARMATEUR_FLOTTE' | 'DONNEUR_ORDRE' | 'AGENT_TERRAIN';
  fullName: string;
  organization: string;
  sapErpType: 'S4HANA' | 'SAP_B1';
  iat?: number;
  exp?: number;
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const pad = 4 - (input.length % 4 || 4);
  const normalized =
    input.replace(/-/g, '+').replace(/_/g, '/') + (pad < 4 ? '='.repeat(pad) : '');
  return Buffer.from(normalized, 'base64').toString('utf8');
}

export function signAccessToken(
  payload: Omit<AuthTokenPayload, 'iat' | 'exp'>,
  ttlSeconds = 60 * 60 * 12,
): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({ ...payload, iat: now, exp: now + ttlSeconds }),
  );
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${header}.${body}`)
    .digest();
  return `${header}.${body}.${base64UrlEncode(sig)}`;
}

export function verifyAccessToken(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest(),
    );
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const decoded = JSON.parse(base64UrlDecode(body)) as AuthTokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (decoded.exp && decoded.exp < now) return null;
    return decoded;
  } catch {
    return null;
  }
}

export interface SignedWaybillEnvelope {
  version: 'SAFIR-ECMR-V2';
  missionId: string;
  reference: string;
  vector: string;
  corridorCode: string;
  shipperName: string;
  documentRef: string;
  plateNumber: string;
  issuedAt: string;
}

export function generateSignedWaybillQr(input: {
  missionId: string;
  reference: string;
  vector: string;
  corridorCode: string;
  shipperName: string;
  documentRef: string;
  plateNumber?: string;
  issuedAt?: string;
}): {
  qrToken: string;
  signatureHash: string;
  envelope: SignedWaybillEnvelope;
} {
  const envelope: SignedWaybillEnvelope = {
    version: 'SAFIR-ECMR-V2',
    missionId: input.missionId,
    reference: input.reference,
    vector: input.vector,
    corridorCode: input.corridorCode,
    shipperName: input.shipperName,
    documentRef: input.documentRef,
    plateNumber: input.plateNumber || 'PENDING-ASSIGN',
    issuedAt: input.issuedAt || new Date().toISOString().slice(0, 10),
  };

  const canonical = JSON.stringify(envelope);
  const signatureHash = crypto
    .createHmac('sha256', QR_HMAC_SECRET)
    .update(canonical)
    .digest('hex');

  const encoded = base64UrlEncode(canonical);
  const qrToken = `SAFIR-QR.${encoded}.${signatureHash.slice(0, 32)}`;

  return { qrToken, signatureHash, envelope };
}

export function verifySignedWaybillQr(qrToken: string): {
  valid: boolean;
  reason?: string;
  envelope?: SignedWaybillEnvelope;
  signaturePrefix?: string;
} {
  if (!qrToken || typeof qrToken !== 'string') {
    return { valid: false, reason: 'Jeton QR manquant ou vide.' };
  }
  const trimmed = qrToken.trim();
  if (!trimmed.startsWith('SAFIR-QR.')) {
    return {
      valid: false,
      reason: 'Format QR inconnu (attendu : SAFIR-QR.<payload>.<hmac>).',
    };
  }
  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    return { valid: false, reason: 'Structure du jeton QR corrompue.' };
  }
  try {
    const canonical = base64UrlDecode(parts[1]);
    const providedSig = parts[2];
    const expectedFull = crypto
      .createHmac('sha256', QR_HMAC_SECRET)
      .update(canonical)
      .digest('hex');
    const expectedPrefix = expectedFull.slice(0, 32);

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedPrefix);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return {
        valid: false,
        reason: 'ALERTE ANTI-FRAUDE : Signature cryptographique HMAC-SHA256 invalide ou falsifiée.',
      };
    }

    const envelope = JSON.parse(canonical) as SignedWaybillEnvelope;
    return {
      valid: true,
      envelope,
      signaturePrefix: expectedPrefix,
    };
  } catch {
    return { valid: false, reason: 'Impossible de décoder la charge utile du QR Code.' };
  }
}
