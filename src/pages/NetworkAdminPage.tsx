import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Check,
  Download,
  Edit3,
  FileSpreadsheet,
  Filter,
  MinusCircle,
  Monitor,
  Package,
  PlusCircle,
  Power,
  RefreshCw,
  Search,
  ShoppingBag,
  Store,
  Trash2,
  TrendingUp,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  fetchAdminNetworkOverview,
  humanizeServerError,
  kickServerClient,
  subscribeServerStatus,
} from '../lib/serverClient';
import { dbCall } from '../lib/api';
import { exportRowsToFile, formatDateTime, formatMoney } from '../lib/format';
import { HelpTip } from '../components/HelpTip';
import { User } from '../lib/types';
import ukDict from '../i18n/uk.json';
import enDict from '../i18n/en.json';

interface Props {
  lang: 'uk' | 'en';
  user: User;
  currency: string;
  activeSection: string;
  settings: Record<string, string>;
  onSelectSection: (sec: string) => void;
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  onRefreshGlobal: () => void;
}

type DatePreset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

interface WarehouseItem {
  id: string;
  name: string;
}

const WRITE_OFF_REASONS_UK = ['Брак / Пошкодження', 'Прострочення', 'Потреби магазину', 'Нестача при переобліку', 'Інше'];
const WRITE_OFF_REASONS_EN = ['Damaged / Defect', 'Expired', 'Store internal use', 'Inventory shortage', 'Other'];

const ORDER_STATUSES = [
  { id: 'new', uk: 'Новий', en: 'New', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  { id: 'processing', uk: 'В роботі', en: 'Processing', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  { id: 'shipped', uk: 'Доставка', en: 'Delivery', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { id: 'paid', uk: 'Оплачено', en: 'Paid', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { id: 'completed', uk: 'Виконано', en: 'Completed', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { id: 'cancelled', uk: 'Скасовано', en: 'Cancelled', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
];

export const NetworkAdminPage: React.FC<Props> = ({
  lang,
  user,
  currency,
  activeSection,
  settings,
  onSelectSection,
  onSaveSettings,
  onRefreshGlobal,
}) => {
  // Strict UI-level security guard (paired with server-side 403 guard)
  if (user.role !== 'admin') return null;

  const am = (lang === 'en' ? enDict : ukDict).adminMonitor;
  const [tab, setTab] = useState<'orders' | 'stock' | 'points' | 'pcs'>('orders');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');

  // Stock HQ filters & modals
  const [stockSearch, setStockSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editingPrice, setEditingPrice] = useState<{
    productId: number;
    field: 'cost' | 'sale';
    value: string;
    scope: 'all' | string; // 'all' or warehouseId
  } | null>(null);
  const [transferModal, setTransferModal] = useState<{
    open: boolean;
    productId: number;
    fromId: string;
    toId: string;
    qty: number;
    comment: string;
  } | null>(null);
  const [restockModal, setRestockModal] = useState<{
    product: any;
    warehouseId: string;
    qty: number;
    comment: string;
  } | null>(null);
  const [writeOffModal, setWriteOffModal] = useState<{
    product: any;
    warehouseId: string;
    qty: number;
    reason: string;
    comment: string;
  } | null>(null);

  // Accounting date range
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [dateFrom, setDateFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));

  // Orders HQ filters & editor modal
  const [ordPointFilter, setOrdPointFilter] = useState('all');
  const [ordSellerFilter, setOrdSellerFilter] = useState('all');
  const [ordStatusFilter, setOrdStatusFilter] = useState('all');
  const [ordSourceFilter, setOrdSourceFilter] = useState('all');
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(prev => (prev === msg ? '' : prev)), 3200);
  };

  const load = async () => {
    try {
      setErr('');
      const res = await fetchAdminNetworkOverview(user.role);
      setData(res);
    } catch (e: any) {
      setErr(humanizeServerError(e, lang));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    return subscribeServerStatus(st => {
      if (st.lastEvent?.type === 'data_changed' || st.lastEvent?.type === 'clients_updated' || st.lastEvent?.type === 'connected') {
        load();
      }
    });
  }, []);

  const warehouses: WarehouseItem[] = useMemo(() => {
    if (Array.isArray(data?.warehouses) && data.warehouses.length > 0) return data.warehouses;
    try {
      const parsed = JSON.parse(settings.warehouses_json || '[]');
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch {}
    return [
      { id: 'main', name: lang === 'en' ? 'Main Warehouse' : 'Основний склад' },
      { id: 'shop', name: lang === 'en' ? 'Store' : 'Магазин' },
    ];
  }, [data?.warehouses, settings.warehouses_json, lang]);

  const whStock: Record<string, Record<string, number>> = useMemo(() => {
    if (data?.warehouseStock && typeof data.warehouseStock === 'object') return data.warehouseStock;
    try { return JSON.parse(settings.warehouse_stock_json || '{}'); } catch { return {}; }
  }, [data?.warehouseStock, settings.warehouse_stock_json]);

  const priceOverrides: Record<string, Record<string, number>> = useMemo(() => {
    if (data?.storePriceOverrides && typeof data.storePriceOverrides === 'object') return data.storePriceOverrides;
    try { return JSON.parse(settings.store_price_overrides_json || '{}'); } catch { return {}; }
  }, [data?.storePriceOverrides, settings.store_price_overrides_json]);

  const stockMovements: any[] = useMemo(() => {
    if (Array.isArray(data?.stockMovements)) return data.stockMovements;
    try { return JSON.parse(settings.stock_movements_json || '[]'); } catch { return []; }
  }, [data?.stockMovements, settings.stock_movements_json]);

  const products: any[] = data?.products || [];
  const allOrders: any[] = data?.liveOrders || [];
  const clients: any[] = data?.clients || [];
  const usersList: any[] = data?.users || [];
  const auditLogs: any[] = data?.auditLogs || [];
  const onlinePcs = clients.filter(c => c.status === 'online').length;

  const selectedStoreId = activeSection.startsWith('store:') ? activeSection.slice(6) : null;
  const selectedStore = selectedStoreId ? warehouses.find(w => w.id === selectedStoreId) || null : null;

  const getProductStoreQty = (p: any, whId: string) => {
    const map = whStock[String(p.id)] || {};
    if (map[whId] !== undefined) return Number(map[whId]);
    return warehouses[0]?.id === whId ? Number(p.stock_qty || 0) : 0;
  };

  const buildFullWhMapForProduct = (p: any): Record<string, number> => {
    const existing = whStock[String(p.id)] || {};
    const out: Record<string, number> = {};
    warehouses.forEach((w, idx) => {
      out[w.id] = existing[w.id] !== undefined ? Number(existing[w.id]) : (idx === 0 ? Number(p.stock_qty || 0) : 0);
    });
    return out;
  };

  // --- HQ ACTION: KICK CLIENT SESSION ---
  const handleKickClient = async (client: any) => {
    if (!window.confirm(`${am.sessions.kickConfirm}\n(${client.userName} · ${client.pcName})`)) return;
    setBusy(true);
    try {
      await kickServerClient(client.clientId, user);
      showToast(am.sessions.kickedToast);
      await load();
    } catch (e: any) {
      setErr(humanizeServerError(e, lang));
    } finally {
      setBusy(false);
    }
  };

  // --- HQ ACTION: INTER-STORE TRANSFER ---
  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModal) return;
    const prod = products.find(p => p.id === transferModal.productId);
    if (!prod || transferModal.fromId === transferModal.toId || transferModal.qty <= 0) return;
    setBusy(true);
    try {
      const pMap = buildFullWhMapForProduct(prod);
      const qty = Math.min(Number(transferModal.qty), Math.max(0, pMap[transferModal.fromId] || 0)) || Number(transferModal.qty);
      pMap[transferModal.fromId] = Math.max(0, (pMap[transferModal.fromId] || 0) - qty);
      pMap[transferModal.toId] = (pMap[transferModal.toId] || 0) + qty;

      const nextWhStock = { ...whStock, [String(prod.id)]: pMap };
      const fromName = warehouses.find(w => w.id === transferModal.fromId)?.name || transferModal.fromId;
      const toName = warehouses.find(w => w.id === transferModal.toId)?.name || transferModal.toId;
      const movement = {
        id: Date.now(),
        type: 'transfer',
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        qty,
        fromId: transferModal.fromId,
        fromName,
        toId: transferModal.toId,
        toName,
        comment: transferModal.comment || '',
        actor: user.name,
        createdAt: new Date().toISOString(),
      };
      const nextMovements = [movement, ...stockMovements].slice(0, 300);

      await onSaveSettings({
        warehouse_stock_json: JSON.stringify(nextWhStock),
        stock_movements_json: JSON.stringify(nextMovements),
      });
      await dbCall('audit:append', {
        __user: user,
        action: 'hq.stock_transfer',
        entity_type: 'product',
        entity_id: String(prod.id),
        details: { product: prod.name, qty, from: fromName, to: toName, comment: transferModal.comment },
      });
      setTransferModal(null);
      showToast(am.stock.transferredOk);
      await load();
      onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  // --- HQ ACTION: INLINE COST / RETAIL PRICE EDIT ---
  const handleSaveInlinePrice = async () => {
    if (!editingPrice) return;
    const prod = products.find(p => p.id === editingPrice.productId);
    const val = Math.max(0, Number(editingPrice.value));
    if (!prod || Number.isNaN(val)) return;
    setBusy(true);
    try {
      if (editingPrice.field === 'cost') {
        await dbCall('products:save', { product: { ...prod, cost_price: val }, __user: user });
        await dbCall('audit:append', {
          __user: user,
          action: 'hq.price_cost_update',
          entity_type: 'product',
          entity_id: String(prod.id),
          details: { product: prod.name, oldCost: prod.cost_price, newCost: val },
        });
      } else if (editingPrice.scope === 'all') {
        await dbCall('products:save', { product: { ...prod, sale_price: val }, __user: user });
        await dbCall('audit:append', {
          __user: user,
          action: 'hq.price_retail_global_update',
          entity_type: 'product',
          entity_id: String(prod.id),
          details: { product: prod.name, oldPrice: prod.sale_price, newPrice: val, scope: 'all' },
        });
      } else {
        const nextOv = {
          ...priceOverrides,
          [String(prod.id)]: { ...(priceOverrides[String(prod.id)] || {}), [editingPrice.scope]: val },
        };
        const stName = warehouses.find(w => w.id === editingPrice.scope)?.name || editingPrice.scope;
        await onSaveSettings({ store_price_overrides_json: JSON.stringify(nextOv) });
        await dbCall('audit:append', {
          __user: user,
          action: 'hq.price_retail_store_update',
          entity_type: 'product',
          entity_id: String(prod.id),
          details: { product: prod.name, store: stName, newPrice: val },
        });
      }
      setEditingPrice(null);
      showToast(am.stock.priceUpdatedOk);
      await load();
      onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  // --- HQ ACTION: QUICK RESTOCK ---
  const handleConfirmRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockModal || restockModal.qty <= 0) return;
    setBusy(true);
    try {
      const prod = restockModal.product;
      const qty = Number(restockModal.qty);
      const pMap = buildFullWhMapForProduct(prod);
      pMap[restockModal.warehouseId] = (pMap[restockModal.warehouseId] || 0) + qty;
      const totalStock = Object.values(pMap).reduce((s, n) => s + Number(n || 0), 0);
      const stName = warehouses.find(w => w.id === restockModal.warehouseId)?.name || restockModal.warehouseId;

      await dbCall('products:save', { product: { ...prod, stock_qty: totalStock }, __user: user });
      const nextMovements = [{
        id: Date.now(),
        type: 'restock',
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        qty,
        toId: restockModal.warehouseId,
        toName: stName,
        comment: restockModal.comment || '',
        actor: user.name,
        createdAt: new Date().toISOString(),
      }, ...stockMovements].slice(0, 300);

      await onSaveSettings({
        warehouse_stock_json: JSON.stringify({ ...whStock, [String(prod.id)]: pMap }),
        stock_movements_json: JSON.stringify(nextMovements),
      });
      await dbCall('audit:append', {
        __user: user,
        action: 'hq.stock_restock',
        entity_type: 'product',
        entity_id: String(prod.id),
        details: { product: prod.name, store: stName, qty, comment: restockModal.comment },
      });
      setRestockModal(null);
      showToast(am.stock.restockedOk);
      await load();
      onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  // --- HQ ACTION: WRITE-OFF ---
  const handleConfirmWriteOff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!writeOffModal || writeOffModal.qty <= 0 || !writeOffModal.comment.trim()) return;
    setBusy(true);
    try {
      const prod = writeOffModal.product;
      const qty = Number(writeOffModal.qty);
      const pMap = buildFullWhMapForProduct(prod);
      pMap[writeOffModal.warehouseId] = Math.max(0, (pMap[writeOffModal.warehouseId] || 0) - qty);
      const totalStock = Object.values(pMap).reduce((s, n) => s + Number(n || 0), 0);
      const stName = warehouses.find(w => w.id === writeOffModal.warehouseId)?.name || writeOffModal.warehouseId;

      await dbCall('products:save', { product: { ...prod, stock_qty: totalStock }, __user: user });
      const nextMovements = [{
        id: Date.now(),
        type: 'write_off',
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        qty,
        fromId: writeOffModal.warehouseId,
        fromName: stName,
        reason: writeOffModal.reason,
        comment: writeOffModal.comment.trim(),
        costValue: qty * Number(prod.cost_price || 0),
        actor: user.name,
        createdAt: new Date().toISOString(),
      }, ...stockMovements].slice(0, 300);

      await onSaveSettings({
        warehouse_stock_json: JSON.stringify({ ...whStock, [String(prod.id)]: pMap }),
        stock_movements_json: JSON.stringify(nextMovements),
      });
      await dbCall('audit:append', {
        __user: user,
        action: 'hq.stock_write_off',
        entity_type: 'product',
        entity_id: String(prod.id),
        details: { product: prod.name, store: stName, qty, reason: writeOffModal.reason, comment: writeOffModal.comment.trim() },
      });
      setWriteOffModal(null);
      showToast(am.stock.writtenOffOk);
      await load();
      onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  // --- HQ ACTION: DELETE PRODUCT ---
  const handleDeleteProduct = async (prod: any) => {
    const msg = Number(prod.stock_qty || 0) > 0
      ? `${am.stock.deleteHasStockWarn}\n${prod.name} (${prod.stock_qty} ${prod.unit})`
      : `${am.stock.deleteConfirm}\n${prod.name}`;
    if (!window.confirm(msg)) return;
    setBusy(true);
    try {
      await dbCall('products:delete', { id: prod.id, __user: user });
      await dbCall('audit:append', {
        __user: user,
        action: 'hq.product_delete',
        entity_type: 'product',
        entity_id: String(prod.id),
        details: { product: prod.name, sku: prod.sku, remainingStock: prod.stock_qty },
      });
      showToast(am.stock.deletedOk);
      await load();
      onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  // --- HQ ACTION: SAVE EDITED ORDER ---
  const handleSaveHqOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setBusy(true);
    try {
      await dbCall('orders:update', {
        id: editingOrder.id,
        patch: {
          status: editingOrder.status,
          payment_status: editingOrder.payment_status,
          paid_amount: Number(editingOrder.paid_amount || 0),
          delivery_tracking: editingOrder.delivery_tracking || '',
          user_id: editingOrder.user_id || null,
          notes: editingOrder.notes || '',
        },
        __user: user,
      });
      await dbCall('audit:append', {
        __user: user,
        action: 'hq.order_update',
        entity_type: 'order',
        entity_id: String(editingOrder.id),
        details: {
          order_number: editingOrder.order_number,
          status: editingOrder.status,
          tracking: editingOrder.delivery_tracking,
          payment_status: editingOrder.payment_status,
        },
      });
      setEditingOrder(null);
      showToast(am.ordersHq.savedOk);
      await load();
      onRefreshGlobal();
    } finally {
      setBusy(false);
    }
  };

  // --- FILTERED STOCK LIST ---
  const lowStockCount = products.filter(p => Number(p.stock_qty || 0) <= Number(p.min_stock ?? 5)).length;
  const filteredProducts = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return products.filter(p => {
      const qtyCheck = selectedStore
        ? getProductStoreQty(p, selectedStore.id) <= Number(p.min_stock ?? 5)
        : Number(p.stock_qty || 0) <= Number(p.min_stock ?? 5);
      if (lowStockOnly && !qtyCheck) return false;
      if (!q) return true;
      return (p.name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q) || (p.barcode || '').includes(q);
    });
  }, [products, stockSearch, lowStockOnly, selectedStore, whStock]);

  // --- DATE RANGE FILTER FOR ACCOUNTING ---
  const dateBounds = useMemo(() => {
    const now = new Date();
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    if (datePreset === 'today') return { from: fmt(now), to: fmt(now) };
    if (datePreset === 'yesterday') {
      const y = new Date(now); y.setDate(y.getDate() - 1);
      return { from: fmt(y), to: fmt(y) };
    }
    if (datePreset === 'week') {
      const w = new Date(now); w.setDate(w.getDate() - 6);
      return { from: fmt(w), to: fmt(now) };
    }
    if (datePreset === 'month') {
      const m = new Date(now); m.setDate(m.getDate() - 29);
      return { from: fmt(m), to: fmt(now) };
    }
    return { from: dateFrom, to: dateTo };
  }, [datePreset, dateFrom, dateTo]);

  const ordersInRange = useMemo(() => {
    return allOrders.filter(o => {
      if (o.status === 'cancelled') return false;
      const dStr = String(o.created_at || '').slice(0, 10);
      return dStr >= dateBounds.from && dStr <= dateBounds.to;
    });
  }, [allOrders, dateBounds]);

  // Accounting breakdown by point + staff cash control + debts
  const accountingData = useMemo(() => {
    const pointMap = new Map<string, any>();
    const staffCashMap = new Map<string, { name: string; cash: number; card: number; iban: number; other: number; total: number }>();
    const debts: any[] = [];

    for (const o of ordersInRange) {
      const point = o.pc_name || (lang === 'en' ? 'Main PC' : 'Головний ПК');
      if (!pointMap.has(point)) {
        pointMap.set(point, {
          point,
          ordersCount: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
          discounts: 0,
          cash: 0,
          card: 0,
          iban: 0,
          writeOffsCount: 0,
        });
      }
      const row = pointMap.get(point);
      const total = Number(o.total || 0);
      const cost = Number(o.total_cost || 0);
      const disc = Number(o.discount || 0) + Number(o.loyalty_discount || 0);
      const paid = o.payment_status === 'paid_full' ? total : Number(o.paid_amount || 0);

      row.ordersCount += 1;
      row.revenue += total;
      row.cost += cost;
      row.profit += (total - cost);
      row.discounts += disc;
      if (o.payment_method === 'cash') row.cash += paid;
      else if (o.payment_method === 'card') row.card += paid;
      else if (o.payment_method === 'iban') row.iban += paid;

      // Staff cashbox
      const staffName = o.user_name || (lang === 'en' ? 'Admin' : 'Адміністратор');
      if (!staffCashMap.has(staffName)) staffCashMap.set(staffName, { name: staffName, cash: 0, card: 0, iban: 0, other: 0, total: 0 });
      const sc = staffCashMap.get(staffName)!;
      if (o.payment_method === 'cash') sc.cash += paid;
      else if (o.payment_method === 'card') sc.card += paid;
      else if (o.payment_method === 'iban') sc.iban += paid;
      else sc.other += paid;
      sc.total += paid;

      if (paid < total - 0.01 || o.payment_status === 'unpaid' || o.payment_status === 'partial' || o.payment_status === 'cod') {
        debts.push({ ...o, paidAmount: paid, remaining: Math.max(0, total - paid) });
      }
    }

    // Count write-offs in range
    const writeOffsInRange = stockMovements.filter(m => {
      if (m.type !== 'write_off') return false;
      const dStr = String(m.createdAt || '').slice(0, 10);
      return dStr >= dateBounds.from && dStr <= dateBounds.to;
    });
    for (const wo of writeOffsInRange) {
      const k = wo.fromName || (lang === 'en' ? 'Warehouse' : 'Склад');
      if (pointMap.has(k)) pointMap.get(k).writeOffsCount += Number(wo.qty || 0);
    }

    return {
      points: Array.from(pointMap.values()),
      staffCash: Array.from(staffCashMap.values()),
      debts,
      totalWriteOffQty: writeOffsInRange.reduce((s, x) => s + Number(x.qty || 0), 0),
    };
  }, [ordersInRange, stockMovements, dateBounds, lang]);

  // Live orders filters
  const uniquePoints = useMemo(() => Array.from(new Set(allOrders.map(o => o.pc_name).filter(Boolean))), [allOrders]);
  const uniqueSellers = useMemo(() => Array.from(new Set(allOrders.map(o => o.user_name).filter(Boolean))), [allOrders]);
  const uniqueSources = useMemo(() => Array.from(new Set(allOrders.map(o => o.source).filter(Boolean))), [allOrders]);

  const filteredLiveOrders = useMemo(() => {
    return allOrders.filter(o => {
      if (selectedStore) {
        const sn = selectedStore.name.toLowerCase();
        const pc = String(o.pc_name || '').toLowerCase();
        if (pc && !pc.includes(sn) && !sn.includes(pc)) return false;
      }
      if (ordPointFilter !== 'all' && o.pc_name !== ordPointFilter) return false;
      if (ordSellerFilter !== 'all' && o.user_name !== ordSellerFilter) return false;
      if (ordStatusFilter !== 'all' && o.status !== ordStatusFilter) return false;
      if (ordSourceFilter !== 'all' && o.source !== ordSourceFilter) return false;
      return true;
    });
  }, [allOrders, selectedStore, ordPointFilter, ordSellerFilter, ordStatusFilter, ordSourceFilter]);

  const exportAccountingReport = (format: 'xlsx' | 'csv') => {
    const rows = accountingData.points.map(r => ({
      [am.accounting.point]: r.point,
      [am.accounting.orders]: r.ordersCount,
      [am.accounting.revenue]: r.revenue,
      [am.accounting.profit]: r.profit,
      [am.accounting.discounts]: r.discounts,
      [am.accounting.avgCheck]: r.ordersCount ? Math.round(r.revenue / r.ordersCount) : 0,
      [am.accounting.cash]: r.cash,
      [am.accounting.card]: r.card,
      [am.accounting.iban]: r.iban,
      [am.accounting.writeOffs]: r.writeOffsCount,
    }));
    exportRowsToFile(rows, `hq-accounting-${dateBounds.from}_${dateBounds.to}`, format);
  };

  // --- RENDER CONSOLIDATED STOCK SECTION (reused in Overview, All Stores & Store Detail) ---
  const renderStockTable = (focusStore: WarehouseItem | null = null) => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={stockSearch}
              onChange={e => setStockSearch(e.target.value)}
              placeholder={am.stock.searchPlaceholder}
              className="h-9 pl-8 pr-3 rounded-lg border border-[#E5E7EB] bg-white text-xs w-60"
            />
          </div>
          <button
            type="button"
            onClick={() => setLowStockOnly(v => !v)}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              lowStockOnly
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white border-rose-200 text-rose-700 hover:bg-rose-50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            {am.stock.lowStockFilter}
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${lowStockOnly ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-700'}`}>
              {lowStockCount}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setTransferModal({
            open: true,
            productId: products[0]?.id || 0,
            fromId: focusStore?.id || warehouses[0]?.id || 'main',
            toId: warehouses.find(w => w.id !== (focusStore?.id || warehouses[0]?.id))?.id || warehouses[1]?.id || 'shop',
            qty: 1,
            comment: '',
          })}
          className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" /> {am.stock.transferBtn}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
              <th className="px-3.5 py-2.5">SKU</th>
              <th className="px-3.5 py-2.5">{am.product}</th>
              {(focusStore ? [focusStore] : warehouses).map(w => (
                <th key={w.id} className="px-3 py-2.5 text-center whitespace-nowrap">{w.name}</th>
              ))}
              {!focusStore && <th className="px-3 py-2.5 text-right">{am.totalStock}</th>}
              <th className="px-3 py-2.5 text-right">{am.stock.costPrice}</th>
              <th className="px-3 py-2.5 text-right">{am.stock.retailPrice}</th>
              <th className="px-3 py-2.5 text-right">{am.stock.margin}</th>
              <th className="px-3 py-2.5 text-right">{am.stock.actions}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {filteredProducts.map(p => {
              const totalQty = Number(p.stock_qty || 0);
              const focusQty = focusStore ? getProductStoreQty(p, focusStore.id) : totalQty;
              const isLow = focusQty <= Number(p.min_stock ?? 5);
              const storeOverridePrice = focusStore ? priceOverrides[String(p.id)]?.[focusStore.id] : undefined;
              const effectiveSale = storeOverridePrice !== undefined ? Number(storeOverridePrice) : Number(p.sale_price || 0);
              const cost = Number(p.cost_price || 0);
              const marginPct = effectiveSale > 0 ? Math.round(((effectiveSale - cost) / effectiveSale) * 100) : 0;
              const hasAnyOverride = Object.keys(priceOverrides[String(p.id)] || {}).length > 0;

              return (
                <tr key={p.id} className={`group transition-colors ${isLow ? 'bg-rose-50/50 hover:bg-rose-50' : 'hover:bg-slate-50'}`}>
                  <td className="px-3.5 py-2.5 font-mono text-slate-500">{p.sku}</td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                      <span>{p.name}</span>
                      {isLow && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold">
                          ≤ {p.min_stock ?? 5}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">{p.category}</div>
                  </td>

                  {(focusStore ? [focusStore] : warehouses).map(w => {
                    const q = getProductStoreQty(p, w.id);
                    return (
                      <td key={w.id} className={`px-3 py-2.5 text-center font-mono font-semibold ${q === 0 ? 'text-rose-600' : 'text-slate-800'}`}>
                        {q}
                      </td>
                    );
                  })}

                  {!focusStore && (
                    <td className={`px-3 py-2.5 text-right font-bold whitespace-nowrap ${isLow ? 'text-rose-700' : 'text-slate-900'}`}>
                      {totalQty} {p.unit}
                    </td>
                  )}

                  {/* Inline Cost Price Edit */}
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {editingPrice?.productId === p.id && editingPrice.field === 'cost' ? (
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="number"
                          autoFocus
                          value={editingPrice.value}
                          onChange={e => setEditingPrice({ ...editingPrice, value: e.target.value })}
                          onKeyDown={e => { if (e.key === 'Enter') handleSaveInlinePrice(); if (e.key === 'Escape') setEditingPrice(null); }}
                          className="w-20 h-7 px-1.5 rounded border border-indigo-400 text-right font-mono text-xs bg-white"
                        />
                        <button type="button" onClick={handleSaveInlinePrice} className="w-6 h-6 rounded bg-emerald-600 text-white flex items-center justify-center"><Check className="w-3.5 h-3.5" /></button>
                        <button type="button" onClick={() => setEditingPrice(null)} className="w-6 h-6 rounded bg-slate-200 text-slate-600 flex items-center justify-center"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingPrice({ productId: p.id, field: 'cost', value: String(cost), scope: 'all' })}
                        className="inline-flex items-center gap-1 font-mono text-slate-600 hover:text-indigo-700"
                        title={am.stock.costPrice}
                      >
                        <span>{formatMoney(cost, currency)}</span>
                        <Edit3 className="w-3 h-3 text-slate-300 group-hover:text-indigo-500" />
                      </button>
                    )}
                  </td>

                  {/* Inline Retail Price Edit (All Stores or Specific Store) */}
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {editingPrice?.productId === p.id && editingPrice.field === 'sale' ? (
                      <div className="inline-flex flex-col items-end gap-1 bg-white p-1.5 rounded-lg border border-indigo-300 shadow-sm">
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="number"
                            autoFocus
                            value={editingPrice.value}
                            onChange={e => setEditingPrice({ ...editingPrice, value: e.target.value })}
                            onKeyDown={e => { if (e.key === 'Enter') handleSaveInlinePrice(); if (e.key === 'Escape') setEditingPrice(null); }}
                            className="w-20 h-7 px-1.5 rounded border border-indigo-400 text-right font-mono text-xs"
                          />
                          <button type="button" onClick={handleSaveInlinePrice} className="w-6 h-6 rounded bg-emerald-600 text-white flex items-center justify-center"><Check className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => setEditingPrice(null)} className="w-6 h-6 rounded bg-slate-200 text-slate-600 flex items-center justify-center"><X className="w-3.5 h-3.5" /></button>
                        </div>
                        <select
                          value={editingPrice.scope}
                          onChange={e => setEditingPrice({ ...editingPrice, scope: e.target.value })}
                          className="h-6 px-1.5 rounded border border-[#E5E7EB] text-[10px] bg-slate-50"
                        >
                          <option value="all">{am.stock.priceScopeAll}</option>
                          {warehouses.map(w => (
                            <option key={w.id} value={w.id}>{w.name}</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="inline-flex flex-col items-end">
                        <button
                          type="button"
                          onClick={() => setEditingPrice({
                            productId: p.id,
                            field: 'sale',
                            value: String(effectiveSale),
                            scope: focusStore ? focusStore.id : 'all',
                          })}
                          className="inline-flex items-center gap-1 font-mono font-bold text-slate-900 hover:text-indigo-700"
                        >
                          <span>{formatMoney(effectiveSale, currency)}</span>
                          <Edit3 className="w-3 h-3 text-slate-300 group-hover:text-indigo-500" />
                        </button>
                        {(storeOverridePrice !== undefined || hasAnyOverride) && (
                          <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 border border-purple-200">
                            {am.stock.localPriceBadge}
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <span className={`px-1.5 py-0.5 rounded font-semibold text-[11px] ${marginPct >= 30 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {marginPct}%
                    </span>
                  </td>

                  {/* HQ Quick Stock Actions */}
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        title={am.stock.restockBtn}
                        onClick={() => setRestockModal({ product: p, warehouseId: focusStore?.id || warehouses[0]?.id || 'main', qty: 5, comment: '' })}
                        className="h-7 px-2 rounded-md border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 inline-flex items-center gap-1 text-[11px] font-semibold"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title={am.stock.transferBtn}
                        onClick={() => setTransferModal({
                          open: true,
                          productId: p.id,
                          fromId: focusStore?.id || warehouses[0]?.id || 'main',
                          toId: warehouses.find(w => w.id !== (focusStore?.id || warehouses[0]?.id))?.id || warehouses[1]?.id || 'shop',
                          qty: 1,
                          comment: '',
                        })}
                        className="h-7 px-2 rounded-md border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 inline-flex items-center gap-1 text-[11px] font-semibold"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title={am.stock.writeOffBtn}
                        onClick={() => setWriteOffModal({
                          product: p,
                          warehouseId: focusStore?.id || warehouses[0]?.id || 'main',
                          qty: 1,
                          reason: (lang === 'en' ? WRITE_OFF_REASONS_EN : WRITE_OFF_REASONS_UK)[0],
                          comment: '',
                        })}
                        className="h-7 px-2 rounded-md border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-700 inline-flex items-center gap-1 text-[11px] font-semibold"
                      >
                        <MinusCircle className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title={am.stock.deleteBtn}
                        onClick={() => handleDeleteProduct(p)}
                        className="h-7 px-2 rounded-md border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 inline-flex items-center gap-1 text-[11px] font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredProducts.length === 0 && (
              <tr><td colSpan={10} className="p-8 text-center text-slate-400">{am.empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  // --- RENDER LIVE ORDERS TABLE ---
  const renderLiveOrders = () => (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Filter className="w-3.5 h-3.5 text-slate-400" />
        <select value={ordPointFilter} onChange={e => setOrdPointFilter(e.target.value)} className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">
          <option value="all">{am.ordersHq.allPoints}</option>
          {uniquePoints.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={ordSellerFilter} onChange={e => setOrdSellerFilter(e.target.value)} className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">
          <option value="all">{am.ordersHq.allSellers}</option>
          {uniqueSellers.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={ordStatusFilter} onChange={e => setOrdStatusFilter(e.target.value)} className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">
          <option value="all">{am.ordersHq.allStatuses}</option>
          {ORDER_STATUSES.map(st => <option key={st.id} value={st.id}>{lang === 'en' ? st.en : st.uk}</option>)}
        </select>
        <select value={ordSourceFilter} onChange={e => setOrdSourceFilter(e.target.value)} className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">
          <option value="all">{am.ordersHq.allSources}</option>
          {uniqueSources.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
              <th className="px-4 py-2.5">№</th>
              <th className="px-4 py-2.5">{am.pcUser}</th>
              <th className="px-4 py-2.5">{am.customer}</th>
              <th className="px-4 py-2.5">{am.status}</th>
              <th className="px-4 py-2.5">ТТН / Source</th>
              <th className="px-4 py-2.5">{am.time}</th>
              <th className="px-4 py-2.5 text-right">{am.total}</th>
              <th className="px-4 py-2.5 text-right">{am.profit}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {filteredLiveOrders.map(o => {
              const stMeta = ORDER_STATUSES.find(s => s.id === o.status) || ORDER_STATUSES[0];
              return (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => setEditingOrder({ ...o })}
                      className="font-mono font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
                    >
                      {o.order_number}
                      <Edit3 className="w-3 h-3 opacity-60" />
                    </button>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-medium text-slate-900">{o.user_name || '—'}</span>
                    {o.pc_name && <span className="text-slate-400"> · {o.pc_name}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{o.customer_name || (lang === 'en' ? 'Walk-in' : 'Роздріб')}</td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${stMeta.cls}`}>
                      {lang === 'en' ? stMeta.en : stMeta.uk}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-500">
                    {o.delivery_tracking ? o.delivery_tracking : <span className="text-slate-400 capitalize">{o.source || 'store'}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">{formatDateTime(o.created_at)}</td>
                  <td className="px-4 py-2.5 text-right font-bold">{formatMoney(o.total, currency)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                    {formatMoney(Number(o.total || 0) - Number(o.total_cost || 0), currency)}
                  </td>
                </tr>
              );
            })}
            {filteredLiveOrders.length === 0 && (
              <tr><td colSpan={8} className="p-8 text-center text-slate-400">{am.empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  // --- RENDER ACCOUNTING / SALES BY POINT SECTION ---
  const renderAccounting = () => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {([
            { id: 'today', label: am.accounting.today },
            { id: 'yesterday', label: am.accounting.yesterday },
            { id: 'week', label: am.accounting.week },
            { id: 'month', label: am.accounting.month },
            { id: 'custom', label: am.accounting.custom },
          ] as const).map(p => (
            <button
              key={p.id}
              type="button"
              onClick={() => setDatePreset(p.id)}
              className={`h-8 px-3 rounded-lg font-semibold border transition-colors ${
                datePreset === p.id ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white border-[#E5E7EB] text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p.label}
            </button>
          ))}
          {datePreset === 'custom' && (
            <div className="inline-flex items-center gap-1.5 ml-1">
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-8 px-2 rounded-lg border border-[#E5E7EB] bg-white" />
              <span>—</span>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-8 px-2 rounded-lg border border-[#E5E7EB] bg-white" />
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => exportAccountingReport('xlsx')} className="h-8 px-3 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5">
            <FileSpreadsheet className="w-3.5 h-3.5" /> {am.accounting.exportXlsx}
          </button>
          <button type="button" onClick={() => exportAccountingReport('csv')} className="h-8 px-3 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> {am.accounting.exportCsv}
          </button>
        </div>
      </div>

      {/* Main Points Financial Table */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
              <th className="px-3.5 py-2.5">{am.accounting.point}</th>
              <th className="px-3 py-2.5 text-center">{am.accounting.orders}</th>
              <th className="px-3 py-2.5 text-right">{am.accounting.revenue}</th>
              <th className="px-3 py-2.5 text-right">{am.accounting.profit}</th>
              <th className="px-3 py-2.5 text-right">{am.accounting.discounts}</th>
              <th className="px-3 py-2.5 text-right">{am.accounting.avgCheck}</th>
              <th className="px-3 py-2.5 text-right">{am.accounting.cash}</th>
              <th className="px-3 py-2.5 text-right">{am.accounting.card}</th>
              <th className="px-3 py-2.5 text-right">{am.accounting.iban}</th>
              <th className="px-3 py-2.5 text-center">{am.accounting.writeOffs}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {accountingData.points.map(r => (
              <tr key={r.point} className="hover:bg-slate-50">
                <td className="px-3.5 py-3 font-bold text-slate-900">{r.point}</td>
                <td className="px-3 py-3 text-center font-semibold">{r.ordersCount}</td>
                <td className="px-3 py-3 text-right font-bold">{formatMoney(r.revenue, currency)}</td>
                <td className="px-3 py-3 text-right font-bold text-emerald-700">{formatMoney(r.profit, currency)}</td>
                <td className="px-3 py-3 text-right text-amber-700">{formatMoney(r.discounts, currency)}</td>
                <td className="px-3 py-3 text-right font-mono">{formatMoney(r.ordersCount ? r.revenue / r.ordersCount : 0, currency)}</td>
                <td className="px-3 py-3 text-right font-mono">{formatMoney(r.cash, currency)}</td>
                <td className="px-3 py-3 text-right font-mono">{formatMoney(r.card, currency)}</td>
                <td className="px-3 py-3 text-right font-mono">{formatMoney(r.iban, currency)}</td>
                <td className="px-3 py-3 text-center font-mono text-rose-600">{r.writeOffsCount}</td>
              </tr>
            ))}
            {accountingData.points.length === 0 && (
              <tr><td colSpan={10} className="p-8 text-center text-slate-400">{am.empty}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Cashbox Control by Staff + Debts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
            <Wallet className="w-4 h-4 text-indigo-600" /> {am.accounting.cashControlTitle}
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="py-1.5">{am.sessions.user}</th>
                <th className="py-1.5 text-right">{am.accounting.cash}</th>
                <th className="py-1.5 text-right">{am.accounting.card}</th>
                <th className="py-1.5 text-right">{am.accounting.iban}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {accountingData.staffCash.map(s => (
                <tr key={s.name}>
                  <td className="py-2 font-semibold text-slate-800">{s.name}</td>
                  <td className="py-2 text-right font-mono text-emerald-700">{formatMoney(s.cash, currency)}</td>
                  <td className="py-2 text-right font-mono text-blue-700">{formatMoney(s.card, currency)}</td>
                  <td className="py-2 text-right font-mono text-indigo-700">{formatMoney(s.iban, currency)}</td>
                </tr>
              ))}
              {accountingData.staffCash.length === 0 && (
                <tr><td colSpan={4} className="py-6 text-center text-slate-400">{am.empty}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> {am.accounting.debtsTitle}
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
              {accountingData.debts.length}
            </span>
          </div>
          {accountingData.debts.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">{am.accounting.noDebts}</div>
          ) : (
            <div className="divide-y divide-[#E5E7EB] max-h-56 overflow-y-auto text-xs">
              {accountingData.debts.map(d => (
                <div key={d.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <button type="button" onClick={() => setEditingOrder({ ...d })} className="font-mono font-bold text-indigo-600 hover:underline">
                      {d.order_number}
                    </button>
                    <span className="text-slate-600 ml-2">{d.customer_name || 'Роздріб'}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-slate-500 mr-2">{am.accounting.paid}: {formatMoney(d.paidAmount, currency)}</span>
                    <span className="font-bold text-rose-600">{am.accounting.remaining}: {formatMoney(d.remaining, currency)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // --- RENDER ACTIVE SESSIONS / PCS ---
  const renderSessions = () => (
    <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
            <th className="px-4 py-2.5">{am.sessions.device}</th>
            <th className="px-4 py-2.5">{am.sessions.user}</th>
            <th className="px-4 py-2.5">IP</th>
            <th className="px-4 py-2.5">{am.status}</th>
            <th className="px-4 py-2.5">{am.sessions.lastSeen}</th>
            <th className="px-4 py-2.5 text-right">{am.stock.actions}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E7EB]">
          {clients.map(c => (
            <tr key={c.clientId} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-bold text-slate-900">{c.pcName}</td>
              <td className="px-4 py-3 text-slate-700">{c.userName} <span className="text-[10px] text-slate-400">({c.userRole})</span></td>
              <td className="px-4 py-3 font-mono text-slate-500">{c.ip}</td>
              <td className="px-4 py-3">
                {c.status === 'online'
                  ? <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">● {am.sessions.online}</span>
                  : <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-semibold">○ {am.sessions.offline}</span>}
              </td>
              <td className="px-4 py-3 font-mono text-slate-500">{formatDateTime(c.lastSeenAt || c.connectedAt)}</td>
              <td className="px-4 py-3 text-right">
                {c.status === 'online' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleKickClient(c)}
                    className="h-7 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold inline-flex items-center gap-1"
                  >
                    <Power className="w-3 h-3" /> {am.sessions.kickBtn}
                  </button>
                )}
              </td>
            </tr>
          ))}
          {clients.length === 0 && (
            <tr><td colSpan={6} className="p-8 text-center text-slate-400">{am.empty}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );

  // --- STORE DETAIL VIEW (when a specific store is selected from left tree) ---
  const renderStoreDetail = (store: WarehouseItem) => {
    const today = new Date().toISOString().slice(0, 10);
    const storeOrdersToday = allOrders.filter(o => {
      if (o.status === 'cancelled' || !String(o.created_at || '').startsWith(today)) return false;
      const pc = String(o.pc_name || '').toLowerCase();
      const sn = store.name.toLowerCase();
      return !pc || pc.includes(sn) || sn.includes(pc);
    });
    const rev = storeOrdersToday.reduce((s, o) => s + Number(o.total || 0), 0);
    const prof = storeOrdersToday.reduce((s, o) => s + (Number(o.total || 0) - Number(o.total_cost || 0)), 0);
    const shiftClients = clients.filter(c => c.status === 'online');

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl border border-[#E5E7EB] p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-indigo-600 uppercase">{am.storeDetail.title}</div>
              <h3 className="text-base font-bold text-slate-900">{store.name}</h3>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTransferModal({
                open: true,
                productId: products[0]?.id || 0,
                fromId: warehouses.find(w => w.id !== store.id)?.id || warehouses[0]?.id || 'main',
                toId: store.id,
                qty: 1,
                comment: '',
              })}
              className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> {am.storeDetail.quickTransferHere}
            </button>
            <button
              type="button"
              onClick={() => setTransferModal({
                open: true,
                productId: products[0]?.id || 0,
                fromId: store.id,
                toId: warehouses.find(w => w.id !== store.id)?.id || warehouses[0]?.id || 'main',
                qty: 1,
                comment: '',
              })}
              className="h-8 px-3 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> {am.storeDetail.quickTransferFrom}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
            <div className="text-[11px] text-slate-500">{am.storeDetail.todayRevenue}</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{formatMoney(rev, currency)}</div>
          </div>
          <div className="bg-white rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="text-[11px] text-emerald-700 font-semibold">{am.storeDetail.todayProfit}</div>
            <div className="text-xl font-extrabold text-emerald-700 mt-1">{formatMoney(prof, currency)}</div>
          </div>
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
            <div className="text-[11px] text-slate-500">{am.storeDetail.todayOrders}</div>
            <div className="text-xl font-extrabold text-slate-900 mt-1">{storeOrdersToday.length}</div>
          </div>
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
            <div className="text-[11px] text-slate-500 flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-emerald-600" /> {am.storeDetail.onShift}</div>
            <div className="text-xs font-semibold text-slate-800 mt-1.5 truncate">
              {shiftClients.length > 0 ? shiftClients.map(c => c.userName).join(', ') : am.storeDetail.noOneOnline}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">{am.storeDetail.storeStock}: {store.name}</h4>
          {renderStockTable(store)}
        </div>

        {/* Recent audit actions */}
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-2">
          <div className="text-xs font-bold text-slate-800">{am.storeDetail.recentActions}</div>
          <div className="divide-y divide-[#E5E7EB] max-h-48 overflow-y-auto text-xs">
            {auditLogs.slice(0, 12).map((a: any) => (
              <div key={a.id} className="py-1.5 flex items-center justify-between gap-2">
                <div className="truncate">
                  <span className="font-semibold text-slate-900">{a.user_name}</span>
                  <span className="mx-1.5 px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-600">{a.action}</span>
                  <span className="text-slate-500 truncate">{a.details_json}</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">{formatDateTime(a.created_at)}</span>
              </div>
            ))}
            {auditLogs.length === 0 && <div className="py-4 text-center text-slate-400">{am.empty}</div>}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            {activeSection === 'sessions' ? <Monitor className="w-5 h-5" /> : selectedStore ? <Store className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
          </div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-bold text-slate-900">
              {activeSection === 'sessions'
                ? am.sessions.title
                : activeSection === 'all_stores'
                  ? am.sidebar.allStores
                  : selectedStore
                    ? selectedStore.name
                    : am.title}
            </h2>
            <HelpTip text={am.helpTip} />
          </div>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
            ● Live WebSocket
          </span>
        </div>
        <button onClick={load} className="h-8 px-3 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> {am.refresh}
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" /> {toast}
        </div>
      )}
      {err && <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">{err}</div>}

      {/* ROUTE 1: ACTIVE SESSIONS / PCS */}
      {activeSection === 'sessions' && renderSessions()}

      {/* ROUTE 2: SPECIFIC STORE SNAPSHOT */}
      {selectedStore && renderStoreDetail(selectedStore)}

      {/* ROUTE 3: DAY OVERVIEW or ALL STORES */}
      {activeSection !== 'sessions' && !selectedStore && (
        <>
          {/* Admin-Only Live KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
              <div className="text-[11px] text-slate-500 font-medium">{am.kpiRevenue}</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">{formatMoney(data?.todayStats?.revenue || 0, currency)}</div>
            </div>
            <div className="bg-white rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="text-[11px] text-emerald-700 font-semibold">{am.kpiProfit}</div>
              <div className="text-xl font-extrabold text-emerald-700 mt-1">{formatMoney(data?.todayStats?.profit || 0, currency)}</div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
              <div className="text-[11px] text-slate-500 font-medium">{am.kpiOrders}</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">{data?.todayStats?.ordersCount || 0}</div>
            </div>
            <button
              type="button"
              onClick={() => onSelectSection('sessions')}
              className="bg-white rounded-xl border border-[#E5E7EB] hover:border-indigo-300 p-4 text-left transition-colors"
            >
              <div className="text-[11px] text-slate-500 font-medium">{am.kpiPcs}</div>
              <div className="text-xl font-extrabold text-indigo-700 mt-1">{onlinePcs} <span className="text-xs font-normal text-slate-400">/ {clients.length}</span></div>
            </button>
          </div>

          {/* HQ Role Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-[#E5E7EB] text-xs">
            {([
              { id: 'orders', label: am.tabs.orders, icon: <ShoppingBag className="w-3.5 h-3.5" /> },
              { id: 'stock', label: am.tabs.stock, icon: <Package className="w-3.5 h-3.5" />, badge: lowStockCount > 0 ? lowStockCount : undefined },
              { id: 'points', label: am.tabs.points, icon: <TrendingUp className="w-3.5 h-3.5" /> },
              { id: 'pcs', label: am.tabs.pcs, icon: <Monitor className="w-3.5 h-3.5" /> },
            ] as const).map(item => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 ${tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
              >
                {item.icon} {item.label}
                {'badge' in item && item.badge !== undefined && (
                  <span className="px-1.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">{item.badge}</span>
                )}
              </button>
            ))}
          </div>

          {tab === 'orders' && renderLiveOrders()}
          {tab === 'stock' && renderStockTable(null)}
          {tab === 'points' && renderAccounting()}
          {tab === 'pcs' && renderSessions()}
        </>
      )}

      {/* === MODAL: INTER-STORE TRANSFER === */}
      {transferModal?.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmTransfer} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-indigo-600" /> {am.stock.transferBtn}
              </div>
              <button type="button" onClick={() => setTransferModal(null)} className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="text-slate-500 font-semibold">{am.product}</label>
                <select
                  value={transferModal.productId}
                  onChange={e => setTransferModal({ ...transferModal, productId: Number(e.target.value) })}
                  className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
                >
                  {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 font-semibold">{am.stock.fromStore}</label>
                  <select
                    value={transferModal.fromId}
                    onChange={e => setTransferModal({ ...transferModal, fromId: e.target.value })}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
                  >
                    {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 font-semibold">{am.stock.toStore}</label>
                  <select
                    value={transferModal.toId}
                    onChange={e => setTransferModal({ ...transferModal, toId: e.target.value })}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
                  >
                    {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-500 font-semibold">{am.stock.qty}</label>
                  <input
                    type="number"
                    min={1}
                    value={transferModal.qty}
                    onChange={e => setTransferModal({ ...transferModal, qty: Number(e.target.value) })}
                    className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-500 font-semibold">{am.stock.comment}</label>
                  <input
                    value={transferModal.comment}
                    onChange={e => setTransferModal({ ...transferModal, comment: e.target.value })}
                    placeholder="Переміщення з офісу..."
                    className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTransferModal(null)} className="h-9 px-3.5 rounded-lg border border-[#E5E7EB]">Скасувати</button>
                <button type="submit" disabled={busy || transferModal.fromId === transferModal.toId} className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold">
                  {am.stock.confirmTransfer}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* === MODAL: QUICK RESTOCK === */}
      {restockModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmRestock} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-emerald-600" /> {am.stock.restockBtn}: {restockModal.product.name}
              </div>
              <button type="button" onClick={() => setRestockModal(null)} className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="text-slate-500 font-semibold">{am.stock.toStore}</label>
                <select value={restockModal.warehouseId} onChange={e => setRestockModal({ ...restockModal, warehouseId: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                  {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-500 font-semibold">{am.stock.qty}</label>
                  <input type="number" min={1} value={restockModal.qty} onChange={e => setRestockModal({ ...restockModal, qty: Number(e.target.value) })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono" />
                </div>
                <div className="col-span-2">
                  <label className="text-slate-500 font-semibold">{am.stock.comment}</label>
                  <input value={restockModal.comment} onChange={e => setRestockModal({ ...restockModal, comment: e.target.value })} placeholder="Дозакупівля / прихід..." className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRestockModal(null)} className="h-9 px-3.5 rounded-lg border border-[#E5E7EB]">Скасувати</button>
                <button type="submit" disabled={busy} className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">{am.stock.confirmRestock}</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* === MODAL: WRITE-OFF WITH MANDATORY COMMENT === */}
      {writeOffModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmWriteOff} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <MinusCircle className="w-4 h-4 text-amber-600" /> {am.stock.writeOffBtn}: {writeOffModal.product.name}
              </div>
              <button type="button" onClick={() => setWriteOffModal(null)} className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 font-semibold">{am.stock.fromStore}</label>
                  <select value={writeOffModal.warehouseId} onChange={e => setWriteOffModal({ ...writeOffModal, warehouseId: e.target.value })} className="w-full h-9 px-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                    {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 font-semibold">{am.stock.qty}</label>
                  <input type="number" min={1} value={writeOffModal.qty} onChange={e => setWriteOffModal({ ...writeOffModal, qty: Number(e.target.value) })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono" />
                </div>
              </div>
              <div>
                <label className="text-slate-500 font-semibold">{am.stock.reason}</label>
                <select value={writeOffModal.reason} onChange={e => setWriteOffModal({ ...writeOffModal, reason: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                  {(lang === 'en' ? WRITE_OFF_REASONS_EN : WRITE_OFF_REASONS_UK).map(r => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="text-slate-500 font-semibold">{am.stock.comment} *</label>
                <textarea required rows={2} value={writeOffModal.comment} onChange={e => setWriteOffModal({ ...writeOffModal, comment: e.target.value })} className="w-full p-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setWriteOffModal(null)} className="h-9 px-3.5 rounded-lg border border-[#E5E7EB]">Скасувати</button>
                <button type="submit" disabled={busy || !writeOffModal.comment.trim()} className="h-9 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold">{am.stock.confirmWriteOff}</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* === MODAL: EDIT ORDER FROM HQ === */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveHqOrder} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-lg shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-indigo-600" /> {am.ordersHq.editOrderTitle}: <span className="font-mono text-indigo-600">{editingOrder.order_number}</span>
              </div>
              <button type="button" onClick={() => setEditingOrder(null)} className="w-7 h-7 rounded-lg hover:bg-slate-100 flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 font-semibold">{am.ordersHq.statusLabel}</label>
                  <select value={editingOrder.status} onChange={e => setEditingOrder({ ...editingOrder, status: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                    {ORDER_STATUSES.map(st => <option key={st.id} value={st.id}>{lang === 'en' ? st.en : st.uk}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 font-semibold">{am.ordersHq.sellerLabel}</label>
                  <select value={editingOrder.user_id || ''} onChange={e => setEditingOrder({ ...editingOrder, user_id: Number(e.target.value) || null })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                    {usersList.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-500 font-semibold">{am.ordersHq.paymentStatusLabel}</label>
                  <select value={editingOrder.payment_status || 'paid_full'} onChange={e => setEditingOrder({ ...editingOrder, payment_status: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                    <option value="paid_full">Оплачено повністю</option>
                    <option value="partial">Часткова / Передоплата</option>
                    <option value="cod">Післяплата</option>
                    <option value="unpaid">Не оплачено</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-500 font-semibold">{am.ordersHq.trackingLabel}</label>
                  <input value={editingOrder.delivery_tracking || ''} onChange={e => setEditingOrder({ ...editingOrder, delivery_tracking: e.target.value })} placeholder="20450..." className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono" />
                </div>
              </div>

              <div>
                <label className="text-slate-500 font-semibold">{am.ordersHq.notesLabel}</label>
                <textarea rows={2} value={editingOrder.notes || ''} onChange={e => setEditingOrder({ ...editingOrder, notes: e.target.value })} className="w-full p-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
              </div>

              {Array.isArray(editingOrder.items) && editingOrder.items.length > 0 && (
                <div className="p-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] space-y-1">
                  {editingOrder.items.map((it: any) => (
                    <div key={it.id} className="flex justify-between text-[11px]">
                      <span className="text-slate-700">{it.product_name} × {it.qty}</span>
                      <span className="font-semibold">{formatMoney(Number(it.unit_price || 0) * Number(it.qty || 1), currency)}</span>
                    </div>
                  ))}
                  <div className="pt-1.5 mt-1.5 border-t border-[#E5E7EB] flex justify-between font-bold text-slate-900">
                    <span>{am.total}</span>
                    <span>{formatMoney(editingOrder.total, currency)}</span>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setEditingOrder(null)} className="h-9 px-3.5 rounded-lg border border-[#E5E7EB]">Скасувати</button>
                <button type="submit" disabled={busy} className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold">{am.ordersHq.saveChanges}</button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
