const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';
const TOKEN_KEY = 'safir_transport_access_token';
const OFFLINE_QUEUE_KEY = 'safir_transport_offline_queue_v1';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (!token) {
    window.localStorage.removeItem(TOKEN_KEY);
  } else {
    window.localStorage.setItem(TOKEN_KEY, token);
  }
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `idem-${crypto.randomUUID()}`;
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase();
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (['POST', 'PATCH', 'PUT'].includes(method) && !headers['X-Idempotency-Key']) {
    headers['X-Idempotency-Key'] = generateIdempotencyKey();
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    method,
    headers,
    cache: 'no-store',
  });

  if (res.status === 401 && path !== '/auth/login') {
    setToken(null);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('safir:unauthorized'));
    }
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(data.message || 'Erreur API Safir Transport');
  }
  return data as T;
}

export interface OfflineQueuedAction {
  id: string;
  label: string;
  path: string;
  method: 'POST' | 'PATCH';
  body: any;
  idempotencyKey: string;
  createdAt: string;
}

export function getOfflineQueue(): OfflineQueuedAction[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(action: Omit<OfflineQueuedAction, 'id' | 'idempotencyKey' | 'createdAt'>) {
  if (typeof window === 'undefined') return [];
  const queue = getOfflineQueue();
  const item: OfflineQueuedAction = {
    ...action,
    id: `off-${Date.now()}`,
    idempotencyKey: generateIdempotencyKey(),
    createdAt: new Date().toISOString(),
  };
  const updated = [...queue, item];
  window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(updated));
  return updated;
}

export async function flushOfflineQueue(): Promise<{ synced: number; remaining: number }> {
  if (typeof window === 'undefined') return { synced: 0, remaining: 0 };
  const queue = getOfflineQueue();
  if (queue.length === 0) return { synced: 0, remaining: 0 };

  const remaining: OfflineQueuedAction[] = [];
  let synced = 0;
  for (const item of queue) {
    try {
      await request(item.path, {
        method: item.method,
        headers: { 'X-Idempotency-Key': item.idempotencyKey },
        body: JSON.stringify(item.body),
      });
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }
  window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining: remaining.length };
}

export const safirApi = {
  // Auth
  getDemoAccounts: () => request<any[]>('/auth/demo-accounts'),
  login: (payload: { email: string; password: string }) =>
    request<{ accessToken: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<any>('/auth/me'),

  // Core Logistics
  getHealth: () => request<any>('/health'),
  getDashboard: () => request<any>('/dashboard'),
  getCorridors: () => request<any[]>('/corridors'),
  getFleet: () => request<any[]>('/fleet'),
  renewVehicleHse: (id: string) =>
    request<any>(`/fleet/${id}/hse`, { method: 'PATCH', body: JSON.stringify({ extendDays: 180 }) }),
  rateVehicle: (id: string, payload: any) =>
    request<any>(`/fleet/${id}/rate`, { method: 'POST', body: JSON.stringify(payload) }),
  findCandidates: (payload: any) =>
    request<any>('/matching/candidates', { method: 'POST', body: JSON.stringify(payload) }),
  getMissions: () => request<any[]>('/missions'),
  createMission: (payload: any) =>
    request<any>('/missions', { method: 'POST', body: JSON.stringify(payload) }),
  assignVehicle: (missionId: string, vehicleId: string) =>
    request<any>(`/missions/${missionId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ vehicleId, source: 'WEB_PORTAL' }),
    }),
  completeMilestone: (missionId: string, stepId: string, payload?: any) =>
    request<any>(`/missions/${missionId}/milestones/${stepId}/complete`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  recordHydrocarbonDischarge: (missionId: string, payload: any) =>
    request<any>(`/missions/${missionId}/hydrocarbons/discharge`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  uploadContainerEir: (missionId: string, payload: any) =>
    request<any>(`/missions/${missionId}/containers/eir`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  closeMissionSap: (missionId: string) =>
    request<any>(`/missions/${missionId}/sap/close`, { method: 'POST' }),
  disburseAdvance: (missionId: string, method: string) =>
    request<any>(`/missions/${missionId}/advance/disburse`, {
      method: 'POST',
      body: JSON.stringify({ method }),
    }),
  addAttachment: (missionId: string, payload: any) =>
    request<any>(`/missions/${missionId}/attachments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  reportIncident: (missionId: string, payload: any) =>
    request<any>(`/missions/${missionId}/incidents`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resolveIncident: (missionId: string, incId: string) =>
    request<any>(`/missions/${missionId}/incidents/${incId}/resolve`, { method: 'PATCH' }),
  triggerSafirCommerceWebhook: () =>
    request<any>('/integrations/safir-commerce/webhook', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
  simulatePricing: (payload: any) =>
    request<any>('/pricing/simulate', { method: 'POST', body: JSON.stringify(payload) }),
  validateIso6346: (containerNumber: string) =>
    request<any>('/validators/iso6346', {
      method: 'POST',
      body: JSON.stringify({ containerNumber }),
    }),

  // SAP Integration Suite & Event Mesh + Anti-Fraud QR
  getSapEvents: () => request<any[]>('/sap/events'),
  getSapLogs: (limit = 40) => request<any[]>(`/sap/logs?limit=${limit}`),
  replaySapLog: (logId: string) =>
    request<any>(`/sap/logs/${logId}/replay`, { method: 'POST' }),
  getSapEventMesh: (limit = 40) => request<any[]>(`/sap/event-mesh?limit=${limit}`),
  verifyWaybillQr: (payload: {
    qrToken: string;
    checkpointName?: string;
    autoValidateNextMilestone?: boolean;
  }) =>
    request<any>('/missions/verify-qr', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  sendGpsPing: (payload: { vehicleId: string; lat: number; lng: number; label?: string }) =>
    request<any>('/tracking/gps', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export function formatXof(amount?: number): string {
  if (amount === undefined || amount === null) return '0 FCFA';
  return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
}
