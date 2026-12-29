import React, { useState } from 'react';
import { X } from 'lucide-react';

export const STATUS_GROUPS = [
  { id: 'new', label: 'Новий', pillCls: 'bg-sky-50 text-sky-700 border-sky-200/80', dotCls: 'bg-sky-500', subs: [{ id: 'new', label: 'Новий' }] },
  {
    id: 'approval', label: 'Погодження', pillCls: 'bg-amber-50 text-amber-700 border-amber-200/80', dotCls: 'bg-amber-500',
    subs: [
      { id: 'stock_confirmed', label: 'Наявність підтверджено' },
      { id: 'awaiting_reply', label: 'Очікування відповіді' },
      { id: 'awaiting_prepay', label: 'Очікування передоплати' },
    ],
  },
  {
    id: 'production', label: 'Збірка', pillCls: 'bg-slate-100 text-slate-700 border-slate-200', dotCls: 'bg-slate-500',
    subs: [
      { id: 'in_production', label: 'У виробництві' },
      { id: 'assembling', label: 'Збирається' },
      { id: 'ready', label: 'Готово' },
    ],
  },
  {
    id: 'delivery', label: 'Доставка', pillCls: 'bg-indigo-50 text-indigo-700 border-indigo-200/80', dotCls: 'bg-indigo-500',
    subs: [
      { id: 'handed_delivery', label: 'Передано в доставку' },
      { id: 'in_transit', label: 'В дорозі' },
      { id: 'pickup', label: 'Самовивіз' },
    ],
  },
  { id: 'completed', label: 'Виконано', pillCls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80', dotCls: 'bg-emerald-500', subs: [{ id: 'completed', label: 'Виконано' }] },
  {
    id: 'cancelled', label: 'Скасовано', pillCls: 'bg-rose-50 text-rose-700 border-rose-200/80', dotCls: 'bg-rose-500',
    subs: [
      { id: 'cancel_bad_data', label: 'Некоректні дані' },
      { id: 'cancel_no_answer', label: 'Недодзвін' },
      { id: 'cancel_out_stock', label: 'Немає в наявності' },
      { id: 'cancel_other', label: 'Купив в іншому місці' },
      { id: 'cancel_delivery', label: 'Не влаштувала доставка' },
      { id: 'cancel_price', label: 'Не влаштувала ціна' },
    ],
  },
];

interface Props {
  open: boolean;
  selectedSubs: string[];
  counts: Record<string, number>;
  onApply: (subs: string[]) => void;
  onClose: () => void;
}

export const StatusFilterModal: React.FC<Props> = ({ open, selectedSubs, counts, onApply, onClose }) => {
  const [draft, setDraft] = useState<string[]>(selectedSubs);
  if (!open) return null;
  const toggle = (id: string) => setDraft(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/30 flex justify-end" onClick={onClose}>
      <div className="bg-white w-full max-w-md h-full border-l border-[#E5E7EB] shadow-2xl flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Фільтри статусів</h3>
            <p className="text-[11px] text-slate-500">Висувна панель (Linear / Notion стиль)</p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {STATUS_GROUPS.map(g => (
            <div key={g.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <span className={`w-2 h-2 rounded-full ${g.dotCls}`} />{g.label}
                </span>
                <span className="text-[11px] text-slate-400">{counts[g.id] || 0}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {g.subs.map(sub => {
                  const active = draft.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => toggle(sub.id)}
                      className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors ${active ? `${g.pillCls} ring-1 ring-indigo-500` : 'bg-white border-[#E5E7EB] text-slate-600 hover:bg-slate-50'}`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="px-5 py-3.5 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
          <button onClick={() => { setDraft([]); onApply([]); onClose(); }} className="h-9 px-3 rounded-lg border border-[#E5E7EB] text-xs font-medium text-slate-600 hover:bg-slate-50">Скинути все</button>
          <button onClick={() => { onApply(draft); onClose(); }} className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">Застосувати</button>
        </div>
      </div>
    </div>
  );
};
