import React, { useState } from 'react';
import { Plus, Trash2, Upload, X, Edit2, Clock, Check } from 'lucide-react';
import { Order, User } from '../../lib/types';
import { StoreLogo } from '../../components/StoreLogo';
import { SourceIcon } from '../../components/Icons';
import { HelpTip } from '../../components/HelpTip';
import ukDict from '../../i18n/uk.json';
import enDict from '../../i18n/en.json';

interface Props {
  lang?: 'uk' | 'en';
  tab: 'branding' | 'sources' | 'funnels';
  settings: Record<string, string>;
  orders: Order[];
  users: User[];
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  notify: (msg: string) => void;
}

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void }> = ({ checked, onChange }) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ${checked ? 'bg-indigo-600' : 'bg-slate-200'}`}
  >
    <span className={`w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-all ${checked ? 'left-4' : 'left-0.5'}`} />
  </button>
);

export const GeneralAndSourcesSettings: React.FC<Props> = ({ lang = 'uk', tab, settings, orders, users, onSaveSettings, notify }) => {
  const gt = (lang === 'en' ? enDict : ukDict).general;
  // === GENERAL (Основні) ===
  const [storeName, setStoreName] = useState(settings.store_name || 'Магазин Pro');
  const [country, setCountry] = useState(settings.store_country || 'Україна (+380)');
  const [timezone, setTimezone] = useState(settings.store_timezone || 'Європа/Київ');
  const [logoMode, setLogoMode] = useState(settings.store_logo_mode || 'generated');
  const [logoInit, setLogoInit] = useState(settings.store_logo_initials || 'MP');
  const [logoColor, setLogoColor] = useState(settings.store_logo_color || '#2563EB');
  const [logoData, setLogoData] = useState(settings.store_logo_data || '');
  const [storePhone, setStorePhone] = useState(settings.store_phone || '');
  const [storeAddress, setStoreAddress] = useState(settings.store_address || '');
  const [storeEdrpou, setStoreEdrpou] = useState(settings.store_edrpou || '');
  const [storeIban, setStoreIban] = useState(settings.store_iban || '');
  const [receiptFooter, setReceiptFooter] = useState(settings.receipt_footer || 'Дякуємо за покупку!');
  const [workHours, setWorkHours] = useState<Array<{ days: string; from: string; to: string }>>(() => {
    try { return JSON.parse(settings.work_hours_json || '[]'); } catch { return []; }
  });
  const [apiKey, setApiKey] = useState(settings.local_api_key || '');

  // === SOURCES (Джерела) ===
  const [sources, setSources] = useState<any[]>(() => {
    try {
      const parsed = JSON.parse(settings.sources_json || '[]');
      if (parsed.length) return parsed;
    } catch {}
    return [{ id: 'store', name: 'Магазин', type: 'store', currency: 'UAH', manager: '', access: 'Усі користувачі', enabled: true }];
  });
  const [srcModal, setSrcModal] = useState(false);
  const [srcTab, setSrcTab] = useState<'general' | 'access'>('general');
  const [srcDraft, setSrcDraft] = useState<any>({ id: '', name: '', type: 'instagram', currency: 'UAH', manager: '', access: 'Усі користувачі', enabled: true });

  // === FUNNELS (Воронки) ===
  const useFunnels = settings.use_funnels !== '0';
  const [funnelSort, setFunnelSort] = useState(settings.funnel_sort || 'next_contact_desc');
  const [funnels, setFunnels] = useState<any[]>(() => {
    try { return JSON.parse(settings.funnels_json || '[]'); } catch { return []; }
  });
  const [fnModal, setFnModal] = useState(false);
  const [fnRulesTab, setFnRulesTab] = useState<'list' | 'rules'>('list');
  const [fnDraft, setFnDraft] = useState<any>({ name: '', type: 'Ліди', access: 'Усі ролі', successAction: 'status_only', distribution: 'manual', trackPayments: true, trackProducts: true });
  const funnelRules = (() => { try { return JSON.parse(settings.funnel_rules_json || '{}'); } catch { return {}; } })();
  const saveRule = (patch: Record<string, any>) => {
    onSaveSettings({ funnel_rules_json: JSON.stringify({ ...funnelRules, ...patch }) });
    notify('Правило воронки оновлено');
  };

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setLogoMode('image'); setLogoData(String(r.result || '')); };
    r.readAsDataURL(f);
  };

  if (tab === 'branding') {
    return (
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-6 text-xs">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4">
          <div className="flex items-center gap-3.5">
            <StoreLogo mode={logoMode} initials={logoInit} color={logoColor} dataUrl={logoData} size={50} />
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-semibold text-slate-900">{gt.title}</h3>
              <HelpTip text={gt.subtitle} />
            </div>
          </div>
          <button
            onClick={() => onSaveSettings({
              store_name: storeName, store_country: country, store_timezone: timezone,
              store_logo_mode: logoMode, store_logo_initials: logoInit, store_logo_color: logoColor, store_logo_data: logoData,
              store_phone: storePhone, store_address: storeAddress, store_edrpou: storeEdrpou, store_iban: storeIban,
              receipt_footer: receiptFooter, work_hours_json: JSON.stringify(workHours),
            }).then(() => notify(gt.saved))}
            className="h-9 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            {gt.save}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-slate-500 font-medium">{gt.storeName} <span className="text-rose-500">*</span></label>
            <input value={storeName} onChange={e => setStoreName(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
          </div>
          <div>
            <label className="text-slate-500 font-medium">{gt.phone}</label>
            <input value={storePhone} onChange={e => setStorePhone(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
          </div>
          <div>
            <label className="text-slate-500 font-medium">{gt.country} <span className="text-rose-500">*</span></label>
            <select value={country} onChange={e => setCountry(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
              <option>Україна (+380)</option><option>Poland (+48)</option><option>Germany (+49)</option><option>USA (+1)</option>
            </select>
          </div>
          <div>
            <label className="text-slate-500 font-medium">{gt.timezone} <span className="text-rose-500">*</span></label>
            <select value={timezone} onChange={e => setTimezone(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
              <option>Європа/Київ</option><option>Europe/Warsaw</option><option>Europe/Berlin</option><option>UTC</option>
            </select>
          </div>
          <div>
            <label className="text-slate-500 font-medium">{gt.address}</label>
            <input value={storeAddress} onChange={e => setStoreAddress(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
          </div>
          <div>
            <label className="text-slate-500 font-medium">{gt.edrpou}</label>
            <input value={storeEdrpou} onChange={e => setStoreEdrpou(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
          </div>
          <div>
            <label className="text-slate-500 font-medium">{gt.iban}</label>
            <input value={storeIban} onChange={e => setStoreIban(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono" />
          </div>
          <div>
            <label className="text-slate-500 font-medium">{gt.receiptFooter}</label>
            <input value={receiptFooter} onChange={e => setReceiptFooter(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]" />
          </div>
        </div>

        {/* Logo picker */}
        <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center gap-4">
          <span className="text-slate-500 font-medium">{gt.logo}</span>
          <input maxLength={2} value={logoInit} onChange={e => { setLogoMode('generated'); setLogoInit(e.target.value); }} className="w-14 h-8 px-2 text-center rounded-lg border border-[#E5E7EB] font-bold uppercase" />
          <input type="color" value={logoColor} onChange={e => { setLogoMode('generated'); setLogoColor(e.target.value); }} className="w-9 h-8 rounded border border-[#E5E7EB]" />
          <label className="h-8 px-3 rounded-lg border border-[#E5E7EB] bg-slate-50 hover:bg-slate-100 cursor-pointer inline-flex items-center gap-1.5 font-medium text-slate-700">
            <Upload className="w-3.5 h-3.5" /> {gt.uploadLogo}
            <input type="file" accept="image/png,image/svg+xml,image/jpeg" onChange={handleLogoFile} className="hidden" />
          </label>
        </div>

        {/* Working hours */}
        <div className="pt-4 border-t border-[#E5E7EB] space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5"><Clock className="w-4 h-4 text-indigo-500" /> {gt.workingHours}</span>
            <button type="button" onClick={() => setWorkHours(prev => [...prev, { days: 'Mon–Fri', from: '09:00', to: '19:00' }])} className="h-8 px-3 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100 flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> {gt.addSchedule}
            </button>
          </div>
          {workHours.map((w, i) => (
            <div key={i} className="flex items-center gap-2">
              <input value={w.days} onChange={e => setWorkHours(prev => prev.map((x, idx) => idx === i ? { ...x, days: e.target.value } : x))} className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] w-32" />
              <input type="time" value={w.from} onChange={e => setWorkHours(prev => prev.map((x, idx) => idx === i ? { ...x, from: e.target.value } : x))} className="h-8 px-2 rounded-lg border border-[#E5E7EB]" />
              <span>—</span>
              <input type="time" value={w.to} onChange={e => setWorkHours(prev => prev.map((x, idx) => idx === i ? { ...x, to: e.target.value } : x))} className="h-8 px-2 rounded-lg border border-[#E5E7EB]" />
              <button type="button" onClick={() => setWorkHours(prev => prev.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tab === 'sources') {
    const persistSources = (next: any[]) => { setSources(next); onSaveSettings({ sources_json: JSON.stringify(next) }); };
    return (
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Налаштування → Джерела</h3>
          <button onClick={() => { setSrcDraft({ id: '', name: '', type: 'instagram', currency: 'UAH', manager: '', access: 'Усі користувачі', enabled: true }); setSrcTab('general'); setSrcModal(true); }} className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Додати джерело
          </button>
        </div>

        <table className="w-full">
          <thead>
            <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
              <th className="px-4 py-2.5 font-medium">Назва</th>
              <th className="px-4 py-2.5 font-medium">Валюта</th>
              <th className="px-4 py-2.5 font-medium">Менеджер</th>
              <th className="px-4 py-2.5 font-medium">Доступ користувачів</th>
              <th className="px-4 py-2.5 font-medium text-center">Замовлення (акт. / всього)</th>
              <th className="px-4 py-2.5 font-medium">Статус</th>
              <th className="px-4 py-2.5 font-medium text-right">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {sources.map((s, idx) => {
              const totalOrd = s.id === 'store' ? orders.length : orders.filter(o => (o.notes || '').includes(`Джерело: ${s.id}`)).length;
              const activeOrd = s.id === 'store' ? orders.filter(o => o.status !== 'completed' && o.status !== 'cancelled').length : 0;
              return (
                <tr key={s.id || idx}>
                  <td className="px-4 py-3 font-medium text-slate-900 flex items-center gap-2"><SourceIcon id={s.type || 'store'} className="w-4 h-4" />{s.name}</td>
                  <td className="px-4 py-3 text-slate-600">{s.currency === 'UAH' ? 'Гривня' : s.currency}</td>
                  <td className="px-4 py-3 text-slate-500">{s.manager || '(не призначений)'}</td>
                  <td className="px-4 py-3 text-indigo-600 font-medium">{s.access}</td>
                  <td className="px-4 py-3 text-center font-semibold">{activeOrd} / {totalOrd}</td>
                  <td className="px-4 py-3"><Toggle checked={s.enabled} onChange={v => persistSources(sources.map((x, i) => i === idx ? { ...x, enabled: v } : x))} /></td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => { setSrcDraft(s); setSrcModal(true); }} className="p-1 text-slate-400 hover:text-indigo-600 mr-1"><Edit2 className="w-3.5 h-3.5" /></button>
                    {s.id !== 'store' && <button onClick={() => persistSources(sources.filter((_, i) => i !== idx))} className="p-1 text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {srcModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md shadow-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex justify-between items-center">
                <h4 className="text-sm font-semibold">{srcDraft.id ? 'Редагувати джерело' : 'Додавання джерела'}</h4>
                <button onClick={() => setSrcModal(false)}><X className="w-4 h-4 text-slate-400" /></button>
              </div>
              <div className="flex gap-4 px-5 border-b border-[#E5E7EB]">
                <button onClick={() => setSrcTab('general')} className={`py-2.5 text-xs font-medium border-b-2 ${srcTab === 'general' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Загальне</button>
                <button onClick={() => setSrcTab('access')} className={`py-2.5 text-xs font-medium border-b-2 ${srcTab === 'access' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Доступ користувачів</button>
              </div>
              <div className="p-5 space-y-3">
                {srcTab === 'general' ? (
                  <>
                    <input value={srcDraft.name} onChange={e => setSrcDraft({ ...srcDraft, name: e.target.value })} placeholder="Назва (напр. Instagram Shop)" className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
                    <select value={srcDraft.type} onChange={e => setSrcDraft({ ...srcDraft, type: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
                      <option value="store">Магазин (офлайн)</option><option value="instagram">Instagram</option><option value="telegram">Telegram</option><option value="website">Сайт</option><option value="phone">Телефон</option>
                    </select>
                    <select value={srcDraft.manager} onChange={e => setSrcDraft({ ...srcDraft, manager: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
                      <option value="">(не призначений)</option>
                      {users.map(u => <option key={u.id} value={u.name}>{u.name}</option>)}
                    </select>
                    <select value={srcDraft.currency} onChange={e => setSrcDraft({ ...srcDraft, currency: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
                      <option value="UAH">Українська гривня (UAH)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option>
                    </select>
                  </>
                ) : (
                  <div className="space-y-2">
                    {['Усі користувачі', 'Тільки Адміністратор', 'Адміністратор + Продавці'].map(opt => (
                      <button key={opt} type="button" onClick={() => setSrcDraft({ ...srcDraft, access: opt })} className={`w-full p-2.5 rounded-lg border text-left flex justify-between items-center ${srcDraft.access === opt ? 'border-indigo-500 bg-indigo-50 text-indigo-800 font-semibold' : 'border-[#E5E7EB]'}`}>
                        {opt} {srcDraft.access === opt && <Check className="w-4 h-4" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="px-5 py-3 border-t border-[#E5E7EB] flex justify-end gap-2">
                <button onClick={() => setSrcModal(false)} className="h-8 px-3 rounded-lg border border-[#E5E7EB]">Відміна</button>
                <button onClick={() => {
                  if (!srcDraft.name.trim()) return;
                  const next = srcDraft.id ? sources.map(s => s.id === srcDraft.id ? srcDraft : s) : [...sources, { ...srcDraft, id: `src_${Date.now()}` }];
                  persistSources(next); setSrcModal(false); notify('Джерело збережено');
                }} className="h-8 px-4 rounded-lg bg-indigo-600 text-white font-semibold">Зберегти</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // === FUNNELS (Воронки) ===
  const persistFunnels = (next: any[]) => { setFunnels(next); onSaveSettings({ funnels_json: JSON.stringify(next) }); };
  return (
    <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-5 text-xs">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Налаштування → Воронки</h3>
          <p className="text-slate-500 mt-0.5">Якщо вимкнено, пункт «Воронки» ховається з меню Продажі</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">Ні</span>
          <Toggle checked={useFunnels} onChange={v => { onSaveSettings({ use_funnels: v ? '1' : '0' }); notify(v ? 'Воронки увімкнено' : 'Воронки приховано'); }} />
          <span className="font-semibold text-indigo-600">Так</span>
        </div>
      </div>

      <div className="flex gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => setFnRulesTab('list')} className={`pb-2.5 font-medium border-b-2 ${fnRulesTab === 'list' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Список воронок</button>
        <button onClick={() => setFnRulesTab('rules')} className={`pb-2.5 font-medium border-b-2 ${fnRulesTab === 'rules' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>Правила воронки</button>
      </div>

      {fnRulesTab === 'rules' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#E5E7EB]">
            <div><div className="font-semibold text-slate-800">Обовʼязковий телефон / соцмережа для переходу в «Перший контакт»</div><div className="text-slate-500">Забороняє переводити порожні ліди далі по воронці</div></div>
            <Toggle checked={funnelRules.requirePhoneForContact !== false} onChange={v => saveRule({ requirePhoneForContact: v })} />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#E5E7EB]">
            <div><div className="font-semibold text-slate-800">Обовʼязкова сума / товар для переходу в «Дотискання»</div><div className="text-slate-500">Контроль готовності угоди перед фінальним етапом</div></div>
            <Toggle checked={funnelRules.requireAmountForPush !== false} onChange={v => saveRule({ requireAmountForPush: v })} />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#E5E7EB]">
            <div><div className="font-semibold text-slate-800">Обовʼязкова причина втрати (Втрачено)</div><div className="text-slate-500">Вибір причини: Дорого, Немає в наявності, Недодзвін тощо</div></div>
            <Toggle checked={funnelRules.requireLossReason !== false} onChange={v => saveRule({ requireLossReason: v })} />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#E5E7EB]">
            <div><div className="font-semibold text-slate-800">Запобігання дублям за телефоном / соцмережею</div><div className="text-slate-500">Автоматично підсвічує існуючого клієнта при створенні ліда</div></div>
            <Toggle checked={funnelRules.preventDuplicates !== false} onChange={v => saveRule({ preventDuplicates: v })} />
          </div>
          <div className="flex items-center justify-between p-3 rounded-lg border border-[#E5E7EB]">
            <div><div className="font-semibold text-slate-800">Автопризначення менеджера</div><div className="text-slate-500">Спосіб розподілу нових карток</div></div>
            <select value={funnelRules.autoAssign || 'manual'} onChange={e => saveRule({ autoAssign: e.target.value })} className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">
              <option value="manual">Вручну</option><option value="round_robin">По черзі (Round-Robin)</option><option value="source_manager">Менеджер джерела</option>
            </select>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-slate-600 font-medium">Сортування карток у воронках:</span>
            <select value={funnelSort} onChange={e => { setFunnelSort(e.target.value); onSaveSettings({ funnel_sort: e.target.value }); }} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]">
              <option value="next_contact_desc">По даті наступного контакту (спадання)</option>
              <option value="created_desc">Найновіші спочатку</option>
              <option value="amount_desc">За сумою угоди</option>
            </select>
            <button onClick={() => setFnModal(true)} className="ml-auto h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Створити нову воронку
            </button>
          </div>

          <table className="w-full">
            <thead>
              <tr className="bg-[#F9FAFB] text-left text-slate-500 border-b border-[#E5E7EB]">
                <th className="px-4 py-2.5 font-medium">Назва</th>
                <th className="px-4 py-2.5 font-medium">Тип воронки</th>
                <th className="px-4 py-2.5 font-medium">Дія з успішною карткою</th>
                <th className="px-4 py-2.5 font-medium text-right">Дії</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {funnels.map((f, i) => (
                <tr key={i}>
                  <td className="px-4 py-3 font-medium text-slate-900">{f.name}</td>
                  <td className="px-4 py-3">{f.type}</td>
                  <td className="px-4 py-3 text-slate-600">{f.successAction === 'create_order' ? 'Створити замовлення' : f.successAction === 'create_card' ? 'Створити іншу картку' : 'Тільки зміна статусу'}</td>
                  <td className="px-4 py-3 text-right"><button onClick={() => persistFunnels(funnels.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button></td>
                </tr>
              ))}
              {funnels.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">Воронок ще немає</td></tr>}
            </tbody>
          </table>
        </>
      )}

      {fnModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md p-5 space-y-3 shadow-xl">
            <div className="flex justify-between items-center"><h4 className="text-sm font-semibold">Додавання воронки</h4><button onClick={() => setFnModal(false)}><X className="w-4 h-4 text-slate-400" /></button></div>
            <input value={fnDraft.name} onChange={e => setFnDraft({ ...fnDraft, name: e.target.value })} placeholder="Назва воронки" className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <select value={fnDraft.type} onChange={e => setFnDraft({ ...fnDraft, type: e.target.value })} className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white">
              <option>Ліди</option><option>Запити</option><option>Предзамовлення</option>
            </select>
            <div>
              <div className="text-slate-500 mb-1">Дія з успішною карткою</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'status_only', label: 'Тільки статус' },
                  { id: 'create_card', label: 'Нова картка' },
                  { id: 'create_order', label: 'Замовлення' },
                ].map(a => (
                  <button key={a.id} type="button" onClick={() => setFnDraft({ ...fnDraft, successAction: a.id })} className={`py-2 px-1 rounded-lg border text-[11px] font-medium ${fnDraft.successAction === a.id ? 'bg-indigo-600 text-white border-indigo-600' : 'border-[#E5E7EB]'}`}>{a.label}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between pt-1"><span>Ведення оплат</span><Toggle checked={fnDraft.trackPayments} onChange={v => setFnDraft({ ...fnDraft, trackPayments: v })} /></div>
            <div className="flex items-center justify-between"><span>Робота з товарами / послугами</span><Toggle checked={fnDraft.trackProducts} onChange={v => setFnDraft({ ...fnDraft, trackProducts: v })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setFnModal(false)} className="h-8 px-3 rounded-lg border border-[#E5E7EB]">Відміна</button>
              <button onClick={() => { if (!fnDraft.name.trim()) return; persistFunnels([...funnels, fnDraft]); setFnModal(false); notify('Воронку створено'); }} className="h-8 px-4 rounded-lg bg-indigo-600 text-white font-semibold">Додати</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
