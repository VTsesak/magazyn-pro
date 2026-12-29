import React, { useMemo, useState } from 'react';
import { Check, Copy, ImageIcon, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { Customer, Order, OrderItem, OrderPaymentEntry, Product } from '../lib/types';
import { formatDateTime, formatMoney } from '../lib/format';
import { DeliveryIcon, renderPayIconById } from './Icons';

interface Props {
  lang: 'uk' | 'en';
  order: Order;
  isAdmin: boolean;
  canEdit: (fieldId: string) => boolean;
  currency: string;
  settings: Record<string, string>;
  products: Product[];
  customers: Customer[];
  deliveryOptions: Array<{ id: string; label: string }>;
  paymentOptions: Array<{ id: string; label: string }>;
  onUpdateOrder: (orderId: number, patch: Record<string, any>, items?: OrderItem[]) => Promise<void>;
}

export const OrderExpandedCard: React.FC<Props> = ({
  lang,
  order: o,
  isAdmin,
  canEdit,
  currency,
  settings,
  products,
  customers,
  deliveryOptions,
  paymentOptions,
  onUpdateOrder,
}) => {
  const isEn = lang === 'en';
  const [copiedKey, setCopiedKey] = useState('');

  // Block A: Items inline editing & add picker
  const [addOpen, setAddOpen] = useState(false);
  const [prodQ, setProdQ] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [itemDraft, setItemDraft] = useState<{ product_name: string; qty: number; unit_price: number; discount: number }>({
    product_name: '',
    qty: 1,
    unit_price: 0,
    discount: 0,
  });

  // Block B: Payments inline editing
  const [payEditOpen, setPayEditOpen] = useState(false);
  const parsedPayments: OrderPaymentEntry[] = useMemo(() => {
    try {
      const arr = JSON.parse(o.payments_json || '[]');
      if (Array.isArray(arr) && arr.length > 0) return arr;
    } catch {}
    if (o.payment_status === 'paid_full' || o.payment_status === 'partial') {
      const amt = o.payment_status === 'paid_full' ? Number(o.total || 0) : Number(o.paid_amount || 0);
      if (amt > 0) {
        return [{ id: 1, method: o.payment_method || 'cash', type: o.payment_status === 'partial' ? 'partial' : 'full', amount: amt, date: o.created_at }];
      }
    }
    return [];
  }, [o]);

  const [payRows, setPayRows] = useState<OrderPaymentEntry[]>(parsedPayments);
  const [discDraft, setDiscDraft] = useState(Number(o.discount || 0));
  const [delCostDraft, setDelCostDraft] = useState(Number(o.delivery_cost || 0));
  const [giftDraft, setGiftDraft] = useState(Number(o.gift_wrap_cost || 0));

  // Block C: Delivery inline editing
  const [delEditOpen, setDelEditOpen] = useState(false);
  const [delSvc, setDelSvc] = useState(o.delivery_enabled ? (o.delivery_service || 'novaposhta') : 'pickup');
  const [delType, setDelType] = useState<'branch' | 'courier'>(o.delivery_type || 'branch');
  const [delAddr, setDelAddr] = useState(o.delivery_address || '');
  const [delTtn, setDelTtn] = useState(o.delivery_tracking || '');
  const [recipName, setRecipName] = useState(o.recipient_name || '');
  const [recipPhone, setRecipPhone] = useState(o.recipient_phone || '');

  const cust = customers.find(c => c.id === o.customer_id);
  const paidAmt = o.payment_status === 'paid_full' ? Number(o.total || 0) : Number(o.paid_amount || 0);
  const leftAmt = Math.max(0, Number(o.total || 0) - paidAmt);

  const payStatusText =
    o.payment_status === 'paid_full' ? (isEn ? 'Paid in full' : 'Оплачено повністю') :
    o.payment_status === 'partial' ? (isEn ? 'Split / Partial' : 'Поділена (часткова) оплата') :
    o.payment_status === 'cod' ? (isEn ? 'Cash on delivery' : 'Післяплата') :
    (isEn ? 'Unpaid' : 'Не оплачено');
  const payStatusCls =
    o.payment_status === 'paid_full' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
    o.payment_status === 'partial' ? 'bg-amber-50 text-amber-700 border-amber-200' :
    o.payment_status === 'cod' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
    'bg-rose-50 text-rose-700 border-rose-200';

  const startEditItem = (idx: number, it: OrderItem) => {
    setEditIdx(idx);
    setItemDraft({
      product_name: it.product_name,
      qty: Number(it.qty || 1),
      unit_price: Number(it.unit_price || 0),
      discount: Number(it.discount || 0),
    });
  };

  const saveEditItem = async (idx: number) => {
    const next = (o.items || []).map((it, i) =>
      i === idx
        ? { ...it, product_name: itemDraft.product_name.trim() || it.product_name, qty: Math.max(1, Number(itemDraft.qty || 1)), unit_price: Math.max(0, Number(itemDraft.unit_price || 0)), discount: Math.max(0, Number(itemDraft.discount || 0)) }
        : it
    );
    await onUpdateOrder(o.id, {}, next);
    setEditIdx(null);
  };

  const removeItem = async (idx: number) => {
    const next = (o.items || []).filter((_, i) => i !== idx);
    await onUpdateOrder(o.id, {}, next);
  };

  const addProductItem = async (p: Product) => {
    const next: OrderItem[] = [
      ...(o.items || []),
      { product_id: p.id, product_name: p.name, sku: p.sku, qty: 1, unit_price: p.sale_price, discount: 0 },
    ];
    await onUpdateOrder(o.id, {}, next);
    setAddOpen(false);
    setProdQ('');
  };

  const addManualItem = async () => {
    if (!manualName.trim()) return;
    const next: OrderItem[] = [
      ...(o.items || []),
      { product_id: null, product_name: manualName.trim(), sku: 'РАЗОВИЙ', qty: 1, unit_price: Math.max(0, Number(manualPrice || 0)), discount: 0 },
    ];
    await onUpdateOrder(o.id, {}, next);
    setManualName('');
    setManualPrice('');
    setAddOpen(false);
  };

  const openPayEditor = (withNewRow = false) => {
    const base = parsedPayments.length > 0 ? [...parsedPayments] : [];
    const currentSum = base.reduce((s, p) => s + Number(p.amount || 0), 0);
    if (withNewRow) {
      base.push({ id: Date.now(), method: 'cash', type: currentSum > 0 ? 'partial' : 'full', amount: Math.max(0, Number(o.total || 0) - currentSum), date: new Date().toISOString() });
    }
    setPayRows(base);
    setDiscDraft(Number(o.discount || 0));
    setDelCostDraft(Number(o.delivery_cost || 0));
    setGiftDraft(Number(o.gift_wrap_cost || 0));
    setPayEditOpen(true);
  };

  const savePayments = async () => {
    await onUpdateOrder(o.id, {
      payments_json: JSON.stringify(payRows),
      discount: Math.max(0, Number(discDraft || 0)),
      delivery_cost: Math.max(0, Number(delCostDraft || 0)),
      gift_wrap_cost: Math.max(0, Number(giftDraft || 0)),
    });
    setPayEditOpen(false);
  };

  const openDelEditor = () => {
    setDelSvc(o.delivery_enabled ? (o.delivery_service || 'novaposhta') : 'pickup');
    setDelType(o.delivery_type || 'branch');
    setDelAddr(o.delivery_address || '');
    setDelTtn(o.delivery_tracking || '');
    setRecipName(o.recipient_name || '');
    setRecipPhone(o.recipient_phone || '');
    setDelEditOpen(true);
  };

  const saveDelivery = async () => {
    await onUpdateOrder(o.id, {
      delivery_enabled: delSvc !== 'pickup' ? 1 : 0,
      delivery_service: delSvc === 'pickup' ? '' : delSvc,
      delivery_type: delSvc === 'courier' ? 'courier' : delType,
      delivery_address: delAddr.trim(),
      delivery_tracking: delTtn.trim(),
      recipient_name: recipName.trim(),
      recipient_phone: recipPhone.trim(),
    });
    setDelEditOpen(false);
  };

  const canEditItems = canEdit('items');
  const canEditPay = canEdit('total');
  const canEditDelivery = canEdit('delivery_service');

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 md:grid-cols-2 gap-3.5 text-xs max-w-full">
      {/* === BLOCK A: Позиції замовлення === */}
      <div className="min-w-0 bg-white rounded-xl border border-[#E5E7EB] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-1.5 gap-2">
          <span className="font-semibold text-slate-900">
            {isEn ? 'Order items' : 'Позиції замовлення'} ({(o.items || []).length})
          </span>
          {canEditItems && (
            <button
              type="button"
              onClick={() => setAddOpen(v => !v)}
              className="h-6 px-2 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> {isEn ? 'Add item' : 'Додати товар'}
            </button>
          )}
        </div>

        {addOpen && (
          <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-indigo-200 space-y-2">
            <input
              value={prodQ}
              onChange={e => setProdQ(e.target.value)}
              placeholder={isEn ? 'Search catalog / barcode...' : 'Пошук по складу / штрихкоду...'}
              className="w-full h-7 px-2.5 rounded-md border border-[#E5E7EB] bg-white text-[11px]"
            />
            {products.filter(p => p.status !== 'discontinued' && (!prodQ || p.name.toLowerCase().includes(prodQ.toLowerCase()) || (p.barcode || '').includes(prodQ) || (p.sku || '').toLowerCase().includes(prodQ.toLowerCase()))).slice(0, 4).map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => addProductItem(p)}
                className="w-full px-2.5 py-1.5 rounded-md bg-white border border-[#E5E7EB] hover:border-indigo-400 flex items-center justify-between text-left text-[11px]"
              >
                <span className="truncate">{p.name} <span className="text-slate-400">({p.stock_qty})</span></span>
                <b className="text-indigo-600 shrink-0 ml-2">{formatMoney(p.sale_price, currency)}</b>
              </button>
            ))}
            <div className="pt-1.5 border-t border-[#E5E7EB] flex gap-1.5">
              <input value={manualName} onChange={e => setManualName(e.target.value)} placeholder={isEn ? 'One-off item...' : 'Разовий товар...'} className="flex-1 h-7 px-2 rounded-md border border-[#E5E7EB] bg-white text-[11px]" />
              <input type="number" value={manualPrice} onChange={e => setManualPrice(e.target.value)} placeholder={isEn ? 'Price' : 'Ціна'} className="w-16 h-7 px-1.5 rounded-md border border-[#E5E7EB] bg-white text-[11px]" />
              <button type="button" onClick={addManualItem} className="h-7 px-2 rounded-md bg-slate-900 text-white text-[11px] font-semibold">+</button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {(o.items || []).map((it, i) => {
            const prod = products.find(p => p.id === it.product_id);
            const isOneOff = !it.product_id;
            const lineTotal = Math.max(0, Number(it.qty || 1) * Number(it.unit_price || 0) - Number(it.discount || 0));

            if (editIdx === i) {
              return (
                <div key={i} className="p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-300 space-y-2">
                  <input
                    value={itemDraft.product_name}
                    onChange={e => setItemDraft(d => ({ ...d, product_name: e.target.value }))}
                    className="w-full h-7 px-2 rounded border border-[#E5E7EB] bg-white text-xs font-medium"
                    placeholder={isEn ? 'Item name' : 'Назва товару'}
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="text-[10px] text-slate-500">{isEn ? 'Qty' : 'К-сть'}</label>
                      <input type="number" min={1} value={itemDraft.qty} onChange={e => setItemDraft(d => ({ ...d, qty: Math.max(1, Number(e.target.value)) }))} className="w-full h-7 px-2 rounded border border-[#E5E7EB] bg-white text-xs" />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500">{isEn ? 'Price' : 'Ціна'}</label>
                      <input type="number" min={0} value={itemDraft.unit_price} onChange={e => setItemDraft(d => ({ ...d, unit_price: Math.max(0, Number(e.target.value)) }))} className="w-full h-7 px-2 rounded border border-[#E5E7EB] bg-white text-xs" />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500">{isEn ? 'Discount' : 'Знижка'}</label>
                      <input type="number" min={0} value={itemDraft.discount} onChange={e => setItemDraft(d => ({ ...d, discount: Math.max(0, Number(e.target.value)) }))} className="w-full h-7 px-2 rounded border border-[#E5E7EB] bg-white text-xs" />
                    </div>
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button type="button" onClick={() => setEditIdx(null)} className="h-6 px-2 rounded border border-[#E5E7EB] bg-white text-slate-600 text-[11px]"><X className="w-3 h-3" /></button>
                    <button type="button" onClick={() => saveEditItem(i)} className="h-6 px-2.5 rounded bg-indigo-600 text-white text-[11px] font-semibold inline-flex items-center gap-1"><Check className="w-3 h-3" /> {isEn ? 'Save' : 'Зберегти'}</button>
                  </div>
                </div>
              );
            }

            return (
              <div key={i} className="group flex items-center gap-2.5 p-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] hover:border-indigo-200 transition-colors">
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
                    {isOneOff ? (isEn ? 'One-off item' : 'Разовий товар') : (it.sku || prod?.sku || '—')} · {it.qty} × {formatMoney(it.unit_price, currency)}
                    {(it.discount || 0) > 0 && <span className="text-emerald-600"> (−{formatMoney(it.discount || 0, currency)})</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="font-bold text-slate-900 mr-1">{formatMoney(lineTotal, currency)}</span>
                  {canEditItems && (
                    <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                      <button type="button" onClick={() => startEditItem(i, it)} title={isEn ? 'Edit item' : 'Редагувати'} className="p-1 rounded hover:bg-indigo-50 text-slate-400 hover:text-indigo-600"><Pencil className="w-3.5 h-3.5" /></button>
                      <button type="button" onClick={() => removeItem(i)} title={isEn ? 'Remove item' : 'Видалити'} className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* === BLOCK B: Деталі оплати === */}
      <div className="group/pay bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-1.5 gap-2">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-slate-900">{isEn ? 'Payment details' : 'Деталі оплати'}</span>
            {canEditPay && (
              <button
                type="button"
                onClick={() => openPayEditor(false)}
                title={isEn ? 'Edit payments & discounts' : 'Редагувати оплати та знижки'}
                className="p-1 rounded hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 opacity-70 group-hover/pay:opacity-100 transition-opacity"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${payStatusCls}`}>{payStatusText}</span>
            {canEditPay && (
              <button
                type="button"
                onClick={() => openPayEditor(true)}
                className="h-6 px-2 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> {isEn ? 'Payment' : 'Оплата'}
              </button>
            )}
          </div>
        </div>

        {payEditOpen ? (
          <div className="space-y-2.5 p-2.5 rounded-lg bg-[#F9FAFB] border border-indigo-200">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700">{isEn ? 'Payments' : 'Оплати покупця'}</span>
              <button
                type="button"
                onClick={() => setPayRows(prev => [...prev, { id: Date.now(), method: 'cash', type: 'partial', amount: Math.max(0, Number(o.total || 0) - prev.reduce((s, x) => s + Number(x.amount || 0), 0)), date: new Date().toISOString() }])}
                className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" /> {isEn ? 'Add split payment' : 'Додати платіж'}
              </button>
            </div>
            {payRows.map(p => (
              <div key={p.id} className="flex items-center gap-1.5 bg-white p-1.5 rounded border border-[#E5E7EB]">
                {renderPayIconById(p.method, 'w-3.5 h-3.5 shrink-0')}
                <select value={p.method} onChange={e => setPayRows(prev => prev.map(x => x.id === p.id ? { ...x, method: e.target.value } : x))} className="h-7 px-1 rounded border border-[#E5E7EB] text-[11px] flex-1 bg-white">
                  {paymentOptions.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                </select>
                <select value={p.type} onChange={e => setPayRows(prev => prev.map(x => x.id === p.id ? { ...x, type: e.target.value as any } : x))} className="h-7 px-1 rounded border border-[#E5E7EB] text-[11px] bg-white">
                  <option value="full">{isEn ? 'Full' : 'Повна'}</option>
                  <option value="prepay">{isEn ? 'Prepay' : 'Передоплата'}</option>
                  <option value="partial">{isEn ? 'Partial' : 'Часткова'}</option>
                  <option value="cod">{isEn ? 'COD' : 'Післяплата'}</option>
                </select>
                <input type="number" min={0} value={p.amount} onChange={e => setPayRows(prev => prev.map(x => x.id === p.id ? { ...x, amount: Number(e.target.value) } : x))} className="w-16 h-7 px-1.5 rounded border border-[#E5E7EB] text-right font-semibold text-[11px]" />
                <button type="button" onClick={() => setPayRows(prev => prev.filter(x => x.id !== p.id))} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
            <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-[#E5E7EB]">
              <div>
                <label className="text-[10px] text-slate-500">{isEn ? 'Discount' : 'Знижка'}</label>
                <input type="number" min={0} value={discDraft} onChange={e => setDiscDraft(Number(e.target.value))} className="w-full h-7 px-1.5 rounded border border-[#E5E7EB] bg-white text-[11px]" />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">{isEn ? 'Delivery' : 'Доставка'}</label>
                <input type="number" min={0} value={delCostDraft} onChange={e => setDelCostDraft(Number(e.target.value))} className="w-full h-7 px-1.5 rounded border border-[#E5E7EB] bg-white text-[11px]" />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">{isEn ? 'Gift wrap' : 'Упаковка'}</label>
                <input type="number" min={0} value={giftDraft} onChange={e => setGiftDraft(Number(e.target.value))} className="w-full h-7 px-1.5 rounded border border-[#E5E7EB] bg-white text-[11px]" />
              </div>
            </div>
            <div className="flex justify-end gap-1.5">
              <button type="button" onClick={() => setPayEditOpen(false)} className="h-7 px-2.5 rounded border border-[#E5E7EB] bg-white text-slate-600 text-[11px]">{isEn ? 'Cancel' : 'Скасувати'}</button>
              <button type="button" onClick={savePayments} className="h-7 px-3 rounded bg-indigo-600 text-white text-[11px] font-semibold inline-flex items-center gap-1"><Check className="w-3 h-3" /> {isEn ? 'Save' : 'Зберегти'}</button>
            </div>
          </div>
        ) : (
          <div className="space-y-1 text-slate-600">
            <div className="flex justify-between"><span>{isEn ? 'Items subtotal:' : 'Сума товарів:'}</span><b>{formatMoney(o.subtotal || o.total, currency)}</b></div>
            {o.discount > 0 && <div className="flex justify-between text-emerald-700"><span>{isEn ? 'Discount:' : 'Знижка:'}</span><span>−{formatMoney(o.discount, currency)}</span></div>}
            {(o.loyalty_discount || 0) > 0 && <div className="flex justify-between text-purple-700"><span>Лояльність Pro:</span><span>−{formatMoney(o.loyalty_discount, currency)}</span></div>}
            {(o.delivery_cost || 0) > 0 && <div className="flex justify-between"><span>{isEn ? 'Delivery:' : 'Доставка:'}</span><span>+{formatMoney(o.delivery_cost, currency)}</span></div>}
            {(o.gift_wrap_cost || 0) > 0 && <div className="flex justify-between"><span>{isEn ? 'Gift wrap:' : 'Упаковка:'}</span><span>+{formatMoney(o.gift_wrap_cost, currency)}</span></div>}
            <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-dashed border-[#E5E7EB]">
              <span>{isEn ? 'Total:' : 'Разом:'}</span><span>{formatMoney(o.total, currency)}</span>
            </div>
            {isAdmin && (
              <div className="flex justify-between text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200 mt-1.5">
                <span>{isEn ? 'Net profit (Admin):' : 'Чистий прибуток (Адмін):'}</span>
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
                setCopiedKey(`MSG_${o.id}`);
                setTimeout(() => setCopiedKey(''), 2000);
              }}
              className="w-full mt-2 h-8 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedKey === `MSG_${o.id}` ? (isEn ? 'Copied for Instagram!' : 'Скопійовано для Instagram!') : (isEn ? 'Copy message for customer' : 'Скопіювати текст для клієнта')}
            </button>
          </div>
        )}

        {!payEditOpen && parsedPayments.length > 0 && (
          <div className="space-y-1.5 pt-2 border-t border-[#E5E7EB]">
            <div className="text-[10px] font-semibold uppercase text-slate-400">{isEn ? 'Payments' : 'Платежі'}</div>
            {parsedPayments.map(p => (
              <div key={p.id} className="p-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  {renderPayIconById(p.method, 'w-3.5 h-3.5')}
                  <span>{formatDateTime(p.date || o.created_at).slice(0, 10)} · {paymentOptions.find(m => m.id === p.method)?.label || p.method}</span>
                </span>
                <b className="text-emerald-700">{formatMoney(p.amount, currency)}</b>
              </div>
            ))}
            <div className="flex justify-between text-[11px] pt-1">
              <span>{isEn ? 'Paid:' : 'Внесено:'} <b className="text-emerald-700">{formatMoney(paidAmt, currency)}</b></span>
              <span>{isEn ? 'Remaining:' : 'До доплати:'} <b className={leftAmt > 0 ? 'text-rose-600' : 'text-emerald-600'}>{formatMoney(leftAmt, currency)}</b></span>
            </div>
          </div>
        )}
      </div>

      {/* === BLOCK C: Доставка та логістика === */}
      <div className="group/del bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-1.5">
          <span className="font-semibold text-slate-900">{isEn ? 'Delivery & logistics' : 'Доставка та логістика'}</span>
          {canEditDelivery && !delEditOpen && (
            <button
              type="button"
              onClick={openDelEditor}
              title={isEn ? 'Edit delivery & recipient' : 'Редагувати доставку та одержувача'}
              className="p-1 rounded hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 opacity-70 group-hover/del:opacity-100 transition-opacity"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {delEditOpen ? (
          <div className="space-y-2 p-2.5 rounded-lg bg-[#F9FAFB] border border-indigo-200">
            <div className="grid grid-cols-1 gap-1">
              {deliveryOptions.map(d => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDelSvc(d.id)}
                  className={`h-7 px-2 rounded-md border flex items-center gap-2 text-[11px] font-medium ${delSvc === d.id ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-[#E5E7EB] bg-white text-slate-700'}`}
                >
                  <DeliveryIcon id={d.id} className="w-4 h-4 shrink-0" />
                  <span className="truncate">{d.label}</span>
                </button>
              ))}
            </div>
            {delSvc !== 'pickup' && (
              <>
                <select value={delType} onChange={e => setDelType(e.target.value as any)} className="w-full h-7 px-2 rounded border border-[#E5E7EB] bg-white text-[11px]">
                  <option value="branch">{isEn ? 'Branch / Locker' : 'Відділення / Поштомат'}</option>
                  <option value="courier">{isEn ? 'Door-to-door courier' : 'Курʼєр до дверей'}</option>
                </select>
                <input value={delAddr} onChange={e => setDelAddr(e.target.value)} placeholder={isEn ? 'City / Branch / Address' : 'Місто / № відділення / адреса'} className="w-full h-7 px-2 rounded border border-[#E5E7EB] bg-white text-[11px]" />
                <input value={delTtn} onChange={e => setDelTtn(e.target.value)} placeholder={isEn ? 'Tracking number (TTN)' : 'Номер ТТН'} className="w-full h-7 px-2 rounded border border-[#E5E7EB] bg-white text-[11px] font-mono" />
              </>
            )}
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[#E5E7EB]">
              <input value={recipName} onChange={e => setRecipName(e.target.value)} placeholder={isEn ? 'Recipient name' : 'ПІБ одержувача'} className="h-7 px-2 rounded border border-[#E5E7EB] bg-white text-[11px]" />
              <input value={recipPhone} onChange={e => setRecipPhone(e.target.value)} placeholder={isEn ? 'Recipient phone' : 'Тел. одержувача'} className="h-7 px-2 rounded border border-[#E5E7EB] bg-white text-[11px]" />
            </div>
            <div className="flex justify-end gap-1.5">
              <button type="button" onClick={() => setDelEditOpen(false)} className="h-7 px-2.5 rounded border border-[#E5E7EB] bg-white text-slate-600 text-[11px]">{isEn ? 'Cancel' : 'Скасувати'}</button>
              <button type="button" onClick={saveDelivery} className="h-7 px-3 rounded bg-indigo-600 text-white text-[11px] font-semibold inline-flex items-center gap-1"><Check className="w-3 h-3" /> {isEn ? 'Save' : 'Зберегти'}</button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2.5">
              <DeliveryIcon id={o.delivery_enabled ? (o.delivery_service || 'novaposhta') : 'pickup'} className="w-7 h-7" />
              <div>
                <div className="font-semibold text-slate-900">
                  {o.delivery_enabled ? (deliveryOptions.find(d => d.id === o.delivery_service)?.label || o.delivery_service) : (isEn ? 'Store pickup' : 'Самовивіз (Магазин)')}
                </div>
                <div className="text-[10px] text-slate-500">
                  {o.delivery_enabled
                    ? (o.delivery_type === 'courier' ? (isEn ? 'Courier to door' : 'Курʼєр до дверей') : (isEn ? 'Branch / Locker' : 'Відділення / Поштомат'))
                    : (isEn ? 'In-store handoff' : 'Видача у торговій залі')}
                </div>
              </div>
            </div>
            <div className="space-y-1 text-slate-600 pt-1">
              <div>
                <span className="text-slate-400">{isEn ? 'Recipient:' : 'Одержувач:'}</span>{' '}
                <b>{o.recipient_name || o.customer_name || (isEn ? 'Retail customer' : 'Роздрібний покупець')}</b>
                {(o.recipient_phone || cust?.phone) ? ` · ${o.recipient_phone || cust?.phone}` : ''}
              </div>
              {o.delivery_address && <div><span className="text-slate-400">{isEn ? 'Destination:' : 'Куди їде:'}</span> {o.delivery_address}</div>}
              {o.delivery_tracking && (
                <div className="flex items-center justify-between p-2 mt-1 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
                  <span className="font-mono text-slate-800">ТТН: <b>{o.delivery_tracking}</b></span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(o.delivery_tracking || '');
                      setCopiedKey(o.delivery_tracking || '');
                      setTimeout(() => setCopiedKey(''), 1500);
                    }}
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 hover:underline"
                  >
                    <Copy className="w-3 h-3" /> {copiedKey === o.delivery_tracking ? (isEn ? 'Copied!' : 'Скопійовано!') : (isEn ? 'Copy' : 'Копіювати')}
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
