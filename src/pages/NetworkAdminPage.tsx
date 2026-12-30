import React, { useEffect, useState } from 'react';
import { Activity, Monitor, Package, RefreshCw, ShoppingBag, TrendingUp } from 'lucide-react';
import { fetchAdminNetworkOverview, subscribeServerStatus } from '../lib/serverClient';
import { formatDateTime, formatMoney } from '../lib/format';
import { HelpTip } from '../components/HelpTip';
import ukDict from '../i18n/uk.json';
import enDict from '../i18n/en.json';

interface Props {
  lang: 'uk' | 'en';
  currency: string;
}

export const NetworkAdminPage: React.FC<Props> = ({ lang, currency }) => {
  const am = (lang === 'en' ? enDict : ukDict).adminMonitor;
  const [tab, setTab] = useState<'orders' | 'stock' | 'points' | 'pcs'>('orders');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      setErr('');
      const res = await fetchAdminNetworkOverview();
      setData(res);
    } catch (e: any) {
      setErr(e?.message || 'Server offline');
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

  const onlinePcs = (data?.clients || []).filter((c: any) => c.status === 'online').length;
  const warehouses = data?.warehouses || [{ id: 'main', name: 'Основний склад' }, { id: 'shop', name: 'Магазин' }];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
            <Activity className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-bold text-slate-900">{am.title}</h2>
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

      {err && <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">{err}</div>}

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
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4">
          <div className="text-[11px] text-slate-500 font-medium">{am.kpiPcs}</div>
          <div className="text-xl font-extrabold text-indigo-700 mt-1">{onlinePcs} <span className="text-xs font-normal text-slate-400">/ {(data?.clients || []).length}</span></div>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-[#E5E7EB] text-xs">
        {([
          { id: 'orders', label: am.tabs.orders, icon: <ShoppingBag className="w-3.5 h-3.5" /> },
          { id: 'stock', label: am.tabs.stock, icon: <Package className="w-3.5 h-3.5" /> },
          { id: 'points', label: am.tabs.points, icon: <TrendingUp className="w-3.5 h-3.5" /> },
          { id: 'pcs', label: am.tabs.pcs, icon: <Monitor className="w-3.5 h-3.5" /> },
        ] as const).map(item => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`px-3.5 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 ${tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
          >
            {item.icon} {item.label}
          </button>
        ))}
      </div>

      {/* LIVE ORDERS */}
      {tab === 'orders' && (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5">№</th>
                <th className="px-4 py-2.5">{am.pcUser}</th>
                <th className="px-4 py-2.5">{am.customer}</th>
                <th className="px-4 py-2.5">{am.time}</th>
                <th className="px-4 py-2.5 text-right">{am.total}</th>
                <th className="px-4 py-2.5 text-right">{am.profit}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {(data?.liveOrders || []).map((o: any) => (
                <tr key={o.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-semibold text-indigo-600">{o.order_number}</td>
                  <td className="px-4 py-2.5"><span className="font-medium text-slate-900">{o.user_name || '—'}</span> {o.pc_name && <span className="text-slate-400">· {o.pc_name}</span>}</td>
                  <td className="px-4 py-2.5 text-slate-700">{o.customer_name || 'Роздріб'}</td>
                  <td className="px-4 py-2.5 text-slate-500">{formatDateTime(o.created_at)}</td>
                  <td className="px-4 py-2.5 text-right font-bold">{formatMoney(o.total, currency)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">{formatMoney((o.total || 0) - Number(o.total_cost || 0), currency)}</td>
                </tr>
              ))}
              {(data?.liveOrders || []).length === 0 && <tr><td colSpan={6} className="p-8 text-center text-slate-400">{am.empty}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* CONSOLIDATED STOCK */}
      {tab === 'stock' && (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5">SKU</th>
                <th className="px-4 py-2.5">{am.product}</th>
                {warehouses.map((w: any) => <th key={w.id} className="px-4 py-2.5 text-center">{w.name}</th>)}
                <th className="px-4 py-2.5 text-right">{am.totalStock}</th>
                <th className="px-4 py-2.5 text-right">{am.stockValue}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {(data?.products || []).map((p: any) => {
                const map = data?.warehouseStock?.[p.id] || {};
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-slate-500">{p.sku}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{p.name}</td>
                    {warehouses.map((w: any, idx: number) => (
                      <td key={w.id} className="px-4 py-2.5 text-center font-mono">
                        {map[w.id] !== undefined ? map[w.id] : (idx === 0 ? p.stock_qty : 0)}
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right font-bold text-slate-900">{p.stock_qty} {p.unit}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-indigo-700">{formatMoney(Number(p.stock_qty || 0) * Number(p.sale_price || 0), currency)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* SALES BY POINT / USER TODAY */}
      {tab === 'points' && (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5">{am.pcUser}</th>
                <th className="px-4 py-2.5 text-center">{am.kpiOrders}</th>
                <th className="px-4 py-2.5 text-right">{am.kpiRevenue}</th>
                <th className="px-4 py-2.5 text-right">{am.kpiProfit}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {(data?.todayStats?.byPoint || []).map((row: any) => (
                <tr key={row.label} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{row.label}</td>
                  <td className="px-4 py-3 text-center font-bold">{row.ordersCount}</td>
                  <td className="px-4 py-3 text-right font-bold">{formatMoney(row.revenue, currency)}</td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700">{formatMoney(row.profit, currency)}</td>
                </tr>
              ))}
              {(data?.todayStats?.byPoint || []).length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-400">{am.empty}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {/* CONNECTED PCS */}
      {tab === 'pcs' && (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5">{am.pcUser}</th>
                <th className="px-4 py-2.5">IP</th>
                <th className="px-4 py-2.5">{am.status}</th>
                <th className="px-4 py-2.5">{am.time}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {(data?.clients || []).map((c: any) => (
                <tr key={c.clientId} className="hover:bg-slate-50">
                  <td className="px-4 py-3"><b>{c.userName}</b> · {c.pcName}</td>
                  <td className="px-4 py-3 font-mono text-slate-500">{c.ip}</td>
                  <td className="px-4 py-3">
                    {c.status === 'online'
                      ? <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">● Онлайн</span>
                      : <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-semibold">○ Офлайн</span>}
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">{formatDateTime(c.connectedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
