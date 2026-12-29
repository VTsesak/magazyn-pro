import React, { useMemo, useState } from 'react';
import { Download, Lock, Plus, Trash2 } from 'lucide-react';
import { Expense, Order, Product, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { exportRowsToFile, formatMoney } from '../lib/format';
import { Lang, TRANSLATIONS } from '../i18n/translations';
import { SourceIcon, renderPayIconById } from '../components/Icons';

interface Props {
  lang: Lang;
  user: User;
  currency: string;
  activeTab: string;
  orders: Order[];
  products: Product[];
  expenses: Expense[];
  onRefresh: () => void;
}

export const AnalyticsPage: React.FC<Props> = ({ lang, user, currency, activeTab, orders, expenses, onRefresh }) => {
  const t = TRANSLATIONS[lang];
  const [period, setPeriod] = useState<'today' | 'month' | 'year' | 'all'>('month');
  const [cat, setCat] = useState('Оренда');
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');

  if (user.role !== 'admin') {
    return (
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-12 text-center">
        <Lock className="w-8 h-8 text-slate-300 mx-auto mb-3" />
        <div className="text-sm font-semibold text-slate-800">{t.common.hiddenForStaff}</div>
        <div className="text-xs text-slate-500 mt-1">Фінансова аналітика та чистий прибуток доступні лише Адміністратору.</div>
      </div>
    );
  }

  const paid = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const monthStr = now.toISOString().slice(0, 7);
    const yearStr = now.toISOString().slice(0, 4);
    return orders
      .filter(o => o.status === 'paid' || o.status === 'completed')
      .filter(o => {
        if (period === 'today') return o.created_at.slice(0, 10) === todayStr;
        if (period === 'month') return o.created_at.slice(0, 7) === monthStr;
        if (period === 'year') return o.created_at.slice(0, 4) === yearStr;
        return true;
      });
  }, [orders, period]);

  const revenue = paid.reduce((s, o) => s + Number(o.total || 0), 0);
  const cost = paid.reduce((s, o) => s + Number(o.total_cost || 0), 0);
  const expTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const gross = revenue - cost;
  const net = gross - expTotal;
  const marginPct = revenue > 0 ? Math.round((gross / revenue) * 100) : 0;
  const avgCheck = paid.length ? revenue / paid.length : 0;

  // Payment methods breakdown
  const byPay = useMemo(() => {
    const map: Record<string, { id: string; label: string; total: number; count: number }> = {
      cash: { id: 'cash', label: 'Готівка', total: 0, count: 0 },
      card: { id: 'card', label: 'Картка', total: 0, count: 0 },
      iban: { id: 'iban', label: 'Рахунок ФОП (IBAN)', total: 0, count: 0 },
      credit: { id: 'credit', label: 'Кредит / Частинами', total: 0, count: 0 },
      certificate: { id: 'certificate', label: 'Сертифікат', total: 0, count: 0 },
    };
    for (const o of paid) {
      const k = map[o.payment_method] ? o.payment_method : 'cash';
      map[k].total += Number(o.total || 0);
      map[k].count++;
    }
    return Object.values(map);
  }, [paid]);

  // Managers leaderboard
  const byStaff = useMemo(() => {
    const map: Record<string, { name: string; count: number; total: number; profit: number }> = {};
    for (const o of paid) {
      const k = o.user_name || '—';
      if (!map[k]) map[k] = { name: k, count: 0, total: 0, profit: 0 };
      map[k].count++;
      map[k].total += Number(o.total || 0);
      map[k].profit += Number(o.total || 0) - Number(o.total_cost || 0);
    }
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [paid]);

  // Sources breakdown
  const bySource = useMemo(() => {
    const map: Record<string, { id: string; label: string; count: number; total: number }> = {};
    for (const o of paid) {
      const m = (o.notes || '').match(/Джерело:\s*([a-z]+)/i);
      const id = m ? m[1].toLowerCase() : 'store';
      if (!map[id]) map[id] = { id, label: id === 'instagram' ? 'Instagram' : id === 'telegram' ? 'Telegram' : id === 'website' ? 'Сайт' : id === 'phone' ? 'Телефон' : 'Магазин', count: 0, total: 0 };
      map[id].count++;
      map[id].total += Number(o.total || 0);
    }
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [paid]);

  if (activeTab === 'expenses') {
    return (
      <div className="space-y-4">
        <form onSubmit={async e => {
          e.preventDefault(); if (!amount) return;
          await dbCall('expenses:create', { category: cat, amount: Number(amount), description: desc, __user: user });
          setAmount(''); setDesc(''); onRefresh();
        }} className="bg-white rounded-xl border border-[#E5E7EB] p-4 flex flex-wrap items-center gap-2 text-xs">
          <select value={cat} onChange={e => setCat(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
            <option>Оренда</option><option>Зарплата</option><option>Реклама</option><option>Упаковка</option><option>Доставка</option><option>Інше</option>
          </select>
          <input type="number" required value={amount} onChange={e => setAmount(e.target.value)} placeholder="Сума" className="h-9 px-3 rounded-lg border border-[#E5E7EB] w-32" />
          <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Опис витрати..." className="h-9 px-3 rounded-lg border border-[#E5E7EB] flex-1 min-w-[180px]" />
          <button type="submit" className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-medium flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Додати</button>
        </form>
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-[#E5E7EB]">
              {expenses.map(e => (
                <tr key={e.id}>
                  <td className="px-4 py-3 text-xs text-slate-500">{e.date}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{e.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{e.description}</td>
                  <td className="px-4 py-3 text-right font-semibold text-rose-600">−{formatMoney(e.amount, currency)}</td>
                  <td className="px-4 py-3 text-right"><button onClick={async () => { await dbCall('expenses:delete', { id: e.id, __user: user }); onRefresh(); }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Period filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-[#E5E7EB] text-xs font-medium">
          {[
            { id: 'today', label: 'Сьогодні (День)' },
            { id: 'month', label: 'Місяць' },
            { id: 'year', label: 'Рік' },
            { id: 'all', label: 'Увесь час' },
          ].map(p => (
            <button key={p.id} onClick={() => setPeriod(p.id as any)} className={`px-3 py-1.5 rounded-lg ${period === p.id ? 'bg-white text-slate-900 shadow-sm font-semibold' : 'text-slate-600'}`}>
              {p.label}
            </button>
          ))}
        </div>
        <button onClick={() => exportRowsToFile(byStaff, 'analytics_managers', 'xlsx')} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Експорт .xlsx
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
          <div className="text-xs text-slate-500">Обіг (Виторг)</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{formatMoney(revenue, currency)}</div>
          <div className="text-[11px] text-slate-400 mt-1">{paid.length} замовлень · Ср. чек {formatMoney(avgCheck, currency)}</div>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
          <div className="text-xs text-slate-500">Собівартість</div>
          <div className="text-2xl font-bold text-indigo-600 mt-1">{formatMoney(cost, currency)}</div>
          <div className="text-[11px] text-slate-400 mt-1">Маржинальність: <b className="text-emerald-600">{marginPct}%</b></div>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
          <div className="text-xs text-slate-500">Витрати</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{formatMoney(expTotal, currency)}</div>
          <div className="text-[11px] text-slate-400 mt-1">{expenses.length} записів</div>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
          <div className="text-xs text-slate-500">Чистий прибуток</div>
          <div className={`text-2xl font-bold mt-1 ${net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatMoney(net, currency)}</div>
          <div className="text-[11px] text-slate-400 mt-1">Валовий: {formatMoney(gross, currency)}</div>
        </div>
      </div>

      {/* Breakdowns: Payments / Managers / Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-2.5 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">По способах оплати</h3>
          {byPay.map(p => (
            <div key={p.id} className="flex items-center justify-between p-2 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB]">
              <span className="flex items-center gap-2">{renderPayIconById(p.id, 'w-4 h-4')}<span>{p.label}</span></span>
              <span className="font-semibold text-slate-900">{formatMoney(p.total, currency)}</span>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-2.5 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">Рейтинг менеджерів</h3>
          {byStaff.map((s, i) => (
            <div key={i} className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900">{i + 1}. {s.name}</div>
                <div className="text-[10px] text-slate-500">{s.count} замовлень · Прибуток: <b className="text-emerald-600">{formatMoney(s.profit, currency)}</b></div>
              </div>
              <b className="text-slate-900">{formatMoney(s.total, currency)}</b>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-2.5 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">Аналітика по джерелах</h3>
          {bySource.map(s => (
            <div key={s.id} className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-between">
              <span className="flex items-center gap-2 font-medium text-slate-800"><SourceIcon id={s.id} className="w-4 h-4" />{s.label} ({s.count})</span>
              <b className="text-slate-900">{formatMoney(s.total, currency)}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
