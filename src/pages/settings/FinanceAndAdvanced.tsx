import React, { useState } from 'react';
import { Check, Plus, Trash2, Printer, Award, Bell } from 'lucide-react';
import { renderPayIconById } from '../../components/Icons';

interface Props {
  tab: 'finance' | 'advanced';
  settings: Record<string, string>;
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  onOpenPrinting: () => void;
  onOpenLoyalty: () => void;
  notify: (msg: string) => void;
}

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void }> = ({ checked, onChange }) => (
  <button type="button" onClick={() => onChange(!checked)} className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ${checked ? 'bg-indigo-600' : 'bg-slate-200'}`}>
    <span className={`w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-all ${checked ? 'left-4' : 'left-0.5'}`} />
  </button>
);

const DEFAULT_PAY_TYPES = [
  { id: 'cash', name: 'Готівка', isDefault: true, enabled: true },
  { id: 'card', name: 'Банківська картка', isDefault: false, enabled: true },
  { id: 'iban', name: 'Оплата на рахунок ФОП (IBAN)', isDefault: false, enabled: true },
  { id: 'credit', name: 'Кредит / Оплата частинами', isDefault: false, enabled: true },
  { id: 'certificate', name: 'Подарунковий сертифікат', isDefault: false, enabled: true },
  { id: 'other', name: 'Інше', isDefault: false, enabled: true },
];

const DEFAULT_EXPENSE_TYPES = [
  { id: 'e1', name: 'Бонус співробітнику', forOrders: true, enabled: true },
  { id: 'e2', name: 'Доставка курʼєром', forOrders: true, enabled: true },
  { id: 'e3', name: 'Доставка поштовою службою', forOrders: true, enabled: true },
  { id: 'e4', name: 'Забір товару від постачальника', forOrders: true, enabled: true },
  { id: 'e5', name: 'Зарплата', forOrders: false, enabled: true },
  { id: 'e6', name: 'Компенсація клієнту', forOrders: true, enabled: true },
  { id: 'e7', name: 'Комісія маркетплейсу', forOrders: true, enabled: true },
  { id: 'e8', name: 'Комісія платіжної системи', forOrders: true, enabled: true },
  { id: 'e9', name: 'Оренда офісу / магазину', forOrders: false, enabled: true },
  { id: 'e10', name: 'Упаковка', forOrders: true, enabled: true },
];

const DEFAULT_ACCOUNTS = [
  { id: 'a1', name: 'Каса готівки (Магазин)', type: 'Каса готівки', currency: 'UAH', enabled: true },
  { id: 'a2', name: 'Термінал (Картка)', type: 'Картка', currency: 'UAH', enabled: true },
  { id: 'a3', name: 'Рахунок ФОП (IBAN)', type: 'Рахунок ФОП', currency: 'UAH', enabled: true },
];

const DEFAULT_CURRENCIES = [
  { code: 'UAH', name: 'Українська гривня', symbol: '₴', rate: 1, isDefault: true },
  { code: 'USD', name: 'Долар США', symbol: '$', rate: 41.5, isDefault: false },
  { code: 'EUR', name: 'Євро', symbol: '€', rate: 44.2, isDefault: false },
];

export const FinanceAndAdvancedSettings: React.FC<Props> = ({ tab, settings, onSaveSettings, onOpenPrinting, onOpenLoyalty, notify }) => {
  const [finSub, setFinSub] = useState<'pay' | 'exp' | 'acc' | 'cur'>('pay');
  const [advSub, setAdvSub] = useState<'fields' | 'docs' | 'loyalty' | 'alerts'>('fields');

  const [payTypes, setPayTypes] = useState<any[]>(() => {
    try { const p = JSON.parse(settings.fin_pay_types_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_PAY_TYPES;
  });
  const [newPay, setNewPay] = useState('');

  const [expTypes, setExpTypes] = useState<any[]>(() => {
    try { const p = JSON.parse(settings.fin_exp_types_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_EXPENSE_TYPES;
  });
  const [newExp, setNewExp] = useState('');

  const [accounts, setAccounts] = useState<any[]>(() => {
    try { const p = JSON.parse(settings.fin_accounts_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_ACCOUNTS;
  });
  const [newAcc, setNewAcc] = useState('');

  const [currencies, setCurrencies] = useState<any[]>(() => {
    try { const p = JSON.parse(settings.fin_currencies_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_CURRENCIES;
  });

  const [customFields, setCustomFields] = useState<any[]>(() => {
    try { return JSON.parse(settings.custom_fields_json || '[]'); } catch { return []; }
  });
  const [cfName, setCfName] = useState('');
  const [cfType, setCfType] = useState('Текст');
  const [cfEntity, setCfEntity] = useState('Замовлення');
  const DEFAULT_HTML_TPL = `<div style="font-family:Inter,sans-serif;padding:12px;font-size:12px">
  <h2 style="margin:0 0 4px;text-align:center">{{shop_name}}</h2>
  <div style="text-align:center;color:#64748b;margin-bottom:10px">Чек {{order_number}} · {{order_date}}</div>
  <hr style="border:none;border-top:1px dashed #cbd5e1;margin:8px 0"/>
  <div><b>Покупець:</b> {{customer_name}} ({{customer_phone}})</div>
  <div><b>Доставка:</b> {{delivery_info}}</div>
  <div style="margin:10px 0">{{items_table}}</div>
  <div style="display:flex;justify-content:space-between;font-weight:700;font-size:14px">
    <span>РАЗОМ:</span><span>{{total}}</span>
  </div>
  <div style="margin-top:6px;color:#475569">Статус: {{payment_status}}</div>
</div>`;
  const [tplName, setTplName] = useState('Мій чек 58мм');
  const [tplHtml, setTplHtml] = useState(settings.custom_doc_html || DEFAULT_HTML_TPL);
  const PLACEHOLDERS = ['{{shop_name}}', '{{shop_logo}}', '{{order_number}}', '{{order_date}}', '{{customer_name}}', '{{customer_phone}}', '{{recipient_name}}', '{{delivery_info}}', '{{items_table}}', '{{subtotal}}', '{{discount}}', '{{total}}', '{{payment_status}}'];
  const renderedTplPreview = tplHtml
    .replaceAll('{{shop_name}}', settings.store_name || 'Магазин Pro')
    .replaceAll('{{shop_logo}}', '<div style="width:28px;height:28px;border-radius:6px;background:#2563EB;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:800">MP</div>')
    .replaceAll('{{order_number}}', 'ORD-2026-002')
    .replaceAll('{{order_date}}', new Date().toLocaleDateString('uk-UA'))
    .replaceAll('{{customer_name}}', 'Ірина Мельник')
    .replaceAll('{{customer_phone}}', '+380 67 987 65 43')
    .replaceAll('{{recipient_name}}', 'Ірина Мельник')
    .replaceAll('{{delivery_info}}', 'Нова Пошта · м. Львів, НП №14')
    .replaceAll('{{items_table}}', '<div style="display:flex;justify-content:space-between"><span>Навушники TWS Pro × 1</span><b>1 290 ₴</b></div>')
    .replaceAll('{{subtotal}}', '1 290 ₴')
    .replaceAll('{{discount}}', '−50 ₴')
    .replaceAll('{{total}}', '1 240 ₴')
    .replaceAll('{{payment_status}}', 'Часткова оплата');

  if (tab === 'finance') {
    return (
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-4 text-xs">
        <h3 className="text-sm font-semibold text-slate-900">Налаштування → Фінанси</h3>
        <div className="flex flex-wrap gap-4 border-b border-[#E5E7EB]">
          {[
            { id: 'pay', label: 'Типи оплати' },
            { id: 'exp', label: 'Типи витрат' },
            { id: 'acc', label: 'Рахунки' },
            { id: 'cur', label: 'Валюти' },
          ].map(t => (
            <button key={t.id} onClick={() => setFinSub(t.id as any)} className={`pb-2.5 font-medium border-b-2 ${finSub === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>{t.label}</button>
          ))}
        </div>

        {finSub === 'pay' && (
          <div className="space-y-3">
            <table className="w-full">
              <thead><tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]"><th className="px-4 py-2">Назва</th><th className="px-4 py-2 text-center">За замовчуванням</th><th className="px-4 py-2">Статус</th><th className="px-4 py-2 text-right">Дії</th></tr></thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {payTypes.map((p, i) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-medium flex items-center gap-2">{renderPayIconById(p.id, 'w-4 h-4')}{p.name}</td>
                    <td className="px-4 py-2.5 text-center">
                      <button onClick={() => {
                        const next = payTypes.map((x, idx) => ({ ...x, isDefault: idx === i }));
                        setPayTypes(next); onSaveSettings({ fin_pay_types_json: JSON.stringify(next) });
                      }} className={`w-6 h-6 rounded-full inline-flex items-center justify-center ${p.isDefault ? 'bg-indigo-50 text-indigo-600' : 'text-slate-200 hover:text-slate-400'}`}><Check className="w-4 h-4" /></button>
                    </td>
                    <td className="px-4 py-2.5"><Toggle checked={p.enabled} onChange={v => {
                      const next = payTypes.map((x, idx) => idx === i ? { ...x, enabled: v } : x);
                      setPayTypes(next); onSaveSettings({ fin_pay_types_json: JSON.stringify(next) });
                    }} /></td>
                    <td className="px-4 py-2.5 text-right">{!p.isDefault && <button onClick={() => {
                      const next = payTypes.filter((_, idx) => idx !== i);
                      setPayTypes(next); onSaveSettings({ fin_pay_types_json: JSON.stringify(next) });
                    }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-2">
              <input value={newPay} onChange={e => setNewPay(e.target.value)} placeholder="Новий тип оплати..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
              <button onClick={() => {
                if (!newPay.trim()) return;
                const next = [...payTypes, { id: `pay_${Date.now()}`, name: newPay.trim(), isDefault: false, enabled: true }];
                setPayTypes(next); onSaveSettings({ fin_pay_types_json: JSON.stringify(next) }); setNewPay(''); notify('Тип оплати додано');
              }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">+ Додати тип оплати</button>
            </div>
          </div>
        )}

        {finSub === 'exp' && (
          <div className="space-y-3">
            <table className="w-full">
              <thead><tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]"><th className="px-4 py-2">Назва</th><th className="px-4 py-2">Для замовлень</th><th className="px-4 py-2">Статус</th><th className="px-4 py-2 text-right">Дії</th></tr></thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {expTypes.map((e, i) => (
                  <tr key={e.id}>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{e.name}</td>
                    <td className="px-4 py-2.5"><Toggle checked={e.forOrders} onChange={v => {
                      const next = expTypes.map((x, idx) => idx === i ? { ...x, forOrders: v } : x);
                      setExpTypes(next); onSaveSettings({ fin_exp_types_json: JSON.stringify(next) });
                    }} /></td>
                    <td className="px-4 py-2.5"><Toggle checked={e.enabled} onChange={v => {
                      const next = expTypes.map((x, idx) => idx === i ? { ...x, enabled: v } : x);
                      setExpTypes(next); onSaveSettings({ fin_exp_types_json: JSON.stringify(next) });
                    }} /></td>
                    <td className="px-4 py-2.5 text-right"><button onClick={() => {
                      const next = expTypes.filter((_, idx) => idx !== i);
                      setExpTypes(next); onSaveSettings({ fin_exp_types_json: JSON.stringify(next) });
                    }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-2">
              <input value={newExp} onChange={e => setNewExp(e.target.value)} placeholder="Новий тип витрат..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
              <button onClick={() => {
                if (!newExp.trim()) return;
                const next = [...expTypes, { id: `exp_${Date.now()}`, name: newExp.trim(), forOrders: false, enabled: true }];
                setExpTypes(next); onSaveSettings({ fin_exp_types_json: JSON.stringify(next) }); setNewExp(''); notify('Тип витрат додано');
              }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">+ Додати тип витрат</button>
            </div>
          </div>
        )}

        {finSub === 'acc' && (
          <div className="space-y-3">
            <table className="w-full">
              <thead><tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]"><th className="px-4 py-2">Назва</th><th className="px-4 py-2">Тип рахунку</th><th className="px-4 py-2">Валюта</th><th className="px-4 py-2">Статус</th></tr></thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {accounts.map((a, i) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-medium">{a.name}</td>
                    <td className="px-4 py-2.5 text-slate-500">{a.type}</td>
                    <td className="px-4 py-2.5 font-mono">{a.currency}</td>
                    <td className="px-4 py-2.5"><Toggle checked={a.enabled} onChange={v => {
                      const next = accounts.map((x, idx) => idx === i ? { ...x, enabled: v } : x);
                      setAccounts(next); onSaveSettings({ fin_accounts_json: JSON.stringify(next) });
                    }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-2">
              <input value={newAcc} onChange={e => setNewAcc(e.target.value)} placeholder="Назва нового рахунку..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
              <button onClick={() => {
                if (!newAcc.trim()) return;
                const next = [...accounts, { id: `acc_${Date.now()}`, name: newAcc.trim(), type: 'Каса готівки', currency: 'UAH', enabled: true }];
                setAccounts(next); onSaveSettings({ fin_accounts_json: JSON.stringify(next) }); setNewAcc(''); notify('Рахунок додано');
              }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">+ Додати рахунок</button>
            </div>
          </div>
        )}

        {finSub === 'cur' && (
          <table className="w-full">
            <thead><tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]"><th className="px-4 py-2">Код</th><th className="px-4 py-2">Валюта</th><th className="px-4 py-2">Курс до UAH</th></tr></thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {currencies.map((c, i) => (
                <tr key={c.code}>
                  <td className="px-4 py-2.5 font-bold">{c.code} ({c.symbol})</td>
                  <td className="px-4 py-2.5">{c.name}</td>
                  <td className="px-4 py-2.5">
                    <input type="number" step="0.01" disabled={c.isDefault} value={c.rate} onChange={e => {
                      const next = currencies.map((x, idx) => idx === i ? { ...x, rate: Number(e.target.value) } : x);
                      setCurrencies(next); onSaveSettings({ fin_currencies_json: JSON.stringify(next) });
                    }} className="w-24 h-8 px-2 rounded border border-[#E5E7EB]" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  }

  // === ADVANCED (Додатково) ===
  return (
    <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-4 text-xs">
      <h3 className="text-sm font-semibold text-slate-900">Налаштування → Додатково</h3>
      <div className="flex flex-wrap gap-4 border-b border-[#E5E7EB]">
        {[
          { id: 'fields', label: 'Користувацькі поля' },
          { id: 'docs', label: 'Шаблони документів' },
          { id: 'loyalty', label: 'Програми лояльності' },
          { id: 'alerts', label: 'Сповіщення / Автоматизація' },
        ].map(t => (
          <button key={t.id} onClick={() => setAdvSub(t.id as any)} className={`pb-2.5 font-medium border-b-2 ${advSub === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>{t.label}</button>
        ))}
      </div>

      {advSub === 'fields' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <input value={cfName} onChange={e => setCfName(e.target.value)} placeholder="Назва поля..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <select value={cfType} onChange={e => setCfType(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
              <option>Текст</option><option>Число</option><option>Дата</option><option>Список</option><option>Чекбокс</option>
            </select>
            <select value={cfEntity} onChange={e => setCfEntity(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
              <option>Замовлення</option><option>Клієнт</option><option>Товар</option>
            </select>
            <button onClick={() => {
              if (!cfName.trim()) return;
              const next = [...customFields, { id: `cf_${Date.now()}`, name: cfName.trim(), key: `field_${Date.now().toString().slice(-4)}`, type: cfType, entity: cfEntity }];
              setCustomFields(next); onSaveSettings({ custom_fields_json: JSON.stringify(next) }); setCfName(''); notify('Поле додано');
            }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Додати поле</button>
          </div>
          <table className="w-full">
            <thead><tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]"><th className="px-4 py-2">Назва</th><th className="px-4 py-2">Системна назва</th><th className="px-4 py-2">Тип</th><th className="px-4 py-2">Сутність</th><th className="px-4 py-2 text-right">Дії</th></tr></thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {customFields.map((f, i) => (
                <tr key={f.id}>
                  <td className="px-4 py-2.5 font-medium">{f.name}</td>
                  <td className="px-4 py-2.5 font-mono text-slate-500">{f.key}</td>
                  <td className="px-4 py-2.5">{f.type}</td>
                  <td className="px-4 py-2.5">{f.entity}</td>
                  <td className="px-4 py-2.5 text-right"><button onClick={() => {
                    const next = customFields.filter((_, idx) => idx !== i);
                    setCustomFields(next); onSaveSettings({ custom_fields_json: JSON.stringify(next) });
                  }} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button></td>
                </tr>
              ))}
              {customFields.length === 0 && <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-400">Користувацьких полів ще немає</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {advSub === 'docs' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input value={tplName} onChange={e => setTplName(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] font-semibold w-56" />
            <div className="flex gap-2">
              <button onClick={onOpenPrinting} className="h-9 px-3 rounded-lg border border-[#E5E7EB] hover:bg-slate-50 font-medium flex items-center gap-1.5"><Printer className="w-3.5 h-3.5" /> Профілі принтера</button>
              <button onClick={() => { onSaveSettings({ custom_doc_html: tplHtml, custom_doc_name: tplName }); notify('HTML-шаблон збережено!'); }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">+ Зберегти шаблон</button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PLACEHOLDERS.map(ph => (
              <button key={ph} type="button" onClick={() => setTplHtml(h => `${h} ${ph}`)} className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono text-[10px] hover:bg-indigo-100">{ph}</button>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <textarea value={tplHtml} onChange={e => setTplHtml(e.target.value)} rows={12} className="w-full p-3 rounded-xl border border-[#E5E7EB] bg-slate-900 text-emerald-300 font-mono text-[11px] focus:outline-none" />
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] p-3 flex flex-col">
              <div className="text-[10px] font-semibold text-slate-500 mb-1.5">Живий попередній перегляд ({tplName})</div>
              <iframe title="HTML Template Preview" srcDoc={`<!doctype html><html><body style="margin:0;background:#fff">${renderedTplPreview}</body></html>`} className="w-full flex-1 min-h-[220px] bg-white rounded-lg border border-[#E5E7EB]" />
            </div>
          </div>
        </div>
      )}

      {advSub === 'loyalty' && (
        <div className="p-5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-3"><Award className="w-5 h-5 text-purple-600" /><div><div className="font-semibold text-slate-900">Інтеграція Лояльність Pro</div><div className="text-slate-500">Правила кешбеку, вартості балу та знижок клієнтів</div></div></div>
          <button onClick={onOpenLoyalty} className="h-9 px-4 rounded-lg bg-purple-600 text-white font-semibold">Перейти в Лояльність Pro</button>
        </div>
      )}

      {advSub === 'alerts' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#E5E7EB]">
            <span className="flex items-center gap-2"><Bell className="w-4 h-4 text-amber-500" /> Нагадувати про малий залишок товарів</span>
            <Toggle checked={settings.alert_low_stock !== '0'} onChange={v => onSaveSettings({ alert_low_stock: v ? '1' : '0' })} />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#E5E7EB]">
            <span className="flex items-center gap-2"><Bell className="w-4 h-4 text-rose-500" /> Підсвічувати прострочені замовлення</span>
            <Toggle checked={settings.alert_overdue !== '0'} onChange={v => onSaveSettings({ alert_overdue: v ? '1' : '0' })} />
          </div>
        </div>
      )}
    </div>
  );
};
