import React from 'react';
import { TrendingUp, ShoppingBag, Info, Clock, AlertTriangle, CheckCircle2, FileText, Receipt } from 'lucide-react';
import { Expense, NavSection, Order, Product, User } from '../lib/types';
import { formatDate, formatMoney } from '../lib/format';
import { Lang, TRANSLATIONS } from '../i18n/translations';

interface Props {
  lang: Lang;
  user: User;
  currency: string;
  monthlyPlan: number;
  orders: Order[];
  products: Product[];
  expenses: Expense[];
  onNavigate: (s: NavSection, tab?: string) => void;
  onNewSale: () => void;
}

const RingBadge: React.FC<{ value: number; pct: number; color: string }> = ({ value, pct, color }) => {
  const r = 17;
  const c = 2 * Math.PI * r;
  const dash = Math.max(0.08, Math.min(1, pct)) * c;
  return (
    <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
      <svg className="w-11 h-11 -rotate-90" viewBox="0 0 42 42">
        <circle cx="21" cy="21" r={r} fill="none" stroke="#E5E7EB" strokeWidth="2.5" />
        <circle cx="21" cy="21" r={r} fill="none" stroke={color} strokeWidth="2.5" strokeDasharray={`${dash} ${c}`} strokeLinecap="round" />
      </svg>
      <span className="absolute text-sm font-bold text-slate-900">{value}</span>
    </div>
  );
};

export const DashboardPage: React.FC<Props> = ({ lang, user, currency, monthlyPlan, orders, products, expenses, onNavigate, onNewSale }) => {
  const t = TRANSLATIONS[lang];
  const isAdmin = user.role === 'admin';
  const today = new Date().toISOString().slice(0, 10);

  const paidOrders = orders.filter(o => o.status === 'paid' || o.status === 'completed');
  const todayOrders = paidOrders.filter(o => o.created_at.slice(0, 10) === today);
  const myTodayOrders = todayOrders.filter(o => o.user_id === user.id);
  const myTodayRevenue = myTodayOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const revenueToday = todayOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const revenueMonth = paidOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const avgCheck = paidOrders.length ? revenueMonth / paidOrders.length : 0;

  // Admin-only financial metrics (never rendered or computed for staff)
  const totalCost = isAdmin ? paidOrders.reduce((s, o) => s + Number(o.total_cost || 0), 0) : 0;
  const totalExpenses = isAdmin ? expenses.reduce((s, e) => s + Number(e.amount || 0), 0) : 0;
  const grossProfit = isAdmin ? revenueMonth - totalCost : 0;
  const netProfit = isAdmin ? grossProfit - totalExpenses : 0;
  const marginPct = isAdmin && revenueMonth > 0 ? Math.round((grossProfit / revenueMonth) * 100) : 0;

  const lowStock = products.filter(p => p.status === 'active' && p.stock_qty <= p.min_stock);
  const draftCount = orders.filter(o => o.status === 'draft').length;
  const newCount = orders.filter(o => o.status === 'new').length;
  const completedCount = paidOrders.length;
  const totalOrd = Math.max(1, orders.length);

  const planBase = Math.max(monthlyPlan || 150000, revenueMonth, 1);
  const costPct = isAdmin ? Math.min(100, Math.round((totalCost / planBase) * 100)) : 0;
  const profitPct = isAdmin ? Math.max(0, Math.min(100 - costPct, Math.round((Math.max(0, grossProfit) / planBase) * 100))) : 0;
  const revPct = Math.min(100, Math.round((revenueMonth / planBase) * 100));
  const remainingPct = Math.max(0, 100 - (isAdmin ? costPct + profitPct : revPct));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-[15px] font-semibold text-slate-900 mb-3">
          {isAdmin ? t.tabs.overview : (lang === 'uk' ? 'Огляд моєї зміни' : 'My shift overview')}
        </h2>

        {/* STRICT ROLE SEPARATION */}
        {isAdmin ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative overflow-hidden bg-white rounded-xl border border-[#E5E7EB] p-5 kpi-dot-pattern">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <span>{t.kpi.revenueToday}</span><Info className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><FileText className="w-4 h-4" /></div>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-3 tracking-tight">{formatMoney(revenueToday, currency)}</div>
              <div className="flex items-center gap-1.5 mt-2 text-xs font-medium text-emerald-600"><TrendingUp className="w-3.5 h-3.5" /><span>{todayOrders.length} {t.kpi.dueToday}</span></div>
            </div>

            <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">{t.kpi.ordersCount}</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><ShoppingBag className="w-4 h-4" /></div>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-3 tracking-tight">{completedCount}</div>
              <div className="mt-2 text-xs text-slate-500">{t.kpi.avgCheck}: <b>{formatMoney(avgCheck, currency)}</b></div>
            </div>

            <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">{lang === 'uk' ? 'Маржинальність' : 'Margin'}</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[11px] font-bold">{marginPct}%</span>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-3 tracking-tight">{formatMoney(grossProfit, currency)}</div>
              <div className="mt-2 text-xs text-slate-500">{lang === 'uk' ? 'Собівартість' : 'COGS'}: {formatMoney(totalCost, currency)}</div>
            </div>

            <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">{t.kpi.netProfit}</span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center"><TrendingUp className="w-4 h-4" /></div>
              </div>
              <div className={`text-2xl font-bold mt-3 tracking-tight ${netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>{formatMoney(netProfit, currency)}</div>
              <div className="mt-2 text-xs text-slate-500">{lang === 'uk' ? 'Витрати' : 'Exp.'}: {formatMoney(totalExpenses, currency)}</div>
            </div>
          </div>
        ) : (
          /* SAFE OPERATIONAL CARDS FOR STAFF / SELLER */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">{lang === 'uk' ? 'Мої продажі сьогодні' : 'My sales today'}</span>
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center"><ShoppingBag className="w-4 h-4" /></div>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-3 tracking-tight">{formatMoney(myTodayRevenue, currency)}</div>
              <div className="mt-2 text-xs text-emerald-600 font-medium">{myTodayOrders.length} {lang === 'uk' ? 'оформлених чеків' : 'receipts'}</div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">{lang === 'uk' ? 'Кількість чеків' : 'Receipts count'}</span>
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><Receipt className="w-4 h-4" /></div>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-3 tracking-tight">{completedCount}</div>
              <div className="mt-2 text-xs text-slate-500">{lang === 'uk' ? 'За весь період' : 'All time'}</div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">{lang === 'uk' ? 'В обробці' : 'In progress'}</span>
                <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center"><Clock className="w-4 h-4" /></div>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-3 tracking-tight">{newCount + draftCount}</div>
              <div className="mt-2 text-xs text-amber-600">{lang === 'uk' ? `Нові: ${newCount} · Чернетки: ${draftCount}` : `New: ${newCount} · Drafts: ${draftCount}`}</div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
              <div className="flex items-start justify-between">
                <span className="text-xs font-medium text-slate-500">{t.kpi.avgCheck}</span>
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center"><AlertTriangle className="w-4 h-4" /></div>
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-3 tracking-tight">{formatMoney(avgCheck, currency)}</div>
              <div className="mt-2 text-xs text-slate-500">{lang === 'uk' ? `Мало на складі: ${lowStock.length}` : `Low stock: ${lowStock.length}`}</div>
            </div>
          </div>
        )}
      </div>

      {/* Order Pipeline */}
      <div>
        <h2 className="text-[15px] font-semibold text-slate-900 mb-3">{lang === 'uk' ? 'Статуси замовлень' : 'Order pipeline'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 bg-white rounded-xl border border-[#E5E7EB] divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB]">
          <button onClick={() => onNavigate('sales', 'draft')} className="p-4 flex items-center justify-between hover:bg-slate-50/70 text-left">
            <div className="flex items-center gap-3.5">
              <RingBadge value={draftCount} pct={draftCount / totalOrd} color="#64748B" />
              <div>
                <div className="text-sm font-semibold text-slate-900">{t.statuses.draft}</div>
                <div className="text-xs text-slate-500">{lang === 'uk' ? 'Відкладені чеки' : 'Saved drafts'}</div>
              </div>
            </div>
          </button>
          <button onClick={() => onNavigate('sales', 'unpaid')} className="p-4 flex items-center justify-between hover:bg-slate-50/70 text-left">
            <div className="flex items-center gap-3.5">
              <RingBadge value={newCount} pct={newCount / totalOrd} color="#F59E0B" />
              <div>
                <div className="text-sm font-semibold text-slate-900">{t.statuses.new}</div>
                <div className="text-xs text-slate-500">{lang === 'uk' ? 'Очікують оплати' : 'Awaiting payment'}</div>
              </div>
            </div>
          </button>
          <button onClick={() => onNavigate('sales', 'paid')} className="p-4 flex items-center justify-between hover:bg-slate-50/70 text-left">
            <div className="flex items-center gap-3.5">
              <RingBadge value={completedCount} pct={completedCount / totalOrd} color="#3B82F6" />
              <div>
                <div className="text-sm font-semibold text-slate-900">{t.statuses.completed}</div>
                <div className="text-xs text-slate-500">{lang === 'uk' ? 'Оплачено та видано' : 'Paid & fulfilled'}</div>
              </div>
            </div>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </button>
        </div>
      </div>

      {/* Bottom 2-col row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-xl border border-[#E5E7EB] p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{isAdmin ? t.kpi.planTitle : (lang === 'uk' ? 'Стан виконання змінних продажів' : 'Shift sales progress')}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{lang === 'uk' ? `Місячний план: ${formatMoney(monthlyPlan, currency)}` : `Monthly target: ${formatMoney(monthlyPlan, currency)}`}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[#E5E7EB] text-[11px] font-medium text-slate-600"><Clock className="w-3 h-3" /> {t.kpi.thisMonth}</span>
          </div>

          {isAdmin ? (
            <>
              <div className="text-3xl font-bold text-slate-900 mb-4">{formatMoney(revenueMonth, currency)} <span className="text-xs font-normal text-slate-500">({revPct}%)</span></div>
              <div className="grid grid-cols-3 gap-2 mb-2 text-xs">
                <div><span className="font-semibold">{costPct}%</span> <span className="text-slate-400">{formatMoney(totalCost, currency)}</span></div>
                <div><span className="font-semibold">{profitPct}%</span> <span className="text-slate-400">{formatMoney(Math.max(0, grossProfit), currency)}</span></div>
                <div className="text-right"><span className="font-semibold">{remainingPct}%</span> <span className="text-slate-400">{formatMoney(Math.max(0, monthlyPlan - revenueMonth), currency)}</span></div>
              </div>
              <div className="h-3 rounded-full stripe-track overflow-hidden flex gap-0.5 p-0.5 border border-[#E5E7EB]">
                {costPct > 0 && <div className="h-full rounded-full bg-blue-500" style={{ width: `${costPct}%` }} />}
                {profitPct > 0 && <div className="h-full rounded-full bg-orange-400" style={{ width: `${profitPct}%` }} />}
              </div>
              <div className="flex items-center gap-5 mt-3 text-xs text-slate-500">
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500" /> {t.kpi.costPrice}</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-400" /> {lang === 'uk' ? 'Маржа' : 'Margin'}</span>
                <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-slate-200" /> {t.kpi.remaining}</span>
              </div>
            </>
          ) : (
            <>
              <div className="text-3xl font-bold text-slate-900 mb-3">{revPct}% <span className="text-xs font-normal text-slate-500">{lang === 'uk' ? 'виконання плану' : 'plan reached'}</span></div>
              <div className="h-3 rounded-full stripe-track overflow-hidden flex border border-[#E5E7EB]">
                <div className="h-full rounded-full bg-blue-500" style={{ width: `${revPct}%` }} />
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{lang === 'uk' ? 'Сповіщення по залишках' : 'Stock alerts'}</h3>
            <div className="mt-4 space-y-2">
              {lowStock.slice(0, 3).map(p => (
                <div key={p.id} className="flex items-center justify-between text-xs p-2 rounded-lg bg-amber-50/70 border border-amber-100">
                  <span className="font-medium text-slate-800 truncate pr-2">{p.name}</span>
                  <span className="font-bold text-amber-700 shrink-0">{p.stock_qty} {p.unit}</span>
                </div>
              ))}
              {lowStock.length === 0 && <div className="text-xs text-emerald-600 bg-emerald-50 p-3 rounded-lg">{lang === 'uk' ? 'Усі товари в нормі' : 'Stock OK'}</div>}
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
            <button onClick={() => onNavigate('inventory', 'low')} className="text-xs text-amber-700 font-medium hover:underline">{lang === 'uk' ? 'Усі залишки →' : 'View all →'}</button>
            <button onClick={onNewSale} className="text-xs font-medium text-blue-600 hover:underline">{t.newSale}</button>
          </div>
        </div>
      </div>

      {/* Recent orders */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">{lang === 'uk' ? 'Останні продажі' : 'Recent sales'}</h3>
          <button onClick={() => onNavigate('sales', 'all')} className="text-xs font-medium text-blue-600 hover:underline">{t.tabs.allOrders} →</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-xs text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-5 py-2.5 font-medium">№</th>
                <th className="px-5 py-2.5 font-medium">{lang === 'uk' ? 'Клієнт' : 'Customer'}</th>
                <th className="px-5 py-2.5 font-medium">{lang === 'uk' ? 'Дата' : 'Date'}</th>
                <th className="px-5 py-2.5 font-medium">{lang === 'uk' ? 'Статус' : 'Status'}</th>
                <th className="px-5 py-2.5 font-medium text-right">{lang === 'uk' ? 'Сума' : 'Total'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {orders.slice(0, 5).map(o => (
                <tr key={o.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-medium text-slate-900">{o.order_number}</td>
                  <td className="px-5 py-3 text-slate-600">{o.customer_name || (lang === 'uk' ? 'Роздріб' : 'Walk-in')}</td>
                  <td className="px-5 py-3 text-slate-500 text-xs">{formatDate(o.created_at)}</td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium ${o.status === 'completed' || o.status === 'paid' ? 'bg-emerald-50 text-emerald-700' : o.status === 'new' ? 'bg-amber-50 text-amber-700' : o.status === 'cancelled' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'}`}>{t.statuses[o.status]}</span>
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-slate-900">{formatMoney(o.total, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
