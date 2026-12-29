import React, { useState } from 'react';
import { Plus, Search, Phone, Mail, Download, X } from 'lucide-react';
import { Customer, Order, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { exportRowsToFile, formatDate, formatMoney } from '../lib/format';
import { Lang, TRANSLATIONS } from '../i18n/translations';

interface Props {
  lang: Lang;
  user: User;
  currency: string;
  customers: Customer[];
  orders: Order[];
  onRefresh: () => void;
}

export const CustomersPage: React.FC<Props> = ({ lang, user, currency, customers, orders, onRefresh }) => {
  const t = TRANSLATIONS[lang];
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Customer | null>(null);
  const [editing, setEditing] = useState<Partial<Customer> | null>(null);

  const filtered = customers.filter(c => {
    const q = search.trim().toLowerCase();
    return !q || c.name.toLowerCase().includes(q) || (c.phone || '').includes(q) || (c.social_handle || '').toLowerCase().includes(q);
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name) return;
    await dbCall('customers:save', { customer: editing, __user: user });
    setEditing(null);
    onRefresh();
  };

  const customerOrders = selected ? orders.filter(o => o.customer_id === selected.id) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t.common.search} className="h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-white text-xs w-64" />
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => exportRowsToFile(filtered, 'customers', 'xlsx')} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> .xlsx
          </button>
          {user.role !== 'guest' && (
            <button onClick={() => setEditing({})} className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> {lang === 'uk' ? 'Новий клієнт' : 'New customer'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-xs text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Клієнт' : 'Customer'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Контакти' : 'Contacts'}</th>
                <th className="px-4 py-2.5 font-medium text-right">LTV</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Остання покупка' : 'Last purchase'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filtered.map(c => (
                <tr
                  key={c.id}
                  onClick={() => setSelected(c)}
                  className={`cursor-pointer hover:bg-slate-50 ${selected?.id === c.id ? 'bg-blue-50/50' : ''}`}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{c.name}</div>
                    <div className="text-[11px] text-slate-400">{c.social_handle || c.address || ''}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>{c.phone}</div>
                    <div className="text-slate-400">{c.email}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700">{formatMoney(c.total_spent, currency)}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(c.last_purchase_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          {selected ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">{selected.name}</h3>
                  <div className="text-xs text-slate-500 mt-0.5">{selected.social_handle}</div>
                </div>
                {user.role !== 'guest' && (
                  <button onClick={() => setEditing(selected)} className="text-xs text-blue-600 hover:underline">{t.common.edit}</button>
                )}
              </div>
              <div className="space-y-1.5 text-xs text-slate-600">
                {selected.phone && <div className="flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-slate-400" /> {selected.phone}</div>}
                {selected.email && <div className="flex items-center gap-2"><Mail className="w-3.5 h-3.5 text-slate-400" /> {selected.email}</div>}
                {selected.address && <div className="text-slate-500 pt-1">{selected.address}</div>}
                {selected.notes && <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-slate-600 mt-2">{selected.notes}</div>}
              </div>
              <div className="pt-3 border-t border-[#E5E7EB]">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  {lang === 'uk' ? 'Історія покупок' : 'Purchase history'} ({customerOrders.length})
                </div>
                <div className="space-y-2">
                  {customerOrders.map(o => (
                    <div key={o.id} className="p-2.5 rounded-lg border border-[#E5E7EB] flex items-center justify-between text-xs">
                      <div>
                        <div className="font-medium text-slate-800">{o.order_number}</div>
                        <div className="text-[10px] text-slate-400">{formatDate(o.created_at)}</div>
                      </div>
                      <span className="font-semibold text-slate-900">{formatMoney(o.total, currency)}</span>
                    </div>
                  ))}
                  {customerOrders.length === 0 && <div className="text-xs text-slate-400">{t.common.noData}</div>}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-400 text-center py-10">
              {lang === 'uk' ? 'Оберіть клієнта для перегляду картки та історії' : 'Select a customer to view details'}
            </div>
          )}
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={save} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md p-6 space-y-3 shadow-lg text-xs">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-sm font-semibold text-slate-900">{editing.id ? t.common.edit : (lang === 'uk' ? 'Новий клієнт' : 'New customer')}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder={lang === 'uk' ? 'ПІБ' : 'Full name'} value={editing.name || ''} onChange={e => setEditing({ ...editing, name: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder={lang === 'uk' ? 'Телефон' : 'Phone'} value={editing.phone || ''} onChange={e => setEditing({ ...editing, phone: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder="Email" value={editing.email || ''} onChange={e => setEditing({ ...editing, email: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder="Instagram / Telegram" value={editing.social_handle || ''} onChange={e => setEditing({ ...editing, social_handle: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input placeholder={lang === 'uk' ? 'Адреса' : 'Address'} value={editing.address || ''} onChange={e => setEditing({ ...editing, address: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <textarea placeholder={lang === 'uk' ? 'Нотатки' : 'Notes'} value={editing.notes || ''} onChange={e => setEditing({ ...editing, notes: e.target.value })} className="w-full h-20 p-3 rounded-lg border border-[#E5E7EB]" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-3.5 py-2 rounded-lg border border-[#E5E7EB]">{t.common.cancel}</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium">{t.common.save}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
