import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, Copy, ImageIcon, Plus, Search, Sparkles, Trash2, X, Award, Check } from 'lucide-react';
import { Customer, Order, OrderStatus, PaymentStatus, Product, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { formatDateTime, formatMoney } from '../lib/format';
import { PrintPreviewModal } from '../components/PrintPreviewModal';
import { ColumnConfig, ColumnPickerModal, DEFAULT_ORDER_COLUMNS } from '../components/ColumnPickerModal';
import { STATUS_GROUPS, StatusFilterModal } from '../components/StatusFilterModal';
import ukDict from '../i18n/uk.json';
import enDict from '../i18n/en.json';
import {
  AddOrderIcon,
  AddPaymentIcon,
  ColumnsIcon,
  DeliveryIcon,
  OrdersIcon,
  ReceiptPrintIcon,
  SourceIcon,
  StatusFilterIcon,
  renderPayIconById,
} from '../components/Icons';

interface Props {
  lang: 'uk' | 'en';
  user: User;
  currency: string;
  settings: Record<string, string>;
  activeTab: string;
  orders: Order[];
  products: Product[];
  customers: Customer[];
  newSaleOpen: boolean;
  onCloseNewSale: () => void;
  onOpenNewSale: () => void;
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  onRefresh: () => void;
}

interface OrderPaymentRow {
  id: number;
  method: string;
  type: 'full' | 'prepay' | 'partial' | 'cod';
  amount: number;
}

interface CartRow {
  id: string;
  product_id: number | null;
  product_name: string;
  sku: string;
  qty: number;
  unit_price: number;
}

const SOURCES = [
  { id: 'store', label: 'Магазин' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'telegram', label: 'Telegram' },
  { id: 'website', label: 'Сайт' },
  { id: 'phone', label: 'Телефон' },
];

const DELIVERY_OPTIONS = [
  { id: 'pickup', label: 'Самовивіз (Магазин)' },
  { id: 'novaposhta', label: 'Нова Пошта' },
  { id: 'ukrposhta', label: 'Укрпошта' },
  { id: 'meest', label: 'Meest Express' },
  { id: 'courier', label: 'Власний курʼєр' },
];

const PAYMENT_OPTIONS = [
  { id: 'cash', label: 'Готівка' },
  { id: 'card', label: 'Картка (термінал)' },
  { id: 'iban', label: 'Рахунок ФОП (IBAN)' },
  { id: 'credit', label: 'Кредит / Частинами' },
  { id: 'certificate', label: 'Сертифікат' },
];

export const SalesPage: React.FC<Props> = ({ lang, user, currency, settings, activeTab, orders, products, customers, newSaleOpen, onCloseNewSale, onOpenNewSale, onSaveSettings, onRefresh }) => {
  const isAdmin = user.role === 'admin';
  const ot = (lang === 'en' ? enDict : ukDict).orders;
  const [search, setSearch] = useState('');
  const [activeGroup, setActiveGroup] = useState<string>('all');
  const [subFilters, setSubFilters] = useState<string[]>([]);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [colsModalOpen, setColsModalOpen] = useState(false);
  const [previewOrder, setPreviewOrder] = useState<Order | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [copiedTtn, setCopiedTtn] = useState<string>('');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [diffRecipient, setDiffRecipient] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [editStatus, setEditStatus] = useState<OrderStatus>('new');

  // Per-user column config saved in SQLite settings
  const colKey = `orders_columns_user_${user.id}`;
  const columns: ColumnConfig[] = useMemo(() => {
    try {
      const parsed = JSON.parse(settings[colKey] || '');
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch {}
    return DEFAULT_ORDER_COLUMNS;
  }, [settings, colKey]);

  const visibleCols = columns.filter(c => c.visible);

  // Order creation modal state (KeyCRM 1-to-1)
  const [source, setSource] = useState('store');
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerId, setCustomerId] = useState<string>('');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [deliveryService, setDeliveryService] = useState('pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryTracking, setDeliveryTracking] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState('');
  const [cart, setCart] = useState<CartRow[]>([]);
  const [prodPickerOpen, setProdPickerOpen] = useState(false);
  const [prodQuery, setProdQuery] = useState('');
  const [manualItemName, setManualItemName] = useState('');
  const [manualItemPrice, setManualItemPrice] = useState('');
  const [payments, setPayments] = useState<OrderPaymentRow[]>([]);
  const [discount, setDiscount] = useState(0);
  const [pointsToUse, setPointsToUse] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [deliveryCost, setDeliveryCost] = useState(0);
  const [giftWrapCost, setGiftWrapCost] = useState(0);

  const mapOrderToGroup = (o: Order): string => {
    if (o.status === 'cancelled') return 'cancelled';
    if (o.status === 'completed') return 'completed';
    if (o.status === 'paid' && o.delivery_enabled) return 'delivery';
    if (o.status === 'paid') return 'production';
    if (o.status === 'draft') return 'approval';
    return 'new';
  };

  const groupCounts = useMemo(() => {
    const c: Record<string, number> = { new: 0, approval: 0, production: 0, delivery: 0, completed: 0, cancelled: 0 };
    for (const o of orders) c[mapOrderToGroup(o)] = (c[mapOrderToGroup(o)] || 0) + 1;
    return c;
  }, [orders]);

  const filtered = orders.filter(o => {
    if (activeTab === 'payments' && o.payment_status === 'unpaid') return false;
    if (activeGroup !== 'all' && mapOrderToGroup(o) !== activeGroup) return false;
    if (subFilters.length > 0 && !subFilters.includes(mapOrderToGroup(o))) return false;
    const q = search.trim().toLowerCase();
    return !q || o.order_number.toLowerCase().includes(q) || (o.customer_name || '').toLowerCase().includes(q) || (o.delivery_tracking || '').toLowerCase().includes(q);
  });

  const selectedCustomer = customers.find(c => String(c.id) === customerId) || null;
  const subtotal = cart.reduce((s, r) => s + r.qty * r.unit_price, 0);
  const loyaltyDiscount = Math.min(Number(selectedCustomer?.loyalty_points || 0), Number(pointsToUse || 0)) * Number(settings.loyalty_point_value || 1);
  const grandTotal = Math.max(0, subtotal - Number(discount || 0) - loyaltyDiscount + Number(taxAmount || 0) + Number(deliveryCost || 0) + Number(giftWrapCost || 0));
  const totalPaid = payments.reduce((s, p) => s + Number(p.amount || 0), 0);

  const addPaymentRow = () => {
    setPayments(prev => [...prev, { id: Date.now(), method: 'cash', type: 'full', amount: Math.max(0, grandTotal - totalPaid) }]);
  };

  const addCatalogProduct = (p: Product) => {
    setCart(prev => [...prev, { id: `c_${Date.now()}_${p.id}`, product_id: p.id, product_name: p.name, sku: p.sku, qty: 1, unit_price: p.sale_price }]);
    setProdPickerOpen(false);
    setProdQuery('');
  };

  const addManualItem = () => {
    if (!manualItemName.trim()) return;
    setCart(prev => [...prev, { id: `m_${Date.now()}`, product_id: null, product_name: manualItemName.trim(), sku: 'РАЗОВИЙ', qty: 1, unit_price: Number(manualItemPrice || 0) }]);
    setManualItemName('');
    setManualItemPrice('');
    setProdPickerOpen(false);
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    const primaryPay = payments[0];
    const payStatus: PaymentStatus =
      payments.length === 0 ? 'unpaid' :
      primaryPay.type === 'cod' ? 'cod' :
      totalPaid >= grandTotal && grandTotal > 0 ? 'paid_full' : 'partial';
    const orderStatus: OrderStatus = payStatus === 'paid_full' ? 'paid' : 'new';

    await dbCall('orders:create', {
      customer_id: customerId ? Number(customerId) : null,
      status: orderStatus,
      payment_method: primaryPay?.method || 'cash',
      payment_status: payStatus,
      paid_amount: totalPaid,
      discount: Number(discount || 0),
      loyalty_discount: loyaltyDiscount,
      loyalty_points_used: Number(pointsToUse || 0),
      delivery_enabled: deliveryService !== 'pickup' ? 1 : 0,
      delivery_service: deliveryService === 'pickup' ? '' : deliveryService,
      delivery_type: deliveryService === 'courier' ? 'courier' : 'branch',
      delivery_tracking: deliveryTracking,
      delivery_address: deliveryAddress,
      notes: [notes, tags ? `Теги: ${tags}` : '', deliveryDate ? `Дата: ${deliveryDate}` : '', `Джерело: ${source}`].filter(Boolean).join(' · '),
      items: cart.map(c => ({ product_id: c.product_id, product_name: c.product_name, qty: c.qty, unit_price: c.unit_price })),
      __user: user,
    });
    setCart([]); setPayments([]); setDiscount(0); setPointsToUse(0); setTaxAmount(0); setDeliveryCost(0); setGiftWrapCost(0);
    setNotes(''); setTags(''); setDeliveryAddress(''); setDeliveryTracking(''); setCustomerId('');
    onCloseNewSale();
    onRefresh();
  };

  const openOrderEditor = (o: Order) => {
    setEditingOrder(o);
    setSource('store');
    setCustomerId(o.customer_id ? String(o.customer_id) : '');
    setDeliveryService(o.delivery_enabled ? (o.delivery_service || 'novaposhta') : 'pickup');
    setDeliveryAddress(o.delivery_address || '');
    setDeliveryTracking(o.delivery_tracking || '');
    setNotes(o.notes || '');
    setDiscount(Number(o.discount || 0));
    setEditStatus(o.status);
    setDiffRecipient(false);
    setRecipientName('');
    setRecipientPhone('');
    setCart((o.items || []).map((it, idx) => ({ id: `e_${idx}_${it.product_id ?? 'm'}`, product_id: it.product_id, product_name: it.product_name, sku: it.sku || '', qty: it.qty, unit_price: it.unit_price })));
    setPayments(o.payment_status === 'unpaid' ? [] : [{ id: 1, method: o.payment_method || 'cash', type: o.payment_status === 'partial' ? 'partial' : o.payment_status === 'cod' ? 'cod' : 'full', amount: Number(o.paid_amount || o.total) }]);
    onOpenNewSale();
  };

  const renderCell = (o: Order, colId: string) => {
    const grp = STATUS_GROUPS.find(g => g.id === mapOrderToGroup(o)) || STATUS_GROUPS[0];
    switch (colId) {
      case 'order_number': return <button type="button" onClick={() => openOrderEditor(o)} className="font-semibold text-indigo-600 hover:underline">{o.order_number}</button>;
      case 'source': return <span className="inline-flex items-center gap-1.5 text-xs"><SourceIcon id="store" className="w-4 h-4" /> Магазин</span>;
      case 'created_at': return <span className="text-xs text-slate-500">{formatDateTime(o.created_at)}</span>;
      case 'delivery_date': return <span className="text-xs text-slate-500">—</span>;
      case 'status': return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${grp.pillCls}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${grp.dotCls}`} />{grp.label}
        </span>
      );
      case 'manager': return <span className="text-xs text-slate-700">{o.user_name || '—'}</span>;
      case 'customer': return <span className="text-xs font-medium text-slate-900">{o.customer_name || 'Роздріб'}</span>;
      case 'delivery_service': return o.delivery_enabled ? <span className="inline-flex items-center gap-1.5 text-xs"><DeliveryIcon id={o.delivery_service || 'novaposhta'} className="w-4 h-4" /> {DELIVERY_OPTIONS.find(d => d.id === o.delivery_service)?.label || o.delivery_service}</span> : <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><DeliveryIcon id="pickup" className="w-4 h-4" /> Самовивіз</span>;
      case 'tracking': return <span className="font-mono text-xs text-slate-600">{o.delivery_tracking || '—'}</span>;
      case 'delivery_status': return <span className="text-xs text-slate-500">{o.delivery_enabled ? 'Очікується' : '—'}</span>;
      case 'items': return <span className="text-xs text-slate-600">{(o.items || []).length} поз.</span>;
      case 'total': return (
        <div className="text-right">
          <div className="font-bold text-slate-900 text-xs">{formatMoney(o.total, currency)}</div>
          {isAdmin && (
            <div className="text-[10px] font-semibold text-emerald-600">
              Прибуток: {formatMoney((o.total || 0) - Number(o.total_cost || 0), currency)}
            </div>
          )}
          <div className="text-[10px] text-slate-400 inline-flex items-center gap-1">{renderPayIconById(o.payment_method, 'w-3 h-3')} {o.payment_status === 'partial' ? 'Частково' : o.payment_status === 'cod' ? 'Післяплата' : o.payment_status === 'unpaid' ? 'Не опл.' : 'Оплачено'}</div>
        </div>
      );
      default: return '—';
    }
  };

  // === SIMPLIFIED FAST PAYMENT LOG VIEW ===
  if (activeTab === 'payments') {
    const paidOrders = orders.filter(o => (o.paid_amount || 0) > 0 || o.payment_status === 'paid_full' || o.status === 'cancelled');
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><OrdersIcon className="w-5 h-5" /></div>
          <div>
            <h2 className="text-base font-bold text-slate-900">{ot.paymentLogTitle}</h2>
            <p className="text-xs text-slate-500">{ot.paymentLogSub}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] divide-y divide-[#E5E7EB]">
          {paidOrders.map(o => {
            const isRefund = o.status === 'cancelled';
            const sum = o.payment_status === 'paid_full' ? o.total : Number(o.paid_amount || 0);
            return (
              <div key={o.id} className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 text-xs">
                <span className="text-slate-500 w-36 shrink-0">{formatDateTime(o.created_at)}</span>
                <span className={`px-2.5 py-1 rounded-full font-bold w-28 text-center shrink-0 ${isRefund ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                  {isRefund ? '−' : '+'}{formatMoney(sum, currency)}
                </span>
                <span className="flex items-center gap-2 text-slate-700 flex-1">
                  {renderPayIconById(o.payment_method, 'w-4 h-4')}
                  <span>{PAYMENT_OPTIONS.find(m => m.id === o.payment_method)?.label || o.payment_method}</span>
                </span>
                <button onClick={() => openOrderEditor(o)} className="font-semibold text-indigo-600 hover:underline font-mono shrink-0">
                  {o.order_number} →
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top KeyCRM Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-500 text-white flex items-center justify-center shadow-sm">
            <OrdersIcon className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">{activeTab === 'payments' ? ot.paymentLogTitle : ot.title}</h2>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={ot.quickSearch} className="h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-white text-xs w-64" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setColsModalOpen(true)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5">
            <ColumnsIcon className="w-3.5 h-3.5" /> {ot.columns}
          </button>
          {user.role !== 'guest' && (
            <button onClick={onOpenNewSale} className="h-9 px-4 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm">
              <AddOrderIcon className="w-4 h-4" /> {ot.addOrder}
            </button>
          )}
        </div>
      </div>

      {/* Linear / Notion Style Minimal Segmented Tabs + Filter Drawer trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-0.5 bg-slate-100 p-1 rounded-xl border border-[#E5E7EB]">
          {[
            { id: 'all', label: ot.tabs.all, count: orders.length, dot: 'bg-slate-400' },
            { id: 'new', label: ot.tabs.new, count: groupCounts.new || 0, dot: 'bg-sky-500' },
            { id: 'approval', label: ot.tabs.inProgress, count: (groupCounts.approval || 0) + (groupCounts.production || 0), dot: 'bg-amber-500' },
            { id: 'delivery', label: ot.tabs.delivery, count: groupCounts.delivery || 0, dot: 'bg-indigo-500' },
            { id: 'completed', label: ot.tabs.completed, count: groupCounts.completed || 0, dot: 'bg-emerald-500' },
            { id: 'cancelled', label: ot.tabs.cancelled, count: groupCounts.cancelled || 0, dot: 'bg-rose-500' },
          ].map(chip => {
            const active = activeGroup === chip.id;
            return (
              <button
                key={chip.id}
                onClick={() => setActiveGroup(chip.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all ${active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${chip.dot}`} />
                <span>{chip.label}</span>
                <span className={`text-[10px] font-semibold px-1.5 rounded-full ${active ? 'bg-slate-100 text-slate-700' : 'text-slate-400'}`}>{chip.count}</span>
              </button>
            );
          })}
        </div>
        <button
          onClick={() => setFilterModalOpen(true)}
          className="h-8 px-3 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center gap-1.5"
        >
          <StatusFilterIcon className="w-3.5 h-3.5" /> {ot.detailedFilters}
        </button>
      </div>

      {/* Dynamic Orders Table with Expandable Row */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-[11px] font-semibold text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-2 py-2.5 w-9"></th>
                {visibleCols.map(c => <th key={c.id} className="px-3.5 py-2.5 whitespace-nowrap">{(ot.cols as Record<string, string>)[c.id] || c.label}</th>)}
                <th className="px-3.5 py-2.5 text-right">{ot.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map(o => {
                const isOpen = expandedId === o.id;
                const paidAmt = o.payment_status === 'paid_full' ? o.total : Number(o.paid_amount || 0);
                const leftAmt = Math.max(0, Number(o.total || 0) - paidAmt);
                const payStatusText =
                  o.payment_status === 'paid_full' ? 'Оплачено повністю' :
                  o.payment_status === 'partial' ? 'Поділена (часткова) оплата' :
                  o.payment_status === 'cod' ? 'Післяплата' : 'Не оплачено';
                const payStatusCls =
                  o.payment_status === 'paid_full' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                  o.payment_status === 'partial' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                  o.payment_status === 'cod' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                  'bg-rose-50 text-rose-700 border-rose-200';
                const cust = customers.find(c => c.id === o.customer_id);

                return (
                  <React.Fragment key={o.id}>
                    <tr className={`hover:bg-slate-50/70 ${isOpen ? 'bg-indigo-50/30' : ''}`}>
                      <td className="px-2 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : o.id)}
                          className="w-6 h-6 rounded-md border border-[#E5E7EB] bg-white hover:bg-slate-100 flex items-center justify-center text-slate-500"
                          title={isOpen ? 'Згорнути' : 'Розгорнути'}
                        >
                          {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-indigo-600" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        </button>
                      </td>
                      {visibleCols.map(c => <td key={c.id} className="px-3.5 py-3 whitespace-nowrap">{renderCell(o, c.id)}</td>)}
                      <td className="px-3.5 py-3 text-right">
                        <button onClick={() => setPreviewOrder(o)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500" title="Друк чека">
                          <ReceiptPrintIcon className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-[#F9FAFB]">
                        <td colSpan={visibleCols.length + 2} className="p-4">
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                            {/* Block 1: Позиції замовлення з фото */}
                            <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-2.5">
                              <div className="font-semibold text-slate-900 border-b border-[#E5E7EB] pb-1.5">
                                Позиції замовлення ({(o.items || []).length})
                              </div>
                              <div className="space-y-2">
                                {(o.items || []).map((it, i) => {
                                  const prod = products.find(p => p.id === it.product_id);
                                  const isOneOff = !it.product_id;
                                  return (
                                    <div key={i} className="flex items-center gap-2.5 p-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                                      <div className="w-10 h-10 rounded-lg border border-[#E5E7EB] bg-white flex items-center justify-center overflow-hidden shrink-0">
                                        {prod?.image_data ? (
                                          <img src={prod.image_data} alt={it.product_name} className="w-full h-full object-cover" />
                                        ) : isOneOff ? (
                                          <Sparkles className="w-4 h-4 text-amber-500" />
                                        ) : (
                                          <ImageIcon className="w-4 h-4 text-slate-300" />
                                        )}
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="font-medium text-slate-900 truncate">{it.product_name}</div>
                                        <div className="text-[10px] text-slate-400 font-mono">
                                          {isOneOff ? 'Разовий товар' : (it.sku || prod?.sku || '—')} · {it.qty} × {formatMoney(it.unit_price, currency)}
                                        </div>
                                      </div>
                                      <div className="font-bold text-slate-900 shrink-0">{formatMoney(it.qty * it.unit_price, currency)}</div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Block 2: Деталі оплати */}
                            <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-2.5">
                              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-1.5">
                                <span className="font-semibold text-slate-900">Деталі оплати</span>
                                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${payStatusCls}`}>{payStatusText}</span>
                              </div>
                              <div className="space-y-1 text-slate-600">
                                <div className="flex justify-between"><span>Сума товарів:</span><b>{formatMoney(o.subtotal || o.total, currency)}</b></div>
                                {o.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Знижка:</span><span>−{formatMoney(o.discount, currency)}</span></div>}
                                {(o.loyalty_discount || 0) > 0 && <div className="flex justify-between text-purple-700"><span>Лояльність Pro:</span><span>−{formatMoney(o.loyalty_discount, currency)}</span></div>}
                                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-dashed border-[#E5E7EB]">
                                  <span>Разом:</span><span>{formatMoney(o.total, currency)}</span>
                                </div>
                                {isAdmin && (
                                  <div className="flex justify-between text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 mt-1.5">
                                    <span>Чистий прибуток (Адмін):</span>
                                    <span>{formatMoney((o.total || 0) - Number(o.total_cost || 0), currency)}</span>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const lines = [
                                      `${settings.store_name || 'Магазин Pro'} — Замовлення ${o.order_number}`,
                                      '',
                                      'Товари:',
                                      ...(o.items || []).map(it => `• ${it.product_name} × ${it.qty} = ${formatMoney(it.qty * it.unit_price, currency)}`),
                                      '',
                                      `Сума: ${formatMoney(o.total, currency)}`,
                                      o.payment_status === 'partial' ? `Внесено: ${formatMoney(paidAmt, currency)} | До доплати: ${formatMoney(leftAmt, currency)}` : `Статус оплати: ${payStatusText}`,
                                      settings.store_iban ? `IBAN (ФОП): ${settings.store_iban}` : '',
                                      o.delivery_enabled ? `Доставка: ${o.delivery_service || ''} ${o.delivery_address || ''}` : 'Самовивіз з магазину',
                                      o.delivery_tracking ? `ТТН: ${o.delivery_tracking}` : '',
                                      '',
                                      settings.receipt_footer || 'Дякуємо за покупку!',
                                    ].filter(Boolean).join('\n');
                                    navigator.clipboard?.writeText(lines);
                                    setCopiedTtn(`MSG_${o.id}`);
                                    setTimeout(() => setCopiedTtn(''), 2000);
                                  }}
                                  className="w-full mt-2 h-8 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold flex items-center justify-center gap-1.5"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                  {copiedTtn === `MSG_${o.id}` ? 'Скопійовано для Instagram!' : 'Скопіювати текст для клієнта'}
                                </button>
                              </div>
                              {o.payment_status === 'partial' && (
                                <div className="space-y-1.5 pt-2 border-t border-[#E5E7EB]">
                                  <div className="text-[10px] font-semibold uppercase text-slate-400">Платежі</div>
                                  <div className="p-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-between">
                                    <span className="flex items-center gap-1.5">
                                      {renderPayIconById(o.payment_method, 'w-3.5 h-3.5')}
                                      <span>{formatDateTime(o.created_at).slice(0, 10)} · {o.payment_method}</span>
                                    </span>
                                    <b className="text-emerald-700">{formatMoney(paidAmt, currency)}</b>
                                  </div>
                                  <div className="flex justify-between text-[11px] pt-1">
                                    <span>Внесено: <b className="text-emerald-700">{formatMoney(paidAmt, currency)}</b></span>
                                    <span>До доплати: <b className="text-rose-600">{formatMoney(leftAmt, currency)}</b></span>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Block 3: Доставка та логістика */}
                            <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-2.5">
                              <div className="font-semibold text-slate-900 border-b border-[#E5E7EB] pb-1.5">Доставка та логістика</div>
                              <div className="flex items-center gap-2.5">
                                <DeliveryIcon id={o.delivery_enabled ? (o.delivery_service || 'novaposhta') : 'pickup'} className="w-7 h-7" />
                                <div>
                                  <div className="font-semibold text-slate-900">
                                    {o.delivery_enabled ? (DELIVERY_OPTIONS.find(d => d.id === o.delivery_service)?.label || o.delivery_service) : 'Самовивіз (Магазин)'}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {o.delivery_enabled ? (o.delivery_type === 'courier' ? 'Курʼєр до дверей' : 'Відділення / Поштомат') : 'Видача у торговій залі'}
                                  </div>
                                </div>
                              </div>
                              <div className="space-y-1 text-slate-600 pt-1">
                                <div><span className="text-slate-400">Одержувач:</span> <b>{o.customer_name || 'Роздрібний покупець'}</b> {cust?.phone ? `· ${cust.phone}` : ''}</div>
                                {o.delivery_address && <div><span className="text-slate-400">Куди їде:</span> {o.delivery_address}</div>}
                                {o.delivery_tracking && (
                                  <div className="flex items-center justify-between p-2 mt-1 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                                    <span className="font-mono text-slate-800">ТТН: <b>{o.delivery_tracking}</b></span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard?.writeText(o.delivery_tracking || '');
                                        setCopiedTtn(o.delivery_tracking || '');
                                        setTimeout(() => setCopiedTtn(''), 1500);
                                      }}
                                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 hover:underline"
                                    >
                                      <Copy className="w-3 h-3" /> {copiedTtn === o.delivery_tracking ? 'Скопійовано!' : 'Копіювати'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {filtered.length === 0 && <tr><td colSpan={visibleCols.length + 2} className="px-4 py-10 text-center text-xs text-slate-400">{ot.emptyState}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* === MODAL: СТВОРЕННЯ ЗАМОВЛЕННЯ (KeyCRM 1-to-1) === */}
      {newSaleOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <form onSubmit={handleCreateOrder} className="bg-[#F3F4F6] rounded-2xl border border-[#E5E7EB] w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="bg-white px-6 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingOrder ? `Редагування замовлення ${editingOrder.order_number}` : 'Створення замовлення'}
              </h3>
              <button type="button" onClick={() => { setEditingOrder(null); onCloseNewSale(); }} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Top 3-Column Grid */}
              <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                {/* Col 1: Основна інформація */}
                <div className="space-y-3">
                  <div className="font-semibold text-slate-900 border-b border-[#E5E7EB] pb-1.5">Основна інформація</div>
                  <div>
                    <label className="text-slate-500">Джерело <span className="text-red-500">*</span></label>
                    <div className="grid grid-cols-3 gap-1.5 mt-1">
                      {SOURCES.map(s => (
                        <button key={s.id} type="button" onClick={() => setSource(s.id)} className={`p-1.5 rounded-lg border flex items-center gap-1 text-[11px] ${source === s.id ? 'border-blue-500 bg-blue-50 font-semibold' : 'border-[#E5E7EB] bg-[#F0F9FF]/40 hover:bg-slate-50'}`}>
                          <SourceIcon id={s.id} className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{s.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="text-slate-500">Менеджер</label>
                    <div className="h-9 px-3 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100 flex items-center gap-2 font-medium text-slate-800">
                      <span className="w-5 h-5 rounded-full text-white text-[10px] font-bold flex items-center justify-center" style={{ backgroundColor: user.avatar_color }}>{user.name.charAt(0)}</span>
                      {user.name}
                    </div>
                  </div>
                </div>

                {/* Col 2: Про покупця */}
                <div className="space-y-3">
                  <div className="font-semibold text-slate-900 border-b border-[#E5E7EB] pb-1.5">Про покупця</div>
                  <div>
                    <label className="text-slate-500">Покупець</label>
                    <select value={customerId} onChange={e => setCustomerId(e.target.value)} className="w-full h-9 px-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F0F9FF]/50">
                      <option value="">Пошук / Роздрібний покупець</option>
                      {customers.filter(c => !customerQuery || c.name.toLowerCase().includes(customerQuery.toLowerCase())).map(c => (
                        <option key={c.id} value={c.id}>{c.name} · {c.phone}</option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input type="checkbox" checked={diffRecipient} onChange={e => setDiffRecipient(e.target.checked)} className="rounded" />
                    <span>Одержувач — інша особа</span>
                  </label>
                  {diffRecipient && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <input value={recipientName} onChange={e => setRecipientName(e.target.value)} placeholder="ПІБ одержувача" className="h-8 px-2 rounded-lg border border-[#E5E7EB] text-[11px]" />
                      <input value={recipientPhone} onChange={e => setRecipientPhone(e.target.value)} placeholder="Тел. одержувача" className="h-8 px-2 rounded-lg border border-[#E5E7EB] text-[11px]" />
                    </div>
                  )}
                  {selectedCustomer && (
                    <div className="p-2.5 rounded-lg bg-purple-50 border border-purple-200 space-y-1">
                      <div className="flex items-center gap-1.5 font-semibold text-purple-900">
                        <Award className="w-3.5 h-3.5 text-purple-600" /> Лояльність Pro
                      </div>
                      <div className="flex justify-between text-purple-800">
                        <span>Баланс: <b>{selectedCustomer.loyalty_points || 0} бал.</b></span>
                        <span>Знижка: <b>{selectedCustomer.loyalty_discount_pct || 0}%</b></span>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-purple-700">Списати балів:</span>
                        <input type="number" min={0} max={selectedCustomer.loyalty_points || 0} value={pointsToUse} onChange={e => setPointsToUse(Number(e.target.value))} className="w-16 h-6 px-1.5 rounded border border-purple-200 bg-white text-center font-bold" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Col 3: Доставка (ОДРАЗУ з іконками) */}
                <div className="space-y-2.5">
                  <div className="font-semibold text-slate-900 border-b border-[#E5E7EB] pb-1.5">Доставка</div>
                  <div>
                    <label className="text-slate-500">Служба доставки</label>
                    <div className="grid grid-cols-1 gap-1 mt-1">
                      {DELIVERY_OPTIONS.map(d => (
                        <button key={d.id} type="button" onClick={() => setDeliveryService(d.id)} className={`h-8 px-2.5 rounded-lg border flex items-center gap-2 text-[11px] font-medium ${deliveryService === d.id ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-[#E5E7EB] bg-white hover:bg-slate-50 text-slate-700'}`}>
                          <DeliveryIcon id={d.id} className="w-4 h-4 shrink-0" />
                          <span className="truncate">{d.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} className="h-8 px-2 rounded-lg border border-[#E5E7EB] bg-[#F0F9FF]/50 text-[11px]" />
                    {deliveryService !== 'pickup' && (
                      <input value={deliveryTracking} onChange={e => setDeliveryTracking(e.target.value)} placeholder="ТТН" className="h-8 px-2 rounded-lg border border-[#E5E7EB] text-[11px]" />
                    )}
                  </div>
                  {deliveryService !== 'pickup' && (
                    <input value={deliveryAddress} onChange={e => setDeliveryAddress(e.target.value)} placeholder="Місто / № відділення / адреса" className="w-full h-8 px-2 rounded-lg border border-[#E5E7EB] text-[11px]" />
                  )}
                </div>
              </div>

              {/* Collapsible Comments, Tags */}
              <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
                <button type="button" onClick={() => setShowComments(v => !v)} className="w-full px-5 py-3 flex items-center gap-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  {showComments ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />} Коментарі, теги та інше
                </button>
                {showComments && (
                  <div className="px-5 pb-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Коментар менеджера або покупця..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
                    <input value={tags} onChange={e => setTags(e.target.value)} placeholder="Теги (через кому): терміново, подарунок..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
                  </div>
                )}
              </div>

              {/* Products Section */}
              <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Товари ({cart.length})</span>
                  <button type="button" onClick={() => setProdPickerOpen(v => !v)} className="h-8 px-3.5 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Додати
                  </button>
                </div>

                {prodPickerOpen && (
                  <div className="p-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] space-y-3 text-xs">
                    <input value={prodQuery} onChange={e => setProdQuery(e.target.value)} placeholder="Пошук по каталогу або штрихкоду..." className="w-full h-8 px-3 rounded-lg border border-[#E5E7EB] bg-white" />
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {products.filter(p => p.status !== 'discontinued' && (!prodQuery || p.name.toLowerCase().includes(prodQuery.toLowerCase()) || (p.barcode || '').includes(prodQuery))).slice(0, 6).map(p => (
                        <button key={p.id} type="button" onClick={() => addCatalogProduct(p)} className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#E5E7EB] hover:border-blue-400 flex justify-between text-left">
                          <span>{p.name} <span className="text-slate-400">({p.stock_qty} {p.unit})</span></span>
                          <b className="text-blue-600">{formatMoney(p.sale_price, currency)}</b>
                        </button>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-[#E5E7EB] flex gap-2">
                      <input value={manualItemName} onChange={e => setManualItemName(e.target.value)} placeholder="Або разовий товар вручну..." className="flex-1 h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-white" />
                      <input type="number" value={manualItemPrice} onChange={e => setManualItemPrice(e.target.value)} placeholder="Ціна" className="w-24 h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-white" />
                      <button type="button" onClick={addManualItem} className="h-8 px-3 rounded-lg bg-slate-900 text-white font-medium">+ Разовий</button>
                    </div>
                  </div>
                )}

                {cart.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400 bg-[#F9FAFB] rounded-lg border border-dashed border-[#E5E7EB]">
                    Додайте зі списку або створіть новий «разовий» товар вручну.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg">
                    {cart.map(r => (
                      <div key={r.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">{r.product_name}</div>
                          <div className="text-[10px] text-slate-400">{r.sku}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input type="number" min={1} value={r.qty} onChange={e => setCart(prev => prev.map(x => x.id === r.id ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x))} className="w-14 h-7 text-center border border-[#E5E7EB] rounded" />
                          <span className="font-semibold w-20 text-right">{formatMoney(r.qty * r.unit_price, currency)}</span>
                          <button type="button" onClick={() => setCart(prev => prev.filter(x => x.id !== r.id))} className="text-slate-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom 2-Column Grid: Payments + Live Receipt */}
              <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                {/* Left: Оплати покупця */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Оплати покупця</span>
                    <button type="button" onClick={addPaymentRow} className="h-8 px-3 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-semibold flex items-center gap-1">
                      <AddPaymentIcon className="w-3.5 h-3.5" /> Додати
                    </button>
                  </div>
                  {payments.length === 0 ? (
                    <div className="p-5 rounded-lg bg-[#F9FAFB] border border-dashed border-[#E5E7EB] text-center text-slate-400">
                      Сюди можна додати передплату або повну оплату за замовлення
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {payments.map(p => (
                        <div key={p.id} className="p-2 rounded-lg border border-[#E5E7EB] flex items-center gap-2 bg-[#F9FAFB]">
                          {renderPayIconById(p.method, 'w-4 h-4 shrink-0')}
                          <select value={p.method} onChange={e => setPayments(prev => prev.map(x => x.id === p.id ? { ...x, method: e.target.value } : x))} className="h-7 px-1.5 rounded border border-[#E5E7EB] bg-white flex-1">
                            {PAYMENT_OPTIONS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                          </select>
                          <select value={p.type} onChange={e => setPayments(prev => prev.map(x => x.id === p.id ? { ...x, type: e.target.value as any } : x))} className="h-7 px-1.5 rounded border border-[#E5E7EB] bg-white">
                            <option value="full">Повна</option>
                            <option value="prepay">Передплата</option>
                            <option value="partial">Часткова</option>
                            <option value="cod">Післяплата</option>
                          </select>
                          <input type="number" value={p.amount} onChange={e => setPayments(prev => prev.map(x => x.id === p.id ? { ...x, amount: Number(e.target.value) } : x))} className="w-20 h-7 px-2 rounded border border-[#E5E7EB] bg-white text-right font-semibold" />
                          <button type="button" onClick={() => setPayments(prev => prev.filter(x => x.id !== p.id))} className="text-slate-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right: Підсумковий чек-розрахунок */}
                <div className="bg-[#F9FAFB] rounded-xl border border-[#E5E7EB] p-4 space-y-2">
                  <div className="flex justify-between"><span>Сума за товари</span><b>{formatMoney(subtotal, currency)}</b></div>
                  <div className="flex justify-between items-center text-sky-600">
                    <span>Знижка за замовлення</span>
                    <input type="number" min={0} value={discount} onChange={e => setDiscount(Number(e.target.value))} className="w-20 h-6 px-1.5 text-right rounded border border-[#E5E7EB] bg-white text-sky-700" />
                  </div>
                  {loyaltyDiscount > 0 && <div className="flex justify-between text-purple-700"><span>Бонуси Лояльність Pro</span><span>−{formatMoney(loyaltyDiscount, currency)}</span></div>}
                  <div className="flex justify-between items-center text-sky-600">
                    <span>Податок з продажів</span>
                    <input type="number" min={0} value={taxAmount} onChange={e => setTaxAmount(Number(e.target.value))} className="w-20 h-6 px-1.5 text-right rounded border border-[#E5E7EB] bg-white text-sky-700" />
                  </div>
                  <div className="flex justify-between items-center text-sky-600">
                    <span>Вартість доставки</span>
                    <input type="number" min={0} value={deliveryCost} onChange={e => setDeliveryCost(Number(e.target.value))} className="w-20 h-6 px-1.5 text-right rounded border border-[#E5E7EB] bg-white text-sky-700" />
                  </div>
                  <div className="flex justify-between items-center text-sky-600">
                    <span>Подарункова упаковка</span>
                    <input type="number" min={0} value={giftWrapCost} onChange={e => setGiftWrapCost(Number(e.target.value))} className="w-20 h-6 px-1.5 text-right rounded border border-[#E5E7EB] bg-white text-sky-700" />
                  </div>
                  <div className="pt-2 border-t border-dashed border-[#CBD5E1] flex justify-between text-base font-bold text-slate-900">
                    <span>Загальна вартість</span>
                    <span>{formatMoney(grandTotal, currency)}</span>
                  </div>
                  {payments.length > 0 && (
                    <div className="text-[11px] flex justify-between text-slate-500">
                      <span>Внесено: {formatMoney(totalPaid, currency)}</span>
                      <span>Залишок: <b>{formatMoney(Math.max(0, grandTotal - totalPaid), currency)}</b></span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white px-6 py-3.5 border-t border-[#E5E7EB] flex justify-end gap-2">
              <button type="button" onClick={onCloseNewSale} className="h-9 px-4 rounded-lg border border-[#E5E7EB] text-xs font-medium text-slate-700 hover:bg-slate-50">Скасувати</button>
              <button type="submit" disabled={cart.length === 0} className="h-9 px-5 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50">
                <Check className="w-4 h-4" /> {editingOrder ? 'Зберегти зміни' : 'Створити замовлення'}
              </button>
            </div>
          </form>
        </div>
      )}

      <StatusFilterModal open={filterModalOpen} selectedSubs={subFilters} counts={groupCounts} onApply={setSubFilters} onClose={() => setFilterModalOpen(false)} />
      <ColumnPickerModal
        open={colsModalOpen}
        columns={columns}
        onSave={cols => onSaveSettings({ [colKey]: JSON.stringify(cols) })}
        onClose={() => setColsModalOpen(false)}
      />
      <PrintPreviewModal open={Boolean(previewOrder)} order={previewOrder} settings={settings} onClose={() => setPreviewOrder(null)} />
    </div>
  );
};
