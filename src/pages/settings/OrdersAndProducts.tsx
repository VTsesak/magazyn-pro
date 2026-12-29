import React, { useState } from 'react';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { Order } from '../../lib/types';
import { DeliveryIcon } from '../../components/Icons';
import { ImportExportWizard } from '../ImportExportWizard';

interface Props {
  tab: 'orders_cfg' | 'products_cfg' | 'delivery';
  settings: Record<string, string>;
  orders: Order[];
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  notify: (msg: string) => void;
}

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void }> = ({ checked, onChange }) => (
  <button type="button" onClick={() => onChange(!checked)} className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ${checked ? 'bg-indigo-600' : 'bg-slate-200'}`}>
    <span className={`w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-all ${checked ? 'left-4' : 'left-0.5'}`} />
  </button>
);

const DEFAULT_ORDER_FIELDS = [
  { id: 'order_number', name: '№ замовлення', desc: 'Унікальний ідентифікатор', view: 'Усі ролі', edit: '—', enabled: true },
  { id: 'source', name: 'Джерело', desc: 'Канал продажу (Магазин, Instagram...)', view: 'Адмін, Менеджер', edit: 'Адміністратор', enabled: true },
  { id: 'created_at', name: 'Час створення', desc: 'Дата і час оформлення', view: 'Усі ролі', edit: '—', enabled: true },
  { id: 'delivery_date', name: 'Дата доставки / відправки', desc: 'Запланована дата', view: 'Усі ролі', edit: 'Адмін, Менеджер', enabled: true },
  { id: 'status', name: 'Статус', desc: 'Поточний етап замовлення', view: 'Усі ролі', edit: 'Усі ролі', enabled: true },
  { id: 'manager', name: 'Менеджер', desc: 'Відповідальний співробітник', view: 'Усі ролі', edit: 'Адміністратор', enabled: true },
  { id: 'customer', name: 'Покупець', desc: 'ПІБ клієнта', view: 'Адмін, Продавець', edit: 'Адмін, Продавець', enabled: true },
  { id: 'phone', name: 'Телефон', desc: 'Контактний номер покупця', view: 'Адмін, Продавець', edit: 'Адмін, Продавець', enabled: true },
  { id: 'address', name: 'Повна адреса', desc: 'Місто, вулиця або № відділення', view: 'Адмін, Продавець, Курʼєр', edit: 'Адмін, Продавець', enabled: true },
  { id: 'delivery_service', name: 'Служба доставки', desc: 'НП, Укрпошта, Meest, Курʼєр', view: 'Усі ролі', edit: 'Адмін, Продавець', enabled: true },
];

const DEFAULT_STATUS_LIST = [
  { id: 'new', group: 'НОВИЙ', name: 'Новий', color: '#0EA5E9', maxDays: 1, enabled: true },
  { id: 'confirmed', group: 'ПОГОДЖЕННЯ', name: 'Наявність підтверджено', color: '#F59E0B', maxDays: 2, enabled: true },
  { id: 'awaiting_prepay', group: 'ПОГОДЖЕННЯ', name: 'Очікування передоплати', color: '#F59E0B', maxDays: 3, enabled: true },
  { id: 'assembling', group: 'ВИРОБНИЦТВО', name: 'Збирається', color: '#6366F1', maxDays: 2, enabled: true },
  { id: 'in_transit', group: 'ДОСТАВКА', name: 'В дорозі', color: '#6366F1', maxDays: 5, enabled: true },
  { id: 'completed', group: 'ВИКОНАНО', name: 'Виконано', color: '#10B981', maxDays: 0, enabled: true },
  { id: 'cancelled', group: 'ВІДМІНЕНО', name: 'Скасовано', color: '#F43F5E', maxDays: 0, enabled: true },
];

const DEFAULT_DELIVERY_CARRIERS = [
  { id: 'pickup', name: 'Самовивіз (Магазин)', operator: 'Локально', autoTrack: false, ttnGen: false, enabled: true },
  { id: 'novaposhta', name: 'Нова Пошта', operator: 'Nova Poshta', autoTrack: false, ttnGen: false, enabled: true },
  { id: 'ukrposhta', name: 'Укрпошта', operator: 'Ukrposhta', autoTrack: false, ttnGen: false, enabled: true },
  { id: 'meest', name: 'Meest Express', operator: 'Meest ПОШТА', autoTrack: false, ttnGen: false, enabled: true },
  { id: 'courier', name: 'Власний курʼєр', operator: 'Локальна доставка', autoTrack: false, ttnGen: false, enabled: true },
];

export const OrdersAndProductsSettings: React.FC<Props> = ({ tab, settings, orders, onSaveSettings, notify }) => {
  const [ordSub, setOrdSub] = useState<'fields' | 'statuses' | 'tags' | 'io' | 'print'>('fields');
  const [prodSub, setProdSub] = useState<'main' | 'stock' | 'statuses' | 'production' | 'suppliers'>('main');
  const [delSub, setDelSub] = useState<'services'>('services');
  const [importRows, setImportRows] = useState<Array<{ order_number: string; customer: string; total: number; status: string; isExisting: boolean; checked: boolean }>>([]);

  const [fields, setFields] = useState<any[]>(() => {
    try { const p = JSON.parse(settings.order_fields_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_ORDER_FIELDS;
  });
  const [statuses, setStatuses] = useState<any[]>(() => {
    try { const p = JSON.parse(settings.order_statuses_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_STATUS_LIST;
  });
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [newStatusName, setNewStatusName] = useState('');
  const [tags, setTags] = useState<Array<{ name: string; color: string }>>(() => {
    try { return JSON.parse(settings.order_tags_json || '[]'); } catch { return [{ name: 'Терміново', color: '#F43F5E' }, { name: 'Подарунок', color: '#6366F1' }]; }
  });
  const [newTag, setNewTag] = useState('');

  const [extraUnits, setExtraUnits] = useState<string[]>(() => {
    try { const p = JSON.parse(settings.extra_units_json || '[]'); if (p.length) return p; } catch {}
    return ['шт', 'кг', 'уп', 'л', 'м'];
  });
  const [newUnit, setNewUnit] = useState('');

  const [warehouses, setWarehouses] = useState<Array<{ id: string; name: string; isDefault: boolean }>>(() => {
    try { const p = JSON.parse(settings.warehouses_json || '[]'); if (p.length) return p; } catch {}
    return [
      { id: 'main', name: 'Основний склад', isDefault: true },
      { id: 'store', name: 'Магазин', isDefault: false },
    ];
  });
  const [newWhName, setNewWhName] = useState('');

  const [prodStatuses, setProdStatuses] = useState<Array<{ id: string; name: string; color: string }>>(() => {
    try { const p = JSON.parse(settings.product_statuses_json || '[]'); if (p.length) return p; } catch {}
    return [
      { id: 'active', name: 'В наявності', color: '#10B981' },
      { id: 'low', name: 'Закінчується', color: '#F59E0B' },
      { id: 'reserved', name: 'В резерві', color: '#6366F1' },
      { id: 'discontinued', name: 'Знято з продажу', color: '#64748B' },
      { id: 'preorder', name: 'Під замовлення', color: '#0EA5E9' },
    ];
  });
  const [newProdStatus, setNewProdStatus] = useState('');
  const [newProdColor, setNewProdColor] = useState('#6366F1');

  const [carriers, setCarriers] = useState<any[]>(() => {
    try { const p = JSON.parse(settings.delivery_carriers_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_DELIVERY_CARRIERS;
  });
  const [newCarrier, setNewCarrier] = useState('');

  if (tab === 'orders_cfg') {
    return (
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Налаштування → Замовлення</h3>
          <div className="flex items-center gap-2">
            <span className="text-slate-500">Використовувати Замовлення</span>
            <Toggle checked={settings.use_orders !== '0'} onChange={v => onSaveSettings({ use_orders: v ? '1' : '0' })} />
          </div>
        </div>
        <div className="flex gap-4 border-b border-[#E5E7EB]">
          {[
            { id: 'fields', label: 'Поля замовлень' },
            { id: 'statuses', label: 'Статуси' },
            { id: 'tags', label: 'Теги' },
            { id: 'io', label: 'Імпорт / Експорт' },
            { id: 'print', label: 'Друк списків' },
          ].map(t => (
            <button key={t.id} onClick={() => setOrdSub(t.id as any)} className={`pb-2.5 font-medium border-b-2 ${ordSub === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>{t.label}</button>
          ))}
        </div>

        {ordSub === 'fields' && (
          <table className="w-full">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-3 py-2">Поле</th>
                <th className="px-3 py-2">Опис</th>
                <th className="px-3 py-2">Перегляд</th>
                <th className="px-3 py-2">Редагування</th>
                <th className="px-3 py-2 text-right">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {fields.map((f, i) => (
                <tr key={f.id}>
                  <td className="px-3 py-2.5 font-medium text-slate-900">{f.name}</td>
                  <td className="px-3 py-2.5 text-slate-500">{f.desc}</td>
                  <td className="px-3 py-2.5 text-indigo-600">{f.view}</td>
                  <td className="px-3 py-2.5 text-slate-600">{f.edit}</td>
                  <td className="px-3 py-2.5 flex justify-end">
                    <Toggle checked={f.enabled} onChange={v => {
                      const next = fields.map((x, idx) => idx === i ? { ...x, enabled: v } : x);
                      setFields(next); onSaveSettings({ order_fields_json: JSON.stringify(next) });
                    }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {ordSub === 'statuses' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input value={newStatusName} onChange={e => setNewStatusName(e.target.value)} placeholder="Назва нового статусу..." className="h-9 px-3 rounded-lg border border-[#E5E7EB] flex-1 max-w-xs" />
              <button onClick={() => {
                if (!newStatusName.trim()) return;
                const next = [...statuses, { id: `st_${Date.now()}`, group: 'ПОГОДЖЕННЯ', name: newStatusName.trim(), color: '#6366F1', maxDays: 2, enabled: true }];
                setStatuses(next); onSaveSettings({ order_statuses_json: JSON.stringify(next) }); setNewStatusName(''); notify('Статус додано');
              }} className="h-9 px-3.5 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Додати статус</button>
            </div>
            <table className="w-full">
              <thead>
                <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                  <th className="px-3 py-2 w-8"></th>
                  <th className="px-3 py-2">Група</th>
                  <th className="px-3 py-2">Назва</th>
                  <th className="px-3 py-2 text-center">Замовлень</th>
                  <th className="px-3 py-2 text-center">Макс. днів</th>
                  <th className="px-3 py-2">Статус</th>
                  <th className="px-3 py-2 text-right">Дії</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {statuses.map((s, idx) => (
                  <tr
                    key={s.id}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={e => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx === null || dragIdx === idx) return;
                      const next = [...statuses]; const [m] = next.splice(dragIdx, 1); next.splice(idx, 0, m);
                      setStatuses(next); setDragIdx(null); onSaveSettings({ order_statuses_json: JSON.stringify(next) });
                    }}
                    className="hover:bg-slate-50 cursor-move"
                  >
                    <td className="px-3 py-2.5 text-slate-400"><GripVertical className="w-4 h-4" /></td>
                    <td className="px-3 py-2.5"><span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">{s.group}</span></td>
                    <td className="px-3 py-2.5 flex items-center gap-2 font-medium"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />{s.name}</td>
                    <td className="px-3 py-2.5 text-center font-semibold">{orders.filter(o => o.status === s.id).length}</td>
                    <td className="px-3 py-2.5 text-center">{s.maxDays || '—'}</td>
                    <td className="px-3 py-2.5"><Toggle checked={s.enabled} onChange={v => {
                      const next = statuses.map((x, i) => i === idx ? { ...x, enabled: v } : x);
                      setStatuses(next); onSaveSettings({ order_statuses_json: JSON.stringify(next) });
                    }} /></td>
                    <td className="px-3 py-2.5 text-right"><button onClick={() => {
                      const next = statuses.filter((_, i) => i !== idx);
                      setStatuses(next); onSaveSettings({ order_statuses_json: JSON.stringify(next) });
                    }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {ordSub === 'tags' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input value={newTag} onChange={e => setNewTag(e.target.value)} placeholder="Новий тег..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
              <button onClick={() => {
                if (!newTag.trim()) return;
                const next = [...tags, { name: newTag.trim(), color: '#6366F1' }];
                setTags(next); onSaveSettings({ order_tags_json: JSON.stringify(next) }); setNewTag('');
              }} className="h-9 px-3.5 rounded-lg bg-indigo-600 text-white font-semibold">+ Додати</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map((tg, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-medium">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tg.color }} />{tg.name}
                  <button onClick={() => { const next = tags.filter((_, idx) => idx !== i); setTags(next); onSaveSettings({ order_tags_json: JSON.stringify(next) }); }} className="text-slate-400 hover:text-rose-500 ml-1">×</button>
                </span>
              ))}
            </div>
          </div>
        )}
        {ordSub === 'io' && (
          <ImportExportWizard lang="uk" user={{ id: 0, name: 'Admin', role: 'admin', avatar_color: '#2563EB' }} defaultEntity="orders" orders={orders} onImported={() => notify('Імпорт завершено')} />
        )}
        {ordSub === 'print' && <div className="py-6 text-slate-500">Друк списків доступний у форматі A4.</div>}
      </div>
    );
  }

  if (tab === 'products_cfg') {
    return (
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-5 text-xs">
        <h3 className="text-sm font-semibold text-slate-900">Налаштування → Товари</h3>
        <div className="flex flex-wrap gap-4 border-b border-[#E5E7EB]">
          {[
            { id: 'main', label: 'Основні' },
            { id: 'stock', label: 'Склад' },
            { id: 'statuses', label: 'Статуси товарів' },
            { id: 'suppliers', label: 'Постачальники' },
          ].map(t => (
            <button key={t.id} onClick={() => setProdSub(t.id as any)} className={`pb-2.5 font-medium border-b-2 ${prodSub === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>{t.label}</button>
          ))}
        </div>

        {prodSub === 'main' && (
          <>
            <div className="space-y-3">
              <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]">
                <div><div className="font-semibold text-slate-800">Авто-створення товарів</div><div className="text-slate-500">Створювати позиції автоматично під час імпорту замовлень</div></div>
                <Toggle checked={settings.prod_auto_create === '1'} onChange={v => onSaveSettings({ prod_auto_create: v ? '1' : '0' })} />
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]">
                <div><div className="font-semibold text-slate-800">Редагування товару в замовленні</div><div className="text-slate-500">Дозволити зміну назви/ціни всередині чека</div></div>
                <Toggle checked={settings.prod_edit_in_order !== '0'} onChange={v => onSaveSettings({ prod_edit_in_order: v ? '1' : '0' })} />
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#E5E7EB]">
                <div><div className="font-semibold text-slate-800">Використовувати штрихкоди</div><div className="text-slate-500">Вмикає поле штрихкоду та сканер у Переоблік Pro</div></div>
                <Toggle checked={settings.prod_use_barcodes !== '0'} onChange={v => onSaveSettings({ prod_use_barcodes: v ? '1' : '0' })} />
              </div>
            </div>
            <div className="space-y-2">
              <div className="font-semibold text-slate-800">Додаткові одиниці виміру</div>
              <div className="flex flex-wrap gap-1.5">{extraUnits.map(u => <span key={u} className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">{u}</span>)}</div>
              <div className="flex gap-2">
                <input value={newUnit} onChange={e => setNewUnit(e.target.value)} placeholder="Напр. пар, кор..." className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] w-36" />
                <button onClick={() => { if (!newUnit.trim()) return; const next = [...extraUnits, newUnit.trim()]; setExtraUnits(next); onSaveSettings({ extra_units_json: JSON.stringify(next) }); setNewUnit(''); }} className="h-8 px-3 rounded-lg bg-slate-900 text-white font-medium">+ Додати</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 max-w-md pt-2 border-t border-[#E5E7EB]">
              <div>
                <label className="text-slate-500">Одиниця ваги</label>
                <select value={settings.ship_weight_unit || 'g'} onChange={e => onSaveSettings({ ship_weight_unit: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"><option value="g">Грам (г)</option><option value="kg">Кілограм (кг)</option></select>
              </div>
              <div>
                <label className="text-slate-500">Одиниця розміру</label>
                <select value={settings.ship_size_unit || 'cm'} onChange={e => onSaveSettings({ ship_size_unit: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"><option value="cm">Сантиметр (см)</option><option value="mm">Міліметр (мм)</option></select>
              </div>
            </div>
          </>
        )}

        {prodSub === 'stock' && (
          <div className="space-y-3">
            <table className="w-full">
              <thead><tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]"><th className="px-4 py-2">Назва складу / точки</th><th className="px-4 py-2 text-center">За замовчуванням</th><th className="px-4 py-2 text-right">Дії</th></tr></thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {warehouses.map((w, i) => (
                  <tr key={w.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{w.name}</td>
                    <td className="px-4 py-2.5 text-center">
                      <button onClick={() => {
                        const next = warehouses.map((x, idx) => ({ ...x, isDefault: idx === i }));
                        setWarehouses(next); onSaveSettings({ warehouses_json: JSON.stringify(next) }); notify(`Основний склад: ${w.name}`);
                      }} className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${w.isDefault ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}>
                        {w.isDefault ? 'Основний' : 'Обрати'}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-right">{warehouses.length > 1 && <button onClick={() => { const next = warehouses.filter((_, idx) => idx !== i); setWarehouses(next); onSaveSettings({ warehouses_json: JSON.stringify(next) }); }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-2">
              <input value={newWhName} onChange={e => setNewWhName(e.target.value)} placeholder="Назва нового складу..." className="h-9 px-3 rounded-lg border border-[#E5E7EB] w-64" />
              <button onClick={() => { if (!newWhName.trim()) return; const next = [...warehouses, { id: `wh_${Date.now()}`, name: newWhName.trim(), isDefault: false }]; setWarehouses(next); onSaveSettings({ warehouses_json: JSON.stringify(next) }); setNewWhName(''); notify('Склад додано'); }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">+ Додати склад</button>
            </div>
          </div>
        )}

        {prodSub === 'statuses' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {prodStatuses.map((st, i) => (
                <div key={st.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#E5E7EB] bg-[#F9FAFB]">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: st.color }} />
                  <span className="font-medium text-slate-800">{st.name}</span>
                  <button onClick={() => { const next = prodStatuses.filter((_, idx) => idx !== i); setProdStatuses(next); onSaveSettings({ product_statuses_json: JSON.stringify(next) }); }} className="text-slate-400 hover:text-rose-500">×</button>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-2">
              <input type="color" value={newProdColor} onChange={e => setNewProdColor(e.target.value)} className="w-9 h-9 rounded border border-[#E5E7EB]" />
              <input value={newProdStatus} onChange={e => setNewProdStatus(e.target.value)} placeholder="Новий статус товару..." className="h-9 px-3 rounded-lg border border-[#E5E7EB] w-56" />
              <button onClick={() => { if (!newProdStatus.trim()) return; const next = [...prodStatuses, { id: `ps_${Date.now()}`, name: newProdStatus.trim(), color: newProdColor }]; setProdStatuses(next); onSaveSettings({ product_statuses_json: JSON.stringify(next) }); setNewProdStatus(''); notify('Статус додано'); }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">+ Додати статус</button>
            </div>
          </div>
        )}

        {prodSub === 'suppliers' && (
          <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] text-slate-600">
            Управління базою постачальників, балансом боргів і прибутковими накладними виконується в розділі <b>Постачальники</b> лівого меню.
          </div>
        )}
      </div>
    );
  }

  // === DELIVERY (Доставка з локальними оригінальними логотипами) ===
  return (
    <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">Налаштування → Доставка</h3>
      </div>
      <div className="flex gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => setDelSub('services')} className="pb-2.5 font-medium border-b-2 border-indigo-600 text-indigo-700">Служби доставки</button>
      </div>
      <table className="w-full">
        <thead>
          <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
            <th className="px-4 py-2.5 font-medium">Назва</th>
            <th className="px-4 py-2.5 font-medium">Поштовий оператор</th>
            <th className="px-4 py-2.5 font-medium">Трекінг / ТТН</th>
            <th className="px-4 py-2.5 font-medium">Статус</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E7EB]">
          {carriers.map((c, idx) => (
            <tr key={c.id}>
              <td className="px-4 py-3 font-semibold text-slate-900 flex items-center gap-2.5">
                <DeliveryIcon id={c.id} className="w-6 h-6" />
                {c.name}
              </td>
              <td className="px-4 py-3 text-slate-500">{c.operator}</td>
              <td className="px-4 py-3 text-slate-400">Офлайн-режим (вручну)</td>
              <td className="px-4 py-3"><Toggle checked={c.enabled} onChange={v => {
                const next = carriers.map((x, i) => i === idx ? { ...x, enabled: v } : x);
                setCarriers(next); onSaveSettings({ delivery_carriers_json: JSON.stringify(next) });
              }} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex gap-2 pt-2">
        <input value={newCarrier} onChange={e => setNewCarrier(e.target.value)} placeholder="Назва власної служби доставки..." className="h-9 px-3 rounded-lg border border-[#E5E7EB] w-64" />
        <button onClick={() => {
          if (!newCarrier.trim()) return;
          const next = [...carriers, { id: 'courier', name: newCarrier.trim(), operator: 'Локально', autoTrack: false, ttnGen: false, enabled: true }];
          setCarriers(next); onSaveSettings({ delivery_carriers_json: JSON.stringify(next) }); setNewCarrier(''); notify('Службу додано');
        }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">+ Додати службу доставки</button>
      </div>
    </div>
  );
};
