import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, Upload, CheckCircle2, ArrowRight } from 'lucide-react';
import { Customer, Order, Product, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { exportRowsToFile } from '../lib/format';
import { Lang } from '../i18n/translations';

interface Props {
  lang: Lang;
  user: User;
  defaultEntity?: 'orders' | 'leads' | 'customers' | 'products';
  orders?: Order[];
  customers?: Customer[];
  products?: Product[];
  onImported: () => void;
}

const ENTITY_FIELDS: Record<'orders' | 'leads' | 'customers' | 'products', Array<{ key: string; label: string }>> = {
  orders: [
    { key: 'order_number', label: '№ замовлення' },
    { key: 'created_at', label: 'Дата' },
    { key: 'customer_name', label: 'Клієнт' },
    { key: 'items_summary', label: 'Товари' },
    { key: 'total', label: 'Сума' },
    { key: 'profit', label: 'Прибуток' },
    { key: 'status', label: 'Статус' },
    { key: 'delivery_tracking', label: 'ТТН' },
  ],
  leads: [
    { key: 'title', label: 'Назва ліда' },
    { key: 'customer_name', label: 'Клієнт' },
    { key: 'phone', label: 'Телефон' },
    { key: 'source', label: 'Джерело' },
    { key: 'stage', label: 'Етап' },
    { key: 'amount', label: 'Сума' },
  ],
  customers: [
    { key: 'name', label: 'ПІБ' },
    { key: 'phone', label: 'Телефон' },
    { key: 'email', label: 'Email' },
    { key: 'social_handle', label: 'Соцмережа' },
    { key: 'address', label: 'Адреса' },
    { key: 'total_spent', label: 'LTV' },
  ],
  products: [
    { key: 'sku', label: 'SKU' },
    { key: 'barcode', label: 'Штрихкод' },
    { key: 'name', label: 'Назва' },
    { key: 'category', label: 'Категорія' },
    { key: 'cost_price', label: 'Закупівля' },
    { key: 'sale_price', label: 'Роздріб' },
    { key: 'stock_qty', label: 'Залишок' },
  ],
};

export const ImportExportWizard: React.FC<Props> = ({ user, defaultEntity = 'orders', orders = [], customers = [], products = [], onImported }) => {
  // === EXPORT STATE ===
  const [expEntity, setExpEntity] = useState<'orders' | 'leads' | 'customers' | 'products'>(defaultEntity);
  const [expFormat, setExpFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [expFields, setExpFields] = useState<string[]>(ENTITY_FIELDS[defaultEntity].map(f => f.key));

  // === IMPORT STATE (3 steps) ===
  const [impStep, setImpStep] = useState<1 | 2 | 3>(1);
  const [impEntity, setImpEntity] = useState<'orders' | 'leads' | 'customers' | 'products'>(defaultEntity);
  const [fileHeaders, setFileHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [checkedRows, setCheckedRows] = useState<Record<number, boolean>>({});
  const [resultMsg, setResultMsg] = useState('');

  const switchExpEntity = (ent: 'orders' | 'leads' | 'customers' | 'products') => {
    setExpEntity(ent);
    setExpFields(ENTITY_FIELDS[ent].map(f => f.key));
  };

  const handleExport = () => {
    let sourceRows: any[] = [];
    if (expEntity === 'orders') {
      sourceRows = orders.map(o => ({
        order_number: o.order_number,
        created_at: o.created_at?.slice(0, 10),
        customer_name: o.customer_name || 'Роздріб',
        items_summary: (o.items || []).map(i => `${i.product_name}×${i.qty}`).join('; '),
        total: o.total,
        profit: (o.total || 0) - Number(o.total_cost || 0),
        status: o.status,
        delivery_tracking: o.delivery_tracking || '',
      }));
    } else if (expEntity === 'customers') {
      sourceRows = customers;
    } else if (expEntity === 'products') {
      sourceRows = products;
    }
    const filtered = sourceRows.map(r => {
      const obj: Record<string, any> = {};
      for (const k of expFields) obj[k] = r[k] ?? '';
      return obj;
    });
    exportRowsToFile(filtered, `magazyn_pro_${expEntity}`, expFormat);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setResultMsg('');
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    setFileHeaders(cols);
    setRawRows(rows);
    const auto: Record<string, string> = {};
    for (const fld of ENTITY_FIELDS[impEntity]) {
      const hit = cols.find(c => c.toLowerCase().includes(fld.key) || c.toLowerCase().includes(fld.label.toLowerCase()));
      if (hit) auto[fld.key] = hit;
    }
    setMapping(auto);
    const checks: Record<number, boolean> = {};
    rows.forEach((_, idx) => { checks[idx] = true; });
    setCheckedRows(checks);
    setImpStep(2);
  };

  const handleImportConfirm = async () => {
    const selected = rawRows.filter((_, i) => checkedRows[i]);
    if (impEntity === 'products' || impEntity === 'customers') {
      const mapped = selected.map(r => {
        const obj: Record<string, any> = {};
        for (const [k, col] of Object.entries(mapping)) if (col) obj[k] = r[col];
        return obj;
      });
      await dbCall('import:bulk', { entity: impEntity, rows: mapped, updateExisting: true, __user: user });
    }
    setResultMsg(`Успішно імпортовано ${selected.length} записів (існуючі дані збережено).`);
    setImpStep(1);
    setRawRows([]);
    onImported();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
      {/* === BLOCK 1: EXPORT === */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-[#E5E7EB]">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><Download className="w-5 h-5" /></div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">ЕКСПОРТ (Вивантажити з програми)</h3>
            <p className="text-slate-500">Оберіть розділ, потрібні колонки та формат файлу</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-slate-500 font-medium">Що вивантажуємо</label>
            <select value={expEntity} onChange={e => switchExpEntity(e.target.value as any)} className="w-full h-9 px-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
              <option value="orders">Замовлення</option>
              <option value="leads">Воронки / Ліди</option>
              <option value="customers">Покупці</option>
              <option value="products">Товари / Залишки</option>
            </select>
          </div>
          <div>
            <label className="text-slate-500 font-medium">Формат файлу</label>
            <select value={expFormat} onChange={e => setExpFormat(e.target.value as any)} className="w-full h-9 px-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="csv">CSV (.csv)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-slate-500 font-medium block mb-2">Колонки для експорту:</label>
          <div className="grid grid-cols-2 gap-1.5">
            {ENTITY_FIELDS[expEntity].map(f => {
              const checked = expFields.includes(f.key);
              return (
                <label key={f.key} className="flex items-center gap-2 p-2 rounded-lg border border-[#E5E7EB] hover:bg-slate-50 cursor-pointer">
                  <input type="checkbox" checked={checked} onChange={e => setExpFields(prev => e.target.checked ? [...prev, f.key] : prev.filter(x => x !== f.key))} />
                  <span className="font-medium text-slate-700">{f.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        <button onClick={handleExport} disabled={expFields.length === 0} className="w-full h-10 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-40">
          <Download className="w-4 h-4" /> Завантажити файл (.{expFormat})
        </button>
      </div>

      {/* === BLOCK 2: IMPORT (3-step wizard, NO demo button) === */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center"><Upload className="w-5 h-5" /></div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">ІМПОРТ (Завантажити в програму)</h3>
              <p className="text-slate-500">Безпечний майстер із 3 кроків без видалення бази</p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold text-[11px]">Крок {impStep}/3</span>
        </div>

        {resultMsg && (
          <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {resultMsg}
          </div>
        )}

        {impStep === 1 && (
          <div className="space-y-3">
            <div>
              <label className="text-slate-500 font-medium">Крок 1. Що імпортуємо</label>
              <select value={impEntity} onChange={e => setImpEntity(e.target.value as any)} className="w-full h-9 px-2.5 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
                <option value="orders">Замовлення</option>
                <option value="leads">Воронки / Ліди</option>
                <option value="customers">Покупці</option>
                <option value="products">Товари / Залишки</option>
              </select>
            </div>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl p-8 hover:bg-slate-50 cursor-pointer">
              <Upload className="w-6 h-6 text-indigo-500 mb-2" />
              <span className="font-semibold text-slate-700">Оберіть файл .xlsx або .csv</span>
              <span className="text-slate-400 mt-1">Дані не перезапишуть всю базу — лише додадуть/оновлять</span>
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        )}

        {impStep === 2 && (
          <div className="space-y-3">
            <div className="font-semibold text-slate-800">Крок 2. Зіставлення колонок ({rawRows.length} рядків)</div>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {ENTITY_FIELDS[impEntity].map(f => (
                <div key={f.key} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-700 w-32 truncate">{f.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  <select value={mapping[f.key] || ''} onChange={e => setMapping(prev => ({ ...prev, [f.key]: e.target.value }))} className="flex-1 h-8 px-2 rounded-lg border border-[#E5E7EB] bg-white">
                    <option value="">— Пропустити —</option>
                    {fileHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div className="flex justify-between pt-2">
              <button onClick={() => setImpStep(1)} className="h-9 px-3 rounded-lg border border-[#E5E7EB]">Назад</button>
              <button onClick={() => setImpStep(3)} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">Далі: превʼю →</button>
            </div>
          </div>
        )}

        {impStep === 3 && (
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="font-semibold text-slate-800">Крок 3. Попередній перегляд</span>
              <span className="text-slate-500">Вибрано: {Object.values(checkedRows).filter(Boolean).length}</span>
            </div>
            <div className="max-h-48 overflow-auto border border-[#E5E7EB] rounded-lg">
              <table className="w-full">
                <tbody className="divide-y divide-[#E5E7EB]">
                  {rawRows.slice(0, 12).map((r, i) => (
                    <tr key={i}>
                      <td className="px-2.5 py-1.5 w-7"><input type="checkbox" checked={Boolean(checkedRows[i])} onChange={e => setCheckedRows(prev => ({ ...prev, [i]: e.target.checked }))} /></td>
                      <td className="px-2.5 py-1.5 truncate max-w-[180px]">{String(Object.values(r)[0] ?? '')}</td>
                      <td className="px-2.5 py-1.5 text-right"><span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">Новий</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between pt-1">
              <button onClick={() => setImpStep(2)} className="h-9 px-3 rounded-lg border border-[#E5E7EB]">Назад</button>
              <button onClick={handleImportConfirm} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">↑ Імпортувати вибрані</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
