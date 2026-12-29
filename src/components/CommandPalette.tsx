import React, { useEffect, useState } from 'react';
import { Search, Package, ShoppingBag, Users, X } from 'lucide-react';
import { Customer, NavSection, Order, Product } from '../lib/types';
import { formatMoney } from '../lib/format';
import { Lang } from '../i18n/translations';

interface Props {
  open: boolean;
  lang: Lang;
  currency: string;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  onClose: () => void;
  onNavigate: (section: NavSection, tab?: string) => void;
}

export const CommandPalette: React.FC<Props> = ({ open, lang, currency, products, orders, customers, onClose, onNavigate }) => {
  const [q, setQ] = useState('');

  useEffect(() => {
    if (open) setQ('');
  }, [open]);

  if (!open) return null;

  const term = q.trim().toLowerCase();
  const matchedProducts = products.filter(p => !term || p.name.toLowerCase().includes(term) || (p.sku || '').toLowerCase().includes(term) || (p.barcode || '').includes(term)).slice(0, 5);
  const matchedOrders = orders.filter(o => !term || o.order_number.toLowerCase().includes(term) || (o.customer_name || '').toLowerCase().includes(term)).slice(0, 4);
  const matchedCustomers = customers.filter(c => !term || c.name.toLowerCase().includes(term) || (c.phone || '').includes(term)).slice(0, 4);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/30 flex items-start justify-center pt-20 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-xl shadow-xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 h-12 border-b border-[#E5E7EB]">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder={lang === 'uk' ? 'Швидкий пошук по всій CRM...' : 'Quick search across CRM...'}
            className="flex-1 text-sm focus:outline-none"
          />
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
        </div>
        <div className="max-h-96 overflow-y-auto p-2 space-y-3">
          {matchedProducts.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {lang === 'uk' ? 'Товари' : 'Products'}
              </div>
              {matchedProducts.map(p => (
                <button
                  key={p.id}
                  onClick={() => { onNavigate('inventory', 'catalog'); onClose(); }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between text-left"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Package className="w-4 h-4 text-blue-500 shrink-0" />
                    <span className="text-sm text-slate-800 truncate">{p.name}</span>
                  </span>
                  <span className="text-xs text-slate-500 shrink-0 ml-3">{formatMoney(p.sale_price, currency)} · {p.stock_qty} {p.unit}</span>
                </button>
              ))}
            </div>
          )}
          {matchedOrders.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {lang === 'uk' ? 'Продажі' : 'Sales'}
              </div>
              {matchedOrders.map(o => (
                <button
                  key={o.id}
                  onClick={() => { onNavigate('sales', 'all'); onClose(); }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <ShoppingBag className="w-4 h-4 text-emerald-500" />
                    <span className="text-sm text-slate-800">{o.order_number}</span>
                    <span className="text-xs text-slate-400">{o.customer_name || ''}</span>
                  </span>
                  <span className="text-xs font-medium text-slate-700">{formatMoney(o.total, currency)}</span>
                </button>
              ))}
            </div>
          )}
          {matchedCustomers.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {lang === 'uk' ? 'Клієнти' : 'Customers'}
              </div>
              {matchedCustomers.map(c => (
                <button
                  key={c.id}
                  onClick={() => { onNavigate('customers'); onClose(); }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-50 flex items-center justify-between text-left"
                >
                  <span className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-amber-500" />
                    <span className="text-sm text-slate-800">{c.name}</span>
                  </span>
                  <span className="text-xs text-slate-500">{c.phone}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
