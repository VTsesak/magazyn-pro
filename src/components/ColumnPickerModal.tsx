import React, { useState } from 'react';
import { GripVertical, X } from 'lucide-react';

export interface ColumnConfig {
  id: string;
  label: string;
  visible: boolean;
}

export const DEFAULT_ORDER_COLUMNS: ColumnConfig[] = [
  { id: 'order_number', label: '№ замовлення', visible: true },
  { id: 'source', label: 'Джерело', visible: true },
  { id: 'created_at', label: 'Час створення', visible: true },
  { id: 'delivery_date', label: 'Дата доставки / відправки', visible: false },
  { id: 'status', label: 'Статус', visible: true },
  { id: 'manager', label: 'Менеджер', visible: true },
  { id: 'customer', label: 'Покупець', visible: true },
  { id: 'delivery_service', label: 'Служба доставки', visible: true },
  { id: 'tracking', label: 'Трекінг код', visible: true },
  { id: 'delivery_status', label: 'Статус доставки', visible: false },
  { id: 'items', label: 'Товари', visible: true },
  { id: 'total', label: 'Сума / Оплата', visible: true },
];

interface Props {
  open: boolean;
  columns: ColumnConfig[];
  onSave: (cols: ColumnConfig[]) => void;
  onClose: () => void;
}

export const ColumnPickerModal: React.FC<Props> = ({ open, columns, onSave, onClose }) => {
  const [draft, setDraft] = useState<ColumnConfig[]>(columns);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  if (!open) return null;

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const next = [...draft];
    const [moved] = next.splice(dragIdx, 1);
    next.splice(targetIdx, 0, moved);
    setDraft(next);
    setDragIdx(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-sm shadow-xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Обрати стовпчики</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#E5E7EB]">
          {draft.map((col, idx) => (
            <div
              key={col.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => handleDrop(idx)}
              className={`px-4 py-2.5 flex items-center justify-between cursor-move hover:bg-slate-50 ${dragIdx === idx ? 'bg-blue-50' : ''}`}
            >
              <span className="flex items-center gap-2.5 text-xs font-medium text-slate-800">
                <GripVertical className="w-4 h-4 text-slate-400" />
                {col.label}
              </span>
              <button
                type="button"
                onClick={() => setDraft(prev => prev.map((c, i) => (i === idx ? { ...c, visible: !c.visible } : c)))}
                className={`w-9 h-5 rounded-full transition-colors relative ${col.visible ? 'bg-blue-500' : 'bg-slate-200'}`}
              >
                <span className={`w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-all ${col.visible ? 'left-4' : 'left-0.5'}`} />
              </button>
            </div>
          ))}
        </div>
        <div className="px-5 py-3 border-t border-[#E5E7EB] flex justify-end gap-2">
          <button onClick={onClose} className="h-9 px-3.5 rounded-lg border border-[#E5E7EB] text-xs font-medium text-slate-700 hover:bg-slate-50">Закрити</button>
          <button onClick={() => { onSave(draft); onClose(); }} className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium">Зберегти</button>
        </div>
      </div>
    </div>
  );
};
