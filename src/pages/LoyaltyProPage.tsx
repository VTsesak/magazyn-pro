import React, { useEffect, useState } from 'react';
import { Award, Plus, Minus, Settings2, History, Crown } from 'lucide-react';
import { Customer, LoyaltyTransaction, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { formatDateTime, formatMoney } from '../lib/format';
import { Lang } from '../i18n/translations';

interface Props {
  lang: Lang;
  user: User;
  currency: string;
  customers: Customer[];
  settings: Record<string, string>;
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  onRefresh: () => void;
}

export const LoyaltyProPage: React.FC<Props> = ({ lang, user, currency, customers, settings, onSaveSettings, onRefresh }) => {
  const [txs, setTxs] = useState<LoyaltyTransaction[]>([]);
  const [tab, setTab] = useState<'cards' | 'history' | 'rules'>('cards');
  const [adjCustomerId, setAdjCustomerId] = useState<number>(customers[0]?.id || 0);
  const [adjPoints, setAdjPoints] = useState<number>(50);
  const [adjDesc, setAdjDesc] = useState('');
  const [cashbackPct, setCashbackPct] = useState(settings.loyalty_cashback_pct || '5');
  const [pointVal, setPointVal] = useState(settings.loyalty_point_value || '1');
  const [activationDays, setActivationDays] = useState(settings.loyalty_activation_days || '0');

  const loadTxs = async () => {
    setTxs((await dbCall('loyalty:list')) || []);
  };

  useEffect(() => {
    loadTxs();
  }, []);

  const totalPoints = customers.reduce((s, c) => s + Number(c.loyalty_points || 0), 0);
  const vipCount = customers.filter(c => c.is_vip === 1).length;

  const adjust = async (sign: 1 | -1) => {
    if (!adjCustomerId || !adjPoints) return;
    await dbCall('loyalty:adjust', {
      customer_id: adjCustomerId,
      points: sign * Math.abs(adjPoints),
      description: adjDesc.trim() || (sign > 0 ? 'Ручне нарахування бонусів' : 'Ручне списання бонусів'),
      __user: user,
    });
    setAdjDesc('');
    await loadTxs();
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {/* Header KPI strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center"><Award className="w-5 h-5" /></div>
          <div>
            <div className="text-xs text-slate-500">{lang === 'uk' ? 'Активних бонусів у клієнтів' : 'Active bonus points'}</div>
            <div className="text-2xl font-bold text-slate-900">{totalPoints} <span className="text-xs font-normal text-slate-400">бал.</span></div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center"><Crown className="w-5 h-5" /></div>
          <div>
            <div className="text-xs text-slate-500">{lang === 'uk' ? 'VIP-клієнти' : 'VIP customers'}</div>
            <div className="text-2xl font-bold text-slate-900">{vipCount}</div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center"><Settings2 className="w-5 h-5" /></div>
          <div>
            <div className="text-xs text-slate-500">{lang === 'uk' ? 'Кешбек за замовчуванням' : 'Default cashback'}</div>
            <div className="text-2xl font-bold text-emerald-600">{settings.loyalty_cashback_pct || 5}%</div>
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2">
        <button onClick={() => setTab('cards')} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${tab === 'cards' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
          {lang === 'uk' ? 'Картки клієнтів' : 'Customer cards'}
        </button>
        <button onClick={() => setTab('history')} className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${tab === 'history' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
          <History className="w-3.5 h-3.5" /> {lang === 'uk' ? 'Історія нарахувань' : 'History'} ({txs.length})
        </button>
        {user.role === 'admin' && (
          <button onClick={() => setTab('rules')} className={`px-3 py-1.5 rounded-lg text-xs font-medium ${tab === 'rules' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            {lang === 'uk' ? 'Правила програми' : 'Rules'}
          </button>
        )}
      </div>

      {tab === 'cards' && (
        <div className="space-y-4">
          {user.role === 'admin' && (
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 flex flex-wrap items-center gap-2 text-xs">
              <select value={adjCustomerId} onChange={e => setAdjCustomerId(Number(e.target.value))} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
                {customers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.loyalty_points || 0} бал.)</option>)}
              </select>
              <input type="number" min={1} value={adjPoints} onChange={e => setAdjPoints(Number(e.target.value))} className="h-9 px-3 rounded-lg border border-[#E5E7EB] w-24" />
              <input value={adjDesc} onChange={e => setAdjDesc(e.target.value)} placeholder={lang === 'uk' ? 'Коментар...' : 'Note...'} className="h-9 px-3 rounded-lg border border-[#E5E7EB] flex-1 min-w-[160px]" />
              <button onClick={() => adjust(1)} className="h-9 px-3 rounded-lg bg-emerald-600 text-white font-medium flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Нарахувати</button>
              <button onClick={() => adjust(-1)} className="h-9 px-3 rounded-lg bg-red-600 text-white font-medium flex items-center gap-1"><Minus className="w-3.5 h-3.5" /> Списати</button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {customers.map(c => (
              <div key={c.id} className="bg-white rounded-xl border border-[#E5E7EB] p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      {c.name}
                      {c.is_vip === 1 && <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">VIP</span>}
                    </div>
                    <div className="text-xs text-slate-500">{c.phone}</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">{c.loyalty_points || 0} бал.</span>
                </div>
                <div className="pt-2 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-slate-500">
                  <span>{lang === 'uk' ? 'Знижка картки:' : 'Discount:'} <b className="text-slate-800">{c.loyalty_discount_pct || 0}%</b></span>
                  <span>LTV: <b className="text-emerald-700">{formatMoney(c.total_spent, currency)}</b></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Дата' : 'Date'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Клієнт' : 'Customer'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Чек' : 'Order'}</th>
                <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Опис' : 'Description'}</th>
                <th className="px-4 py-2.5 font-medium text-right">{lang === 'uk' ? 'Бали' : 'Points'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {txs.map(tx => (
                <tr key={tx.id}>
                  <td className="px-4 py-2.5 text-slate-500">{formatDateTime(tx.created_at)}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{tx.customer_name}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{tx.order_number || '—'}</td>
                  <td className="px-4 py-2.5 text-slate-600">{tx.description}</td>
                  <td className={`px-4 py-2.5 text-right font-bold ${tx.points >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {tx.points >= 0 ? `+${tx.points}` : tx.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'rules' && user.role === 'admin' && (
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 max-w-lg space-y-4 text-xs">
          <h3 className="text-sm font-semibold text-slate-900">{lang === 'uk' ? 'Правила нарахування Лояльність PRO' : 'Loyalty PRO rules'}</h3>
          <div>
            <label className="text-slate-500">{lang === 'uk' ? 'Кешбек від суми покупки (%)' : 'Cashback (%)'}</label>
            <input type="number" value={cashbackPct} onChange={e => setCashbackPct(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
          </div>
          <div>
            <label className="text-slate-500">{lang === 'uk' ? 'Вартість 1 балу (грн)' : 'Value of 1 point'}</label>
            <input type="number" value={pointVal} onChange={e => setPointVal(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
          </div>
          <div>
            <label className="text-slate-500">{lang === 'uk' ? 'Строк активації балів (днів, 0 = одразу)' : 'Activation delay (days)'}</label>
            <input type="number" value={activationDays} onChange={e => setActivationDays(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
          </div>
          <button
            onClick={() => onSaveSettings({ loyalty_cashback_pct: cashbackPct, loyalty_point_value: pointVal, loyalty_activation_days: activationDays })}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium"
          >
            {lang === 'uk' ? 'Зберегти правила' : 'Save rules'}
          </button>
        </div>
      )}
    </div>
  );
};
