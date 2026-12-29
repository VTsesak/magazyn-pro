import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Product, Purchase, Supplier, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { formatDate, formatMoney } from '../lib/format';
import { Lang, TRANSLATIONS } from '../i18n/translations';

interface Props {
  lang: Lang;
  user: User;
  currency: string;
  activeTab: string;
  suppliers: Supplier[];
  purchases: Purchase[];
  products: Product[];
  newPurchaseOpen: boolean;
  onCloseNewPurchase: () => void;
  onOpenNewPurchase: () => void;
  onRefresh: () => void;
}

export const SuppliersPage: React.FC<Props> = ({ lang, user, currency, activeTab, suppliers, purchases, products, newPurchaseOpen, onCloseNewPurchase, onOpenNewPurchase, onRefresh }) => {
  const t = TRANSLATIONS[lang];
  const [editing, setEditing] = useState<Partial<Supplier> | null>(null);
  const [purSupplierId, setPurSupplierId] = useState<string>(suppliers[0]?.id ? String(suppliers[0].id) : '');
  const [purProdId, setPurProdId] = useState<string>(products[0]?.id ? String(products[0].id) : '');
  const [purQty, setPurQty] = useState(10);
  const [purCost, setPurCost] = useState(100);
  const [purItems, setPurItems] = useState<Array<{ product_id: number; product_name: string; qty: number; unit_cost: number }>>([]);

  const saveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name) return;
    await dbCall('suppliers:save', { supplier: editing, __user: user });
    setEditing(null);
    onRefresh();
  };

  const submitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (purItems.length === 0) return;
    await dbCall('purchases:create', { supplier_id: Number(purSupplierId) || null, status: 'received', items: purItems, __user: user });
    setPurItems([]);
    onCloseNewPurchase();
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end gap-2">
        {user.role === 'admin' && (
          <>
            <button onClick={() => setEditing({ balance: 0 })} className="h-9 px-3.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> {lang === 'uk' ? 'Постачальник' : 'Supplier'}
            </button>
            <button onClick={onOpenNewPurchase} className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> {t.newPurchase}
            </button>
          </>
        )}
      </div>

      {activeTab === 'purchases' ? (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-xs text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5 font-medium">№</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Постачальник' : 'Supplier'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Статус' : 'Status'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Дата' : 'Date'}</th>
                <th className="px-4 py-2.5 font-medium text-right">{lang === 'uk' ? 'Сума' : 'Total'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {purchases.map(p => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900">{p.doc_number}</td>
                  <td className="px-4 py-3 text-slate-700">{p.supplier_name || '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${p.status === 'received' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {t.statuses[p.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.created_at)}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatMoney(p.total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-xs text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Постачальник' : 'Supplier'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Менеджер' : 'Contact'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Умови оплати' : 'Terms'}</th>
                <th className="px-4 py-2.5 font-medium text-right">{lang === 'uk' ? 'Баланс / Борг' : 'Balance'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {suppliers.map(s => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{s.name}</div>
                    <div className="text-[11px] text-slate-400">{s.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{s.contact_name}</div>
                    <div className="text-slate-400">{s.phone}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{s.payment_terms || '—'}</td>
                  <td className={`px-4 py-3 text-right font-semibold ${s.balance < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                    {formatMoney(s.balance, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={saveSupplier} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md p-6 space-y-3 shadow-lg text-xs">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{lang === 'uk' ? 'Постачальник' : 'Supplier'}</h3><button type="button" onClick={() => setEditing(null)}><X className="w-4 h-4" /></button></div>
            <input required placeholder={lang === 'uk' ? 'Назва компанії' : 'Company name'} value={editing.name || ''} onChange={e => setEditing({ ...editing, name: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder={lang === 'uk' ? 'Менеджер' : 'Contact person'} value={editing.contact_name || ''} onChange={e => setEditing({ ...editing, contact_name: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder={lang === 'uk' ? 'Телефон' : 'Phone'} value={editing.phone || ''} onChange={e => setEditing({ ...editing, phone: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder="Email" value={editing.email || ''} onChange={e => setEditing({ ...editing, email: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder={lang === 'uk' ? 'Умови оплати' : 'Payment terms'} value={editing.payment_terms || ''} onChange={e => setEditing({ ...editing, payment_terms: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3.5 py-2 rounded-lg border border-[#E5E7EB]">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}

      {newPurchaseOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={submitPurchase} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-lg p-6 space-y-4 shadow-lg text-xs">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{lang === 'uk' ? 'Нова прибуткова накладна' : 'New purchase invoice'}</h3><button type="button" onClick={onCloseNewPurchase}><X className="w-4 h-4" /></button></div>
            <select value={purSupplierId} onChange={e => setPurSupplierId(e.target.value)} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
              {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <div className="flex gap-2">
              <select value={purProdId} onChange={e => setPurProdId(e.target.value)} className="flex-1 h-9 px-2 rounded-lg border border-[#E5E7EB] bg-white">
                {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="number" min={1} value={purQty} onChange={e => setPurQty(Number(e.target.value))} className="w-16 h-9 px-2 rounded-lg border border-[#E5E7EB]" />
              <input type="number" min={0} value={purCost} onChange={e => setPurCost(Number(e.target.value))} placeholder="Ціна" className="w-20 h-9 px-2 rounded-lg border border-[#E5E7EB]" />
              <button
                type="button"
                onClick={() => {
                  const p = products.find(x => x.id === Number(purProdId));
                  if (p) setPurItems(prev => [...prev, { product_id: p.id, product_name: p.name, qty: purQty, unit_cost: purCost }]);
                }}
                className="px-3 h-9 rounded-lg bg-slate-900 text-white"
              >
                +
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto border border-[#E5E7EB] rounded-lg p-2 bg-[#F9FAFB]">
              {purItems.map((it, i) => (
                <div key={i} className="flex justify-between bg-white px-2.5 py-1.5 rounded border border-[#E5E7EB]">
                  <span>{it.product_name} × {it.qty}</span>
                  <span className="font-semibold">{formatMoney(it.qty * it.unit_cost, currency)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onCloseNewPurchase} className="px-3.5 py-2 rounded-lg border border-[#E5E7EB]">{t.common.cancel}</button>
              <button type="submit" disabled={purItems.length === 0} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium disabled:opacity-50">{lang === 'uk' ? 'Оприбуткувати на склад' : 'Receive into stock'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
