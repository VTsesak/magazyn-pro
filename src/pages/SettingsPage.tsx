import React, { useEffect, useState } from 'react';
import { Database, FolderOpen, HardDrive, Zap, Plus, RotateCcw, Globe, Printer, ArrowLeft, RefreshCw, Download } from 'lucide-react';
import { HelpTip } from '../components/HelpTip';
import { AuditLog, BackupEntry, Order, PrinterProfile, SystemPerfInfo, User } from '../lib/types';
import { dbCall, getDataPaths } from '../lib/api';
import { buildReceiptHtml, formatDateTime } from '../lib/format';
import { Lang, TRANSLATIONS } from '../i18n/translations';
import { GeneralAndSourcesSettings } from './settings/GeneralAndSources';
import { OrdersAndProductsSettings } from './settings/OrdersAndProducts';
import { FinanceAndAdvancedSettings } from './settings/FinanceAndAdvanced';
import { UpdatesPage } from './settings/UpdatesPage';
import { UserGuidePage } from './settings/UserGuidePage';
import { ServerNetworkPage } from './settings/ServerNetworkPage';

interface Props {
  lang: Lang;
  user: User;
  activeTab: string;
  settings: Record<string, string>;
  orders: Order[];
  perfInfo: SystemPerfInfo | null;
  perfModeActive: boolean;
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  onNavigateTab: (tab: string) => void;
  onOpenLoyalty: () => void;
  onUpdateBadgeChange?: (hasUpdate: boolean) => void;
  onServerStateChange?: () => void;
  requireAdmin: (label: string, action: () => void) => void;
}

const PRINTER_PROFILES: Array<{ id: PrinterProfile; label: string; desc: string }> = [
  { id: '48mm', label: '48 мм', desc: 'Термострічка (компакт)' },
  { id: '52mm', label: '52 мм', desc: 'Термострічка' },
  { id: '58mm', label: '58 мм', desc: 'Стандартний чековий' },
  { id: '80mm', label: '80 мм', desc: 'Широкий чековий' },
  { id: 'A5', label: 'A5', desc: 'Видаткова накладна' },
  { id: 'A4', label: 'A4', desc: 'Повний лист / акт' },
];

export const SettingsPage: React.FC<Props> = ({ lang, user, activeTab, settings, orders, perfInfo, perfModeActive, onSaveSettings, onNavigateTab, onOpenLoyalty, onUpdateBadgeChange, onServerStateChange, requireAdmin }) => {
  const t = TRANSLATIONS[lang];
  const isAdmin = user.role === 'admin';
  const [paths, setPaths] = useState({ dataDir: '', dbPath: '', backupsDir: '', attachmentsDir: '' });
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [savedToast, setSavedToast] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<'admin' | 'staff'>('staff');
  const [newUserPin, setNewUserPin] = useState('4444');
  const [printSub, setPrintSub] = useState<'profiles' | 'templates'>('profiles');
  const [updStatus, setUpdStatus] = useState<{ state: string; version?: string; percent?: number; message?: string }>({ state: 'idle' });
  const [appVersion, setAppVersion] = useState('2.2.0');

  useEffect(() => {
    const updater = (window.crmAPI as any)?.updater;
    if (!updater) return;
    updater.getVersion?.().then((v: string) => { if (v) setAppVersion(v); });
    const unsub = updater.onEvent?.((ev: any) => {
      setUpdStatus({ state: ev.status, version: ev.version, percent: ev.percent, message: ev.message });
    });
    return () => { if (typeof unsub === 'function') unsub(); };
  }, []);

  const notify = (text: string) => {
    setSavedToast(text);
    setTimeout(() => setSavedToast(''), 2500);
  };

  const loadMeta = async () => {
    setPaths(await getDataPaths());
    setUsers((await dbCall('users:listAll')) || []);
    if (isAdmin) {
      setBackups((await dbCall('backups:list')) || []);
      setLogs((await dbCall('audit:list', { role: user.role })) || []);
    }
  };

  useEffect(() => {
    loadMeta();
  }, [activeTab]);

  return (
    <div className="space-y-3">
      {savedToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-lg">
          {savedToast}
        </div>
      )}

      {(activeTab === 'branding' || activeTab === 'general' || activeTab === 'sources' || activeTab === 'funnels') && (
        <GeneralAndSourcesSettings
          lang={lang}
          tab={activeTab === 'general' ? 'branding' : (activeTab as any)}
          settings={settings}
          orders={orders}
          users={users}
          onSaveSettings={onSaveSettings}
          notify={notify}
        />
      )}

      {(activeTab === 'orders_cfg' || activeTab === 'products_cfg' || activeTab === 'delivery') && (
        <OrdersAndProductsSettings
          tab={activeTab}
          settings={settings}
          orders={orders}
          onSaveSettings={onSaveSettings}
          notify={notify}
        />
      )}

      {(activeTab === 'finance' || activeTab === 'advanced') && (
        <FinanceAndAdvancedSettings
          tab={activeTab}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onOpenPrinting={() => onNavigateTab('printing')}
          onOpenLoyalty={onOpenLoyalty}
          notify={notify}
        />
      )}

      {activeTab === 'printing' && (() => {
        const profile = (settings.printer_profile as PrinterProfile) || '58mm';
        const sampleOrder: any = {
          id: 0, order_number: 'ORD-2026-DEMO', customer_name: 'Андрій Коваленко', payment_method: 'iban',
          payment_status: 'partial', paid_amount: 500, subtotal: 1380, discount: 0, loyalty_discount: 50,
          total: 1330, total_cost: 0, delivery_enabled: 1, delivery_service: 'novaposhta', delivery_type: 'branch',
          delivery_tracking: '20450912345678', delivery_address: 'м. Київ, НП №12', created_at: new Date().toISOString(),
          items: [
            { product_name: 'Чохол Silicone Case iPhone 15', qty: 1, unit_price: 450 },
            { product_name: 'Зарядний блок 20W PD', qty: 1, unit_price: 490 },
          ],
        };
        const previewHtml = buildReceiptHtml(sampleOrder, settings, profile);
        const previewWidth = profile === '48mm' ? 205 : profile === '52mm' ? 225 : profile === '58mm' ? 260 : profile === '80mm' ? 325 : profile === 'A5' ? 430 : 520;
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateTab('branding')}
                  className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Назад
                </button>
                <div className="flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-semibold text-slate-900">Друк і принтери</h3>
                  <HelpTip text="Оберіть ширину стрічки термопринтера (48 / 52 / 58 / 80 мм) або формат накладної (A5 / A4). Праворуч одразу видно живе превʼю чека." />
                </div>
              </div>
              <div className="inline-flex bg-slate-100 p-1 rounded-lg text-xs">
                <button type="button" onClick={() => setPrintSub('profiles')} className={`px-3 py-1 rounded-md font-semibold ${printSub === 'profiles' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>Профілі принтера</button>
                <button type="button" onClick={() => { setPrintSub('templates'); onNavigateTab('advanced'); }} className={`px-3 py-1 rounded-md font-semibold ${printSub === 'templates' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}>HTML-шаблони документів</button>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-4">
                <div className="flex items-center gap-2.5"><Printer className="w-4 h-4 text-indigo-600" /><h3 className="text-sm font-semibold text-slate-900">Профіль ширини паперу / принтера</h3></div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {PRINTER_PROFILES.map(p => (
                    <button key={p.id} onClick={() => onSaveSettings({ printer_profile: p.id })} className={`p-3 rounded-xl border text-left ${profile === p.id ? 'border-indigo-600 bg-indigo-50 text-indigo-800' : 'border-[#E5E7EB] hover:bg-slate-50 text-slate-700'}`}>
                      <div className="font-bold text-sm">{p.label}</div><div className="text-[11px] opacity-75">{p.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-[#F3F4F6] rounded-xl border border-[#E5E7EB] p-4 flex flex-col items-center">
                <div className="text-[11px] font-semibold text-slate-500 mb-2">Превʼю чека ({profile})</div>
                <iframe title="Receipt preview" srcDoc={previewHtml} style={{ width: previewWidth, minHeight: 390 }} className="bg-white rounded-lg border border-[#E5E7EB] shadow-sm" />
              </div>
            </div>
          </div>
        );
      })()}

      {activeTab === 'users' && (isAdmin ? (
        <div className="space-y-4">
          <form onSubmit={async e => { e.preventDefault(); if (!newUserName.trim()) return; await dbCall('users:create', { name: newUserName, role: newUserRole, pin: newUserPin, password: newUserPin, __user: user }); setNewUserName(''); loadMeta(); }} className="bg-white rounded-xl border border-[#E5E7EB] p-4 flex flex-wrap items-center gap-2 text-xs">
            <input required value={newUserName} onChange={e => setNewUserName(e.target.value)} placeholder="Імʼя працівника..." className="h-9 px-3 rounded-lg border border-[#E5E7EB] flex-1 min-w-[180px]" />
            <select value={newUserRole} onChange={e => setNewUserRole(e.target.value as any)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white"><option value="staff">{t.roles.staff}</option><option value="admin">{t.roles.admin}</option></select>
            <input value={newUserPin} onChange={e => setNewUserPin(e.target.value)} placeholder="PIN" className="h-9 px-3 rounded-lg border border-[#E5E7EB] w-24" />
            <button type="submit" className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-medium flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Додати</button>
          </form>
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-[#E5E7EB]">
                {users.map(u => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 flex items-center gap-2.5"><span className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center" style={{ backgroundColor: u.avatar_color }}>{u.name.charAt(0)}</span><span className="font-medium text-slate-900">{u.name}</span></td>
                    <td className="px-4 py-3 text-xs">{t.roles[u.role]}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-[#E5E7EB]">{t.common.hiddenForStaff}</div>)}

      {activeTab === 'backups' && (isAdmin ? (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center"><Database className="w-5 h-5" /></div>
              <div><h3 className="text-sm font-semibold text-slate-900">Дані Магазин Pro (поза папкою програми)</h3><div className="text-xs font-mono text-slate-500">{paths.dataDir}</div></div>
            </div>
            <div className="flex gap-2">
              {window.crmAPI?.openPath && <button onClick={() => window.crmAPI?.openPath(paths.dataDir)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] text-xs font-medium flex items-center gap-1.5"><FolderOpen className="w-3.5 h-3.5" /> Відкрити</button>}
              <button onClick={async () => { const res = await dbCall('backups:create', { label: 'manual', __user: user }); if (res?.ok) { notify(`Бекап: ${res.fileName}`); loadMeta(); } }} className="h-9 px-3.5 rounded-lg bg-indigo-600 text-white text-xs font-medium">Створити бекап</button>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <table className="w-full text-xs">
              <tbody className="divide-y divide-[#E5E7EB]">
                {backups.map(b => (
                  <tr key={b.name}>
                    <td className="px-4 py-3 font-mono">{b.name}</td>
                    <td className="px-4 py-3">{formatDateTime(b.createdAt)}</td>
                    <td className="px-4 py-3 text-right"><button onClick={() => requireAdmin(`Відновити базу з ${b.name}?`, async () => { await dbCall('backups:restore', { fileName: b.name }); notify('Базу відновлено'); })} className="text-indigo-600 hover:underline inline-flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Відновити</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-[#E5E7EB]">{t.common.hiddenForStaff}</div>)}

      {activeTab === 'audit' && (isAdmin ? (
        <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB]"><tr className="text-left text-slate-500"><th className="px-4 py-2.5">Час</th><th className="px-4 py-2.5">Користувач</th><th className="px-4 py-2.5">Дія</th><th className="px-4 py-2.5">Деталі</th></tr></thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {logs.map(l => (<tr key={l.id}><td className="px-4 py-2.5 text-slate-500">{formatDateTime(l.created_at)}</td><td className="px-4 py-2.5 font-medium">{l.user_name}</td><td className="px-4 py-2.5 font-mono text-indigo-700">{l.action}</td><td className="px-4 py-2.5 font-mono text-slate-500 truncate max-w-[260px]">{l.details_json}</td></tr>))}
            </tbody>
          </table>
        </div>
      ) : <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-[#E5E7EB]">{t.common.hiddenForStaff}</div>)}

      {activeTab === 'network' && (
        <ServerNetworkPage
          lang={lang}
          user={user}
          onConnected={() => onServerStateChange?.()}
          notify={notify}
        />
      )}

      {activeTab === 'updates' && (
        <UpdatesPage
          lang={lang}
          settings={settings}
          onSaveSettings={onSaveSettings}
          onUpdateBadgeChange={onUpdateBadgeChange}
          notify={notify}
        />
      )}

      {activeTab === 'guide' && <UserGuidePage lang={lang} />}

      {activeTab === 'theme' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex items-center justify-between">
            <div className="flex items-center gap-2.5"><Globe className="w-4 h-4 text-indigo-600" /><span className="text-sm font-semibold">Мова інтерфейсу</span></div>
            <div className="flex gap-1.5 bg-slate-100 p-1 rounded-lg">
              <button onClick={() => onSaveSettings({ lang: 'uk' })} className={`px-3 py-1 rounded text-xs font-semibold ${lang === 'uk' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>Українська</button>
              <button onClick={() => onSaveSettings({ lang: 'en' })} className={`px-3 py-1 rounded text-xs font-semibold ${lang === 'en' ? 'bg-white shadow-sm' : 'text-slate-500'}`}>English</button>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><Zap className="w-4 h-4 text-amber-600" /><span className="text-sm font-semibold">Спрощений режим (для слабких ПК)</span><HelpTip text="Автоматично вимикає розмиття (blur), важкі тіні та зайві анімації на ПК з CPU ≤ 4 ядер або RAM ≤ 8 ГБ." /></div>
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${perfModeActive ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{perfModeActive ? 'Увімкнено' : 'Повна графіка'}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'performance', 'full'] as const).map(mode => (
                <button key={mode} onClick={() => onSaveSettings({ perf_mode: mode })} className={`py-2 px-3 rounded-lg border text-xs font-medium ${(settings.perf_mode || 'auto') === mode ? 'bg-indigo-600 text-white border-indigo-600' : 'border-[#E5E7EB] text-slate-700'}`}>
                  {mode === 'auto' ? 'Автоматично' : mode === 'performance' ? 'Увімкнено' : 'Вимкнено'}
                </button>
              ))}
            </div>
            {perfInfo && <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-[11px] font-mono text-slate-500 flex items-center gap-2"><HardDrive className="w-3.5 h-3.5" />{perfInfo.cpuModel} · {perfInfo.cpuCores} cores · {perfInfo.ramGb} GB RAM</div>}
          </div>
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-indigo-600" />
                <span className="text-sm font-semibold">Оновлення програми</span>
                <HelpTip text="Перевіряє нові релізи на GitHub (VTsesak/magazyn-pro). Ваша база даних SQLite зберігається окремо і не видаляється при оновленні." />
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-mono">v{appVersion}</span>
              </div>
              <div className="flex items-center gap-2">
                {updStatus.state === 'available' && (
                  <button
                    type="button"
                    onClick={() => (window.crmAPI as any)?.updater?.download?.()}
                    className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Завантажити v{updStatus.version}
                  </button>
                )}
                {updStatus.state === 'downloaded' && (
                  <button
                    type="button"
                    onClick={() => (window.crmAPI as any)?.updater?.install?.()}
                    className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                  >
                    Перезапустити та оновити
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const updater = (window.crmAPI as any)?.updater;
                    if (!updater) { notify('Оновлення доступні у встановленій версії'); return; }
                    setUpdStatus({ state: 'checking' });
                    const r = await updater.check();
                    if (r?.status === 'dev') { setUpdStatus({ state: 'up-to-date', version: appVersion }); notify('Режим розробки — автооновлення активне в .exe'); }
                  }}
                  className="h-8 px-3 rounded-lg border border-[#E5E7EB] hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${updStatus.state === 'checking' ? 'animate-spin' : ''}`} /> Перевірити оновлення
                </button>
              </div>
            </div>
            {updStatus.state === 'downloading' && <div className="text-xs text-indigo-600 font-medium">Завантаження оновлення: {updStatus.percent || 0}%</div>}
            {updStatus.state === 'up-to-date' && <div className="text-xs text-emerald-600 font-medium">У вас встановлена актуальна версія v{updStatus.version || appVersion}.</div>}
            {updStatus.state === 'error' && <div className="text-xs text-rose-600 font-medium">Помилка перевірки: {updStatus.message}</div>}
          </div>
        </div>
      )}
    </div>
  );
};
