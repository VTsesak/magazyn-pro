export interface ServerNetworkConfig {
  mode: 'local' | 'server';
  host: string;
  port: number;
  code: string;
  pcName: string;
  clientId: string;
  sessionToken?: string;
  saved?: boolean;
}

export interface QueuedAction {
  id: string;
  channel: string;
  payload: any;
  createdAt: string;
}

export type ServerConnStatus = 'local' | 'online' | 'offline';

const CFG_KEY = 'magazyn_pro_server_cfg_v1';
const QUEUE_KEY = 'magazyn_pro_offline_queue_v1';

export const MUTATION_CHANNELS = new Set([
  'users:create', 'users:update', 'settings:setMany', 'products:save', 'products:delete',
  'customers:save', 'loyalty:adjust', 'suppliers:save', 'orders:create', 'orders:update',
  'orders:updateStatus', 'purchases:create', 'stocktakes:create', 'stocktakes:updateItem',
  'stocktakes:addNewItem', 'stocktakes:submitForReview', 'stocktakes:approve',
  'expenses:create', 'expenses:delete', 'documents:save', 'import:bulk',
]);

export function getServerConfig(): ServerNetworkConfig {
  try {
    const raw = localStorage.getItem(CFG_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        mode: p.mode === 'server' ? 'server' : 'local',
        host: String(p.host || ''),
        port: Number(p.port || 4850),
        code: String(p.code || ''),
        pcName: String(p.pcName || 'Ноутбук Магазин №1'),
        clientId: String(p.clientId || `pc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
        sessionToken: String(p.sessionToken || ''),
        saved: Boolean(p.saved || (p.host && p.code)),
      };
    }
  } catch {}
  const fresh: ServerNetworkConfig = {
    mode: 'local',
    host: '',
    port: 4850,
    code: '',
    pcName: 'Ноутбук Магазин №1',
    clientId: `pc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  };
  try { localStorage.setItem(CFG_KEY, JSON.stringify(fresh)); } catch {}
  return fresh;
}

export function saveServerConfig(patch: Partial<ServerNetworkConfig>): ServerNetworkConfig {
  const next = { ...getServerConfig(), ...patch };
  try { localStorage.setItem(CFG_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function hasSavedServer(): boolean {
  const c = getServerConfig();
  return Boolean(c.host && c.code);
}

export function forgetSavedServer(): ServerNetworkConfig {
  disconnectServerWs();
  const next = saveServerConfig({ mode: 'local', host: '', port: 4850, code: '', sessionToken: '', saved: false });
  return next;
}

export function getOfflineQueue(): QueuedAction[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

export function enqueueOfflineAction(channel: string, payload: any): QueuedAction[] {
  const q = getOfflineQueue();
  q.push({ id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, channel, payload, createdAt: new Date().toISOString() });
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch {}
  notifyListeners();
  return q;
}

export function clearOfflineQueue(processedIds?: Set<string>): QueuedAction[] {
  const q = processedIds ? getOfflineQueue().filter(x => !processedIds.has(x.id)) : [];
  try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch {}
  notifyListeners();
  return q;
}

export function getBaseHttpUrl(cfg = getServerConfig()) {
  const host = cfg.host.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return `http://${host}:${cfg.port || 4850}`;
}

export function getBaseWsUrl(cfg = getServerConfig()) {
  const host = cfg.host.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '');
  return `ws://${host}:${cfg.port || 4850}`;
}

type Listener = (state: { status: ServerConnStatus; queueCount: number; lastEvent?: any }) => void;
const listeners = new Set<Listener>();
let currentStatus: ServerConnStatus = getServerConfig().mode === 'server' ? 'offline' : 'local';
let activeWs: WebSocket | null = null;
let reconnectTimer: any = null;
let currentUserRef: { name: string; role: string } | null = null;

function notifyListeners(lastEvent?: any) {
  const snap = { status: currentStatus, queueCount: getOfflineQueue().length, lastEvent };
  for (const fn of listeners) {
    try { fn(snap); } catch {}
  }
}

export function subscribeServerStatus(fn: Listener) {
  listeners.add(fn);
  fn({ status: currentStatus, queueCount: getOfflineQueue().length });
  return () => { listeners.delete(fn); };
}

export function getCurrentServerStatus(): ServerConnStatus {
  return currentStatus;
}

export async function flushOfflineQueue(): Promise<{ ok: boolean; flushed: number }> {
  const cfg = getServerConfig();
  const q = getOfflineQueue();
  if (cfg.mode !== 'server' || !cfg.host || q.length === 0) return { ok: true, flushed: 0 };
  try {
    const res = await fetch(`${getBaseHttpUrl(cfg)}/api/sync/flush-queue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-pair-code': cfg.code,
        'x-client-id': cfg.clientId,
        'x-pc-name': encodeURIComponent(cfg.pcName),
      },
      body: JSON.stringify({ actions: q }),
    });
    if (!res.ok) return { ok: false, flushed: 0 };
    const data = await res.json();
    const okIds = new Set<string>((data.results || []).filter((r: any) => r.ok).map((r: any) => r.id));
    clearOfflineQueue(okIds);
    return { ok: true, flushed: okIds.size };
  } catch {
    return { ok: false, flushed: 0 };
  }
}

export async function verifyServerPair(cfg: ServerNetworkConfig, user?: { name: string; role: string } | null) {
  const res = await fetch(`${getBaseHttpUrl(cfg)}/api/pair/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      code: cfg.code,
      clientId: cfg.clientId,
      pcName: cfg.pcName,
      userName: user?.name || 'Адміністратор',
      userRole: user?.role || 'admin',
      osInfo: navigator.platform || 'Windows',
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  saveServerConfig({
    ...cfg,
    mode: 'server',
    saved: true,
    sessionToken: data.sessionToken || `sess_${cfg.clientId}_${Date.now()}`,
  });
  return data;
}

export async function remoteDbCall(channel: string, payload: any = {}) {
  const cfg = getServerConfig();
  const res = await fetch(`${getBaseHttpUrl(cfg)}/api/db/call`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-pair-code': cfg.code,
      'x-client-id': cfg.clientId,
      'x-pc-name': encodeURIComponent(cfg.pcName),
    },
    body: JSON.stringify({ channel, payload }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `Server HTTP ${res.status}`);
  }
  const out = await res.json();
  currentStatus = 'online';
  return out.data;
}

export async function fetchAdminNetworkOverview() {
  const cfg = getServerConfig();
  const res = await fetch(`${getBaseHttpUrl(cfg)}/api/admin/overview`, {
    headers: {
      'x-pair-code': cfg.code,
      'x-client-id': cfg.clientId,
      'x-user-role': 'admin',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function pullDatabaseFromServer(): Promise<{ ok: boolean; bytes?: number; error?: string }> {
  const cfg = getServerConfig();
  const res = await fetch(`${getBaseHttpUrl(cfg)}/api/sync/pull-db`, {
    headers: { 'x-pair-code': cfg.code, 'x-client-id': cfg.clientId },
  });
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
  const ab = await res.arrayBuffer();
  const bytes = new Uint8Array(ab);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  const b64 = btoa(bin);
  if ((window.crmAPI as any)?.importDbBase64) {
    await (window.crmAPI as any).importDbBase64(b64);
  }
  return { ok: true, bytes: bytes.length };
}

export async function pushDatabaseToServer(): Promise<{ ok: boolean; error?: string }> {
  const cfg = getServerConfig();
  if (!(window.crmAPI as any)?.exportDbBase64) return { ok: false, error: 'Electron required for raw DB push' };
  const b64: string = await (window.crmAPI as any).exportDbBase64();
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const res = await fetch(`${getBaseHttpUrl(cfg)}/api/sync/push-db`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/octet-stream', 'x-pair-code': cfg.code, 'x-client-id': cfg.clientId },
    body: arr,
  });
  if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
  return { ok: true };
}

export function disconnectServerWs() {
  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (activeWs) { try { activeWs.close(); } catch {} activeWs = null; }
  currentStatus = getServerConfig().mode === 'server' ? 'offline' : 'local';
  notifyListeners();
}

export function connectServerWs(user?: { name: string; role: string } | null) {
  if (user !== undefined) currentUserRef = user;
  const cfg = getServerConfig();
  if (cfg.mode !== 'server' || !cfg.host || !cfg.code) {
    disconnectServerWs();
    currentStatus = 'local';
    notifyListeners();
    return;
  }

  if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  if (activeWs) { try { activeWs.close(); } catch {} activeWs = null; }

  const q = new URLSearchParams({
    code: cfg.code,
    clientId: cfg.clientId,
    pcName: cfg.pcName,
    userName: currentUserRef?.name || 'Користувач',
    userRole: currentUserRef?.role || 'staff',
    osInfo: navigator.platform || 'Windows',
  });

  try {
    const ws = new WebSocket(`${getBaseWsUrl(cfg)}/?${q.toString()}`);
    activeWs = ws;

    ws.onopen = async () => {
      currentStatus = 'online';
      notifyListeners({ type: 'connected' });
      // Auto-flush any queued offline actions!
      if (getOfflineQueue().length > 0) {
        const flushed = await flushOfflineQueue();
        if (flushed.flushed > 0) notifyListeners({ type: 'queue_flushed', flushed: flushed.flushed });
      }
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'data_changed' || msg.type === 'clients_updated') {
          notifyListeners(msg);
        }
      } catch {}
    };

    ws.onclose = () => {
      if (activeWs === ws) activeWs = null;
      if (getServerConfig().mode === 'server') {
        currentStatus = 'offline';
        notifyListeners();
        reconnectTimer = setTimeout(() => connectServerWs(currentUserRef), 4500);
      }
    };

    ws.onerror = () => {
      try { ws.close(); } catch {}
    };
  } catch {
    currentStatus = 'offline';
    notifyListeners();
    reconnectTimer = setTimeout(() => connectServerWs(currentUserRef), 4500);
  }
}
