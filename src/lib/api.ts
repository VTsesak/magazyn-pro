import { SystemPerfInfo, User } from './types';
import { enqueueOfflineAction, getServerConfig, MUTATION_CHANNELS, remoteDbCall } from './serverClient';

declare global {
  interface Window {
    crmAPI?: {
      isElectron: boolean;
      getSystemInfo: () => Promise<SystemPerfInfo>;
      getPaths: () => Promise<{ dataDir: string; dbPath: string; backupsDir: string; attachmentsDir: string }>;
      chooseDataDir: () => Promise<{ ok: boolean; dataDir?: string }>;
      openPath: (target: string) => Promise<{ ok: boolean }>;
      invoke: (channel: string, payload?: any) => Promise<any>;
      saveAttachment: () => Promise<{ ok: boolean; fileName?: string; filePath?: string }>;
      printHtml: (html: string, title?: string) => Promise<{ ok: boolean }>;
    };
  }
}

export const isElectron = () => Boolean(window.crmAPI?.isElectron);

export const DEFAULT_PAYMENT_METHODS = [
  { id: 'cash', name: 'Готівка', icon: 'banknote', color: '#10B981', enabled: true },
  { id: 'card', name: 'Картка (термінал)', icon: 'credit-card', color: '#2563EB', enabled: true },
  { id: 'iban', name: 'Оплата на рахунок ФОП (IBAN)', icon: 'landmark', color: '#6366F1', enabled: true },
  { id: 'credit', name: 'Кредит / Оплата частинами', icon: 'calendar-clock', color: '#F59E0B', enabled: true },
  { id: 'certificate', name: 'Подарунковий сертифікат', icon: 'gift', color: '#EC4899', enabled: true },
];

export const DEFAULT_DELIVERY_SERVICES = [
  { id: 'novaposhta', name: 'Нова Пошта', color: '#EF4444', enabled: true },
  { id: 'ukrposhta', name: 'Укрпошта', color: '#F59E0B', enabled: true },
  { id: 'meest', name: 'Meest Express', color: '#0EA5E9', enabled: true },
  { id: 'courier', name: 'Власний курʼєр', color: '#10B981', enabled: true },
];

const STORAGE_KEY = 'magazyn_pro_v2_release_db';

function createBrowserSeed() {
  return {
    users: [],
    settings: {
      store_name: 'Магазин Pro',
      store_phone: '',
      store_address: '',
      store_social: '',
      store_edrpou: '',
      store_iban: '',
      receipt_footer: 'Дякуємо за покупку!',
      store_logo_mode: 'generated',
      store_logo_initials: 'MP',
      store_logo_color: '#2563EB',
      store_logo_data: '',
      printer_profile: '58mm',
      payment_methods_json: JSON.stringify(DEFAULT_PAYMENT_METHODS),
      delivery_services_json: JSON.stringify(DEFAULT_DELIVERY_SERVICES),
      loyalty_cashback_pct: '5',
      loyalty_point_value: '1',
      loyalty_activation_days: '0',
      currency: '₴',
      monthly_plan: '150000',
      lang: 'uk',
      perf_mode: 'auto',
      guest_enabled: '0',
      blind_stocktake_staff: '1',
      sound_enabled: '1',
      sound_volume: '75',
      backup_retention: '30',
    },
    products: [],
    customers: [],
    loyalty_transactions: [],
    suppliers: [],
    orders: [],
    purchases: [],
    stocktakes: [],
    expenses: [],
    documents: [],
    audit_logs: [],
    backups: [],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const seed = createBrowserSeed();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

function saveDb(db: any) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function addAudit(db: any, actor: User | null, action: string, entity_type = '', entity_id = '', details: any = {}) {
  db.audit_logs.unshift({
    id: Date.now() + Math.floor(Math.random() * 100),
    user_id: actor?.id ?? null, user_name: actor?.name ?? 'System', action, entity_type, entity_id: String(entity_id), details_json: JSON.stringify(details), created_at: new Date().toISOString(),
  });
}

async function browserDbCall(channel: string, payload: any = {}) {
  const db = loadDb();
  const actor: User | null = payload.__user || null;
  const now = new Date().toISOString();

  switch (channel) {
    case 'users:listPublic':
    case 'users:listAll':
      return db.users.map(({ password, pin, ...rest }: any) => rest);
    case 'users:login': {
      const u = db.users.find((x: any) => x.id === payload.userId && x.is_active);
      if (!u) return { ok: false, error: 'user_not_found' };
      const ok = payload.mode === 'pin' ? String(payload.secret) === String(u.pin) : (String(payload.secret) === String(u.password) || String(payload.secret) === String(u.pin));
      if (!ok) return { ok: false, error: 'invalid_credentials' };
      addAudit(db, u, 'auth.login', 'user', u.id, { mode: payload.mode || 'password' });
      saveDb(db);
      return { ok: true, user: { id: u.id, name: u.name, role: u.role, avatar_color: u.avatar_color } };
    }
    case 'users:verifyAdmin': {
      const admin = db.users.find((x: any) => x.role === 'admin' && (String(x.password) === String(payload.secret) || String(x.pin) === String(payload.secret)));
      return admin ? { ok: true, admin: { id: admin.id, name: admin.name, role: admin.role } } : { ok: false };
    }
    case 'users:create': {
      const id = Date.now();
      db.users.push({ id, name: payload.name, role: payload.role === 'admin' ? 'admin' : 'staff', password: payload.password || '1234', pin: payload.pin || '0000', avatar_color: '#6366F1', is_active: 1, created_at: now });
      saveDb(db);
      return { ok: true, id };
    }
    case 'settings:getAll':
      return { ...db.settings };
    case 'settings:setMany':
      db.settings = { ...db.settings, ...(payload.values || {}) };
      saveDb(db);
      return { ok: true };
    case 'products:list':
      return db.products.map((p: any) => payload.role === 'admin' ? p : { ...p, cost_price: null });
    case 'products:save': {
      const p = payload.product;
      if (p.id) { const i = db.products.findIndex((x: any) => x.id === p.id); if (i >= 0) db.products[i] = { ...db.products[i], ...p, updated_at: now }; }
      else db.products.unshift({ ...p, id: Date.now(), sku: p.sku || `SKU-${Date.now().toString().slice(-4)}`, updated_at: now });
      saveDb(db);
      return { ok: true };
    }
    case 'products:delete':
      db.products = db.products.filter((x: any) => x.id !== payload.id);
      saveDb(db);
      return { ok: true };
    case 'customers:list': return db.customers;
    case 'customers:save': {
      const c = payload.customer;
      if (c.id) { const i = db.customers.findIndex((x: any) => x.id === c.id); if (i >= 0) db.customers[i] = { ...db.customers[i], ...c }; }
      else db.customers.unshift({ ...c, id: Date.now(), total_spent: 0, last_purchase_at: null, loyalty_points: 0, loyalty_discount_pct: Number(c.loyalty_discount_pct || 0), is_vip: c.is_vip ? 1 : 0, created_at: now });
      saveDb(db);
      return { ok: true };
    }
    case 'loyalty:list': return db.loyalty_transactions;
    case 'loyalty:adjust': {
      const c = db.customers.find((x: any) => x.id === payload.customer_id);
      if (c) {
        c.loyalty_points = Math.max(0, Number(c.loyalty_points || 0) + Number(payload.points || 0));
        db.loyalty_transactions.unshift({
          id: Date.now(), customer_id: c.id, customer_name: c.name, customer_phone: c.phone, order_id: null, order_number: null,
          type: Number(payload.points) >= 0 ? 'earn' : 'spend', points: Number(payload.points), amount: 0,
          description: payload.description || 'Ручне коригування', created_at: now,
        });
        saveDb(db);
      }
      return { ok: true };
    }
    case 'suppliers:list': return db.suppliers;
    case 'suppliers:save': {
      const s = payload.supplier;
      if (s.id) { const i = db.suppliers.findIndex((x: any) => x.id === s.id); if (i >= 0) db.suppliers[i] = { ...db.suppliers[i], ...s }; }
      else db.suppliers.unshift({ ...s, id: Date.now(), balance: Number(s.balance || 0), created_at: now });
      saveDb(db);
      return { ok: true };
    }
    case 'orders:list':
      return db.orders.map((o: any) => ({
        ...o,
        total_cost: payload.role === 'admin' ? o.total_cost : null,
        items: (o.items || []).map((it: any) => payload.role === 'admin' ? it : { ...it, unit_cost: null }),
      }));
    case 'orders:create': {
      const {
        customer_id, status = 'paid', payment_method = 'cash', payment_status = 'paid_full',
        paid_amount = 0, discount = 0, loyalty_discount = 0, loyalty_points_used = 0,
        delivery_enabled = 0, delivery_service = '', delivery_type = 'branch',
        delivery_tracking = '', delivery_address = '', notes = '', items = [],
      } = payload;
      const shouldDeduct = status === 'paid' || status === 'completed';
      let subtotal = 0, total_cost = 0;
      const enriched = items.map((it: any) => {
        const prod = db.products.find((p: any) => p.id === it.product_id);
        const unit_price = Number(it.unit_price ?? prod?.sale_price ?? 0);
        const unit_cost = Number(prod?.cost_price ?? 0);
        const qty = Number(it.qty || 1);
        subtotal += unit_price * qty;
        total_cost += unit_cost * qty;
        if (shouldDeduct && prod) prod.stock_qty -= qty;
        return { ...it, product_name: it.product_name || prod?.name || 'Товар', sku: prod?.sku || '', qty, unit_price, unit_cost };
      });
      const total = Math.max(0, subtotal - Number(discount || 0) - Number(loyalty_discount || 0));
      const safePaid = payment_status === 'paid_full' ? total : (payment_status === 'unpaid' || payment_status === 'cod') ? 0 : Math.min(total, Number(paid_amount || 0));
      const id = Date.now();
      const order_number = `ORD-${new Date().getFullYear()}-${String(id).slice(-4)}`;
      const cust = db.customers.find((c: any) => c.id === customer_id);
      let earned = 0;
      if (shouldDeduct && cust) {
        cust.total_spent += total;
        cust.last_purchase_at = now;
        const used = Number(loyalty_points_used || 0);
        const cashbackPct = Number(db.settings.loyalty_cashback_pct || 5);
        earned = Math.floor((total * cashbackPct) / 100);
        if (used > 0) {
          cust.loyalty_points = Math.max(0, Number(cust.loyalty_points || 0) - used);
          db.loyalty_transactions.unshift({ id: id + 1, customer_id: cust.id, customer_name: cust.name, customer_phone: cust.phone, order_id: id, order_number, type: 'spend', points: -used, amount: Number(loyalty_discount || used), description: `Списання у чеку ${order_number}`, created_at: now });
        }
        if (earned > 0) {
          cust.loyalty_points = Number(cust.loyalty_points || 0) + earned;
          db.loyalty_transactions.unshift({ id: id + 2, customer_id: cust.id, customer_name: cust.name, customer_phone: cust.phone, order_id: id, order_number, type: 'earn', points: earned, amount: total, description: `Кешбек ${cashbackPct}% за чек ${order_number}`, created_at: now });
        }
      }
      db.orders.unshift({
        id, order_number, customer_id: customer_id || null, customer_name: cust?.name || payload.customer_name_override || null, customer_name_override: payload.customer_name_override || '',
        user_id: actor?.id ?? null, user_name: actor?.name || 'System', source: payload.source || 'store',
        status, custom_status_label: payload.custom_status_label || '', payment_method, payment_status, paid_amount: safePaid,
        payments_json: typeof payload.payments_json === 'string' ? payload.payments_json : JSON.stringify(payload.payments_json || []),
        subtotal, discount: Number(discount || 0), delivery_cost: Number(payload.delivery_cost || 0), gift_wrap_cost: Number(payload.gift_wrap_cost || 0),
        loyalty_discount: Number(loyalty_discount || 0), loyalty_points_used: Number(loyalty_points_used || 0), loyalty_points_earned: earned,
        total: Math.max(0, total + Number(payload.delivery_cost || 0) + Number(payload.gift_wrap_cost || 0)), total_cost,
        delivery_enabled: delivery_enabled ? 1 : 0, delivery_service, delivery_type, delivery_tracking, delivery_address,
        recipient_name: payload.recipient_name || '', recipient_phone: payload.recipient_phone || '',
        notes, stock_deducted: shouldDeduct ? 1 : 0, loyalty_recorded: shouldDeduct ? 1 : 0, created_at: now, items: enriched,
      });
      addAudit(db, actor, 'order.create', 'order', id, { order_number, total, payment_method, payment_status });
      saveDb(db);
      return { ok: true, id, order_number };
    }
    case 'orders:update': {
      const o = db.orders.find((x: any) => x.id === payload.id);
      if (!o) return { ok: false };
      const patch = payload.patch || {};
      const nextStatus = patch.status !== undefined ? patch.status : o.status;
      const nextDeduct = (nextStatus === 'paid' || nextStatus === 'completed') ? 1 : 0;
      const wasDeduct = o.stock_deducted ? 1 : 0;
      const oldItems = o.items || [];
      const finalItems = Array.isArray(payload.items) ? payload.items.map((it: any) => {
        const prod = db.products.find((p: any) => p.id === it.product_id);
        return {
          product_id: it.product_id || null,
          product_name: it.product_name || prod?.name || 'Товар',
          sku: it.sku || prod?.sku || '',
          qty: Math.max(1, Number(it.qty || 1)),
          unit_price: Number(it.unit_price ?? prod?.sale_price ?? 0),
          unit_cost: it.unit_cost != null ? Number(it.unit_cost) : Number(prod?.cost_price ?? 0),
          discount: Math.max(0, Number(it.discount || 0)),
        };
      }) : oldItems;

      // Apply stock delta
      const oldMap = new Map<number, number>();
      if (wasDeduct) for (const it of oldItems) if (it.product_id) oldMap.set(it.product_id, (oldMap.get(it.product_id) || 0) + Number(it.qty || 0));
      const newMap = new Map<number, number>();
      if (nextDeduct) for (const it of finalItems) if (it.product_id) newMap.set(it.product_id, (newMap.get(it.product_id) || 0) + Number(it.qty || 0));
      for (const pid of new Set([...oldMap.keys(), ...newMap.keys()])) {
        const delta = (newMap.get(pid) || 0) - (oldMap.get(pid) || 0);
        const prod = db.products.find((p: any) => p.id === pid);
        if (prod && delta !== 0) prod.stock_qty -= delta;
      }

      const subtotal = finalItems.reduce((s: number, it: any) => s + Math.max(0, Number(it.qty || 1) * Number(it.unit_price || 0) - Number(it.discount || 0)), 0);
      const total_cost = finalItems.reduce((s: number, it: any) => s + Number(it.qty || 1) * Number(it.unit_cost || 0), 0);
      Object.assign(o, patch, { items: finalItems, subtotal, total_cost, stock_deducted: nextDeduct });
      o.total = Math.max(0, subtotal - Number(o.discount || 0) - Number(o.loyalty_discount || 0) + Number(o.delivery_cost || 0) + Number(o.gift_wrap_cost || 0));
      if (patch.user_id !== undefined) {
        const u = db.users.find((x: any) => x.id === Number(patch.user_id));
        if (u) o.user_name = u.name;
      }
      if (patch.customer_id !== undefined) {
        const c = db.customers.find((x: any) => x.id === Number(patch.customer_id));
        o.customer_name = c ? c.name : (patch.customer_name_override || null);
      } else if (patch.customer_name_override !== undefined) {
        o.customer_name = patch.customer_name_override || null;
      }
      if (patch.payments_json !== undefined) {
        const arr = typeof patch.payments_json === 'string' ? JSON.parse(patch.payments_json) : patch.payments_json;
        o.payments_json = JSON.stringify(arr);
        const sumPaid = arr.reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
        o.paid_amount = sumPaid;
        if (arr.length > 0) o.payment_method = arr[0].method || o.payment_method;
        o.payment_status = arr.length === 0 ? 'unpaid' : arr.some((p: any) => p.type === 'cod') && sumPaid === 0 ? 'cod' : sumPaid >= o.total && o.total > 0 ? 'paid_full' : 'partial';
      }
      addAudit(db, actor, 'order.update', 'order', o.id, patch);
      saveDb(db);
      return { ok: true, id: o.id, total: o.total };
    }
    case 'orders:updateStatus': {
      const o = db.orders.find((x: any) => x.id === payload.id);
      if (o) { o.status = payload.status; addAudit(db, actor, 'order.status', 'order', o.id, { to: payload.status }); saveDb(db); }
      return { ok: true };
    }
    case 'purchases:list': return db.purchases;
    case 'purchases:create': {
      const total = (payload.items || []).reduce((s: number, it: any) => s + Number(it.qty || 0) * Number(it.unit_cost || 0), 0);
      const sup = db.suppliers.find((s: any) => s.id === payload.supplier_id);
      db.purchases.unshift({ id: Date.now(), supplier_id: payload.supplier_id, supplier_name: sup?.name || '', doc_number: `PR-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`, total, status: 'received', notes: '', created_at: now, items: payload.items || [] });
      saveDb(db);
      return { ok: true };
    }
    case 'stocktakes:list': return db.stocktakes.map(({ items, ...rest }: any) => rest);
    case 'stocktakes:get': return db.stocktakes.find((s: any) => s.id === payload.id) || null;
    case 'stocktakes:create': {
      const id = Date.now();
      const items = db.products.map((p: any, i: number) => ({ id: id + i + 1, stocktake_id: id, product_id: p.id, sku: p.sku, barcode: p.barcode, name: p.name, category: p.category, expected_qty: p.stock_qty, actual_qty: 0, cost_price: p.cost_price || 0, sale_price: p.sale_price, scan_source: 'none', is_new_item: 0, was_restored: 0, is_discontinued: p.status === 'discontinued' ? 1 : 0, updated_at: now }));
      db.stocktakes.unshift({ id, title: payload.title || 'Переоблік', status: 'in_progress', blind_mode: payload.blind_mode ? 1 : 0, total_expected_qty: 0, total_actual_qty: 0, scanner_count: 0, manual_count: 0, started_at: now, items });
      saveDb(db);
      return { ok: true, id };
    }
    case 'stocktakes:updateItem': {
      for (const st of db.stocktakes) {
        const it = (st.items || []).find((x: any) => x.id === payload.item_id);
        if (it) { it.actual_qty = Number(payload.actual_qty); it.scan_source = payload.scan_source || 'manual'; if (payload.was_restored) it.was_restored = 1; break; }
      }
      saveDb(db);
      return { ok: true };
    }
    case 'stocktakes:approve': {
      const st = db.stocktakes.find((x: any) => x.id === payload.id);
      if (st) { st.status = 'approved'; saveDb(db); }
      return { ok: true };
    }
    case 'expenses:list':
      if (payload.role !== 'admin') return [];
      return db.expenses;
    case 'expenses:create':
      if (actor?.role !== 'admin') return { ok: false };
      db.expenses.unshift({ id: Date.now(), ...payload, date: payload.date || now.slice(0, 10), created_at: now });
      saveDb(db);
      return { ok: true };
    case 'expenses:delete':
      db.expenses = db.expenses.filter((e: any) => e.id !== payload.id);
      saveDb(db);
      return { ok: true };
    case 'documents:list': return db.documents;
    case 'documents:create': db.documents.unshift({ id: Date.now(), ...payload, created_at: now }); saveDb(db); return { ok: true };
    case 'documents:delete': db.documents = db.documents.filter((d: any) => d.id !== payload.id); saveDb(db); return { ok: true };
    case 'audit:list':
      if (payload.role !== 'admin') return [];
      return db.audit_logs;
    case 'audit:append':
      addAudit(db, actor, payload.action || 'hq.action', payload.entity_type || 'system', payload.entity_id || '', payload.details || {});
      saveDb(db);
      return { ok: true };
    case 'backups:list': return db.backups;
    case 'backups:create': {
      const name = `magazyn_pro_manual_${now.replace(/[:.]/g, '-').slice(0, 19)}.db`;
      db.backups.unshift({ name, path: `%APPDATA%/MagazynPro/data/backups/${name}`, sizeBytes: 192512, createdAt: now, isAuto: false });
      saveDb(db);
      return { ok: true, fileName: name };
    }
    case 'backups:restore': return { ok: true };
    case 'import:bulk': return { ok: true, inserted: 0, updated: 0 };
    default: return null;
  }
}

export async function dbCall(channel: string, payload?: any) {
  const srvCfg = getServerConfig();
  if (srvCfg.mode === 'server' && srvCfg.host && srvCfg.code) {
    try {
      return await remoteDbCall(channel, payload);
    } catch {
      // Server unreachable (blackout / Wi-Fi drop): fallback to local DB and queue mutations!
      if (MUTATION_CHANNELS.has(channel)) {
        enqueueOfflineAction(channel, payload);
      }
    }
  }
  if (window.crmAPI?.isElectron) return window.crmAPI.invoke(channel, payload);
  return browserDbCall(channel, payload);
}

export async function getSystemPerfInfo(): Promise<SystemPerfInfo> {
  if (window.crmAPI?.isElectron) return window.crmAPI.getSystemInfo();
  const cores = Number(navigator.hardwareConcurrency || 4);
  const ramGb = Number((navigator as any).deviceMemory || 8);
  const isWeak = cores <= 2 || ramGb <= 4;
  return { isWeak, recommendedMode: isWeak ? 'performance' : 'full', cpuModel: `${cores} logical cores`, cpuCores: cores, ramGb, gpuName: 'Browser renderer', hasDiscreteGpu: false, reasons: [] };
}

export async function getDataPaths() {
  if (window.crmAPI?.isElectron) return window.crmAPI.getPaths();
  return {
    dataDir: '%APPDATA%/MagazynPro/data/',
    dbPath: '%APPDATA%/MagazynPro/data/store_crm.db',
    backupsDir: '%APPDATA%/MagazynPro/data/backups/',
    attachmentsDir: '%APPDATA%/MagazynPro/data/attachments/',
  };
}
