import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Delete,
  Eye,
  HardDrive,
  KeyRound,
  Laptop,
  Lock,
  RefreshCw,
  Server,
  Settings,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from '../lib/types';
import { dbCall } from '../lib/api';
import {
  connectServerWs,
  disconnectServerWs,
  forgetSavedServer,
  getServerConfig,
  hasSavedServer,
  humanizeServerError,
  parseHostPort,
  saveServerConfig,
  ServerNetworkConfig,
  verifyServerPair,
} from '../lib/serverClient';
import { Lang, TRANSLATIONS } from '../i18n/translations';
import ukDict from '../i18n/uk.json';
import enDict from '../i18n/en.json';

interface Props {
  lang: Lang;
  guestEnabled: boolean;
  onLangChange?: (lang: Lang) => void;
  onLogin: (user: User) => void;
}

export const LoginScreen: React.FC<Props> = ({ lang, guestEnabled, onLangChange, onLogin }) => {
  const t = TRANSLATIONS[lang];
  const lt = (lang === 'en' ? enDict : ukDict).login;
  const [users, setUsers] = useState<User[]>([]);
  const [selected, setSelected] = useState<User | null>(null);
  const [mode, setMode] = useState<'pin' | 'password'>('pin');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Saved server state + gear modal
  const [srvCfg, setSrvCfg] = useState<ServerNetworkConfig>(() => getServerConfig());
  const [savedExists, setSavedExists] = useState(() => hasSavedServer());
  const [gearOpen, setGearOpen] = useState(false);
  const [gearDraft, setGearDraft] = useState<ServerNetworkConfig>(() => getServerConfig());
  const [gearStatus, setGearStatus] = useState<{ ok?: boolean; msg?: string }>({});
  const [gearBusy, setGearBusy] = useState(false);

  const loadUsers = async () => {
    try {
      const list: User[] = (await dbCall('users:listPublic')) || [];
      setUsers(list);
      setSelected(prev => (prev && list.some(u => u.id === prev.id) ? prev : list[0] || null));
    } catch {
      setUsers([]);
    }
  };

  useEffect(() => {
    loadUsers();
    (window.crmAPI as any)?.getHostname?.().then((info: any) => {
      if (info?.hostname) {
        setGearDraft(prev => prev.pcName === 'Ноутбук Магазин №1' ? { ...prev, pcName: info.hostname } : prev);
      }
    });
  }, [srvCfg.mode, srvCfg.host, srvCfg.port, srvCfg.code]);

  const switchLoginMode = (nextMode: 'server' | 'local') => {
    const next = saveServerConfig({ mode: nextMode });
    setSrvCfg(next);
    setError('');
    setSecret('');
    if (nextMode === 'local') disconnectServerWs();
    else connectServerWs();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selected || !secret) return;
    setBusy(true);
    setError('');
    const res = await dbCall('users:login', { userId: selected.id, secret, mode });
    setBusy(false);
    if (res?.ok && res.user) {
      onLogin(res.user);
    } else {
      setError(t.auth.wrongSecret);
      setSecret('');
    }
  };

  const handlePinDigit = (d: string) => {
    if (secret.length >= 6 || busy) return;
    setError('');
    const next = secret + d;
    setSecret(next);
    if (next.length === 4 && selected) {
      setBusy(true);
      dbCall('users:login', { userId: selected.id, secret: next, mode: 'pin' }).then((res) => {
        setBusy(false);
        if (res?.ok && res.user) onLogin(res.user);
        else {
          setError(t.auth.wrongSecret);
          setSecret('');
        }
      });
    }
  };

  const handleGearHostChange = (raw: string) => {
    setGearStatus({});
    const parsed = parseHostPort(raw, gearDraft.port || 4850);
    setGearDraft(p => ({
      ...p,
      host: parsed.host,
      port: parsed.extractedPort ? parsed.port : p.port,
    }));
  };

  const handleTestAndSaveServer = async (connectAfter: boolean) => {
    if (!gearDraft.host.trim() || !gearDraft.code.trim()) {
      setGearStatus({ ok: false, msg: lt.fillRequired });
      return;
    }
    setGearBusy(true);
    setGearStatus({});
    try {
      const parsed = parseHostPort(gearDraft.host, gearDraft.port || 4850);
      const cleanDraft = { ...gearDraft, host: parsed.host, port: parsed.port, mode: 'server' as const };
      setGearDraft(cleanDraft);
      await verifyServerPair(cleanDraft, selected);
      const updated = getServerConfig();
      setSrvCfg(updated);
      setSavedExists(true);
      setGearStatus({ ok: true, msg: lt.connectedOk });
      if (connectAfter) {
        connectServerWs(selected);
        await loadUsers();
        setTimeout(() => setGearOpen(false), 500);
      }
    } catch (e: any) {
      setGearStatus({ ok: false, msg: humanizeServerError(e, lang) });
    } finally {
      setGearBusy(false);
    }
  };

  const handleForgetServer = () => {
    const clean = forgetSavedServer();
    setSrvCfg(clean);
    setGearDraft(clean);
    setSavedExists(false);
    setGearStatus({ ok: true, msg: lt.forgotOk });
    loadUsers();
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex items-center justify-center p-3 sm:p-6 safe-top safe-bottom">
      <div className="relative w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-sm">
        {/* Top-right Controls: Language + Gear ⚙️ Connection Settings */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
          {onLangChange && (
            <button
              type="button"
              onClick={() => onLangChange(lang === 'uk' ? 'en' : 'uk')}
              className="h-9 px-2.5 rounded-xl border border-[#E5E7EB] bg-white/95 hover:bg-slate-50 text-xs font-bold text-slate-600"
            >
              {lang.toUpperCase()}
            </button>
          )}
          <button
            type="button"
            onClick={() => { setGearDraft(getServerConfig()); setGearStatus({}); setGearOpen(true); }}
            title={lt.connSettings}
            aria-label={lt.connSettings}
            className="w-10 h-10 rounded-xl border border-[#E5E7EB] bg-white/95 hover:bg-indigo-50 hover:border-indigo-300 text-slate-600 hover:text-indigo-600 flex items-center justify-center shadow-sm transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Left brand panel */}
        <div className="md:col-span-2 bg-gradient-to-br from-[#2563EB] to-[#4F46E5] text-white p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <img src="./icon.png" alt="Магазин Pro" className="w-14 h-14 rounded-2xl shadow-lg mb-5 bg-white/10" />
            <h1 className="text-2xl font-bold tracking-tight">Магазин Pro</h1>
            <p className="text-blue-100 text-xs sm:text-sm mt-2 leading-relaxed">{lt.brandDesc}</p>
          </div>
          <div className="space-y-2 text-xs text-blue-100 border-t border-white/20 pt-4 mt-6">
            {savedExists ? (
              <div className="flex items-center gap-2 text-white font-semibold">
                <span className={`w-2 h-2 rounded-full ${srvCfg.mode === 'server' ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                <span>{srvCfg.mode === 'server' ? `${lt.serverMode}: ${srvCfg.host}:${srvCfg.port}` : lt.localMode}</span>
              </div>
            ) : (
              <div>{lt.localHint}</div>
            )}
            <div className="text-[11px] text-blue-200">{lt.gearHint}</div>
          </div>
        </div>

        {/* Right login panel */}
        <div className="md:col-span-3 p-6 sm:p-8 flex flex-col justify-center">
          <div className="pr-20">
            <h2 className="text-xl font-semibold text-slate-900">{t.auth.title}</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 mb-4">{t.auth.subtitle}</p>
          </div>

          {/* Saved Server / Local Mode Switcher (NO IP/port prompt!) */}
          {savedExists && (
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl mb-4 w-full sm:w-fit">
              <button
                type="button"
                onClick={() => switchLoginMode('server')}
                className={`flex-1 sm:flex-initial h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  srvCfg.mode === 'server' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-600'
                }`}
              >
                <Server className="w-3.5 h-3.5" /> {lt.serverTab} ({srvCfg.host})
              </button>
              <button
                type="button"
                onClick={() => switchLoginMode('local')}
                className={`flex-1 sm:flex-initial h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  srvCfg.mode === 'local' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" /> {lt.localTab}
              </button>
            </div>
          )}

          {/* Profile picker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
            {users.map((u) => {
              const active = selected?.id === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => { setSelected(u); setSecret(''); setError(''); }}
                  className={`min-h-[52px] p-3 rounded-xl border text-left transition-colors ${
                    active ? 'border-blue-600 bg-blue-50/70' : 'border-[#E5E7EB] hover:bg-slate-50 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: u.avatar_color || '#2563EB' }}
                    >
                      {u.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{u.name}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1">
                        {u.role === 'admin' ? <ShieldCheck className="w-3 h-3 text-blue-600" /> : <UserIcon className="w-3 h-3 text-emerald-600" />}
                        {t.roles[u.role]}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
            {users.length === 0 && (
              <div className="col-span-full p-4 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                {lt.noUsersOnServer}
              </div>
            )}
          </div>

          {/* PIN / Password mode tabs */}
          <div className="flex gap-2 mb-4 bg-slate-100 p-1 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => { setMode('pin'); setSecret(''); setError(''); }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${mode === 'pin' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
            >
              <KeyRound className="w-3.5 h-3.5" /> {t.auth.pin}
            </button>
            <button
              type="button"
              onClick={() => { setMode('password'); setSecret(''); setError(''); }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 ${mode === 'password' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
            >
              <Lock className="w-3.5 h-3.5" /> {t.auth.password}
            </button>
          </div>

          {mode === 'pin' ? (
            <div>
              <div className="flex items-center justify-center gap-3 mb-4 py-1.5">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full border-2 ${
                      secret.length > i ? 'bg-blue-600 border-blue-600' : 'border-slate-300 bg-white'
                    }`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={busy}
                    onClick={() => handlePinDigit(d)}
                    className="h-12 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 active:bg-blue-50 text-base font-semibold text-slate-800"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSecret('')}
                  className="h-12 rounded-xl border border-[#E5E7EB] bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={() => handlePinDigit('0')}
                  className="h-12 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 active:bg-blue-50 text-base font-semibold text-slate-800"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => setSecret((s) => s.slice(0, -1))}
                  className="h-12 rounded-xl border border-[#E5E7EB] bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600"
                >
                  <Delete className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder={t.auth.password}
                autoFocus
                className="w-full h-11 px-3.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={busy || !secret}
                className="w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50"
              >
                {t.auth.loginBtn}
              </button>
            </form>
          )}

          {error && <div className="mt-3 text-center text-xs font-medium text-red-600">{error}</div>}

          {guestEnabled && (
            <button
              type="button"
              onClick={() => onLogin({ id: 0, name: lang === 'uk' ? 'Гість' : 'Guest', role: 'guest', avatar_color: '#6B7280' })}
              className="mt-5 w-full min-h-[44px] py-2.5 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" /> {t.auth.guestBtn}
            </button>
          )}
        </div>
      </div>

      {/* === GEAR MODAL: Налаштування підключення === */}
      {gearOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md shadow-2xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                <Server className="w-4 h-4 text-indigo-600" /> {lt.connSettings}
              </div>
              <button type="button" onClick={() => setGearOpen(false)} className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {/* 1-click Localhost Server button for Boss Laptop */}
              <button
                type="button"
                onClick={() => setGearDraft(prev => ({ ...prev, host: '127.0.0.1', port: 4850 }))}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 font-semibold flex items-center justify-center gap-2"
              >
                <Laptop className="w-4 h-4" /> {lt.thisPcBtn}
              </button>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="text-slate-500 font-semibold">{lt.ipLabel}</label>
                  <input
                    value={gearDraft.host}
                    onChange={e => handleGearHostChange(e.target.value)}
                    onPaste={e => {
                      const pasted = e.clipboardData?.getData('text');
                      if (pasted && (pasted.includes(':') || /^https?:\/\//i.test(pasted))) {
                        e.preventDefault();
                        handleGearHostChange(pasted);
                      }
                    }}
                    placeholder="192.168.1.221"
                    className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-500 font-semibold">{lt.portLabel}</label>
                  <input
                    type="number"
                    value={gearDraft.port}
                    onChange={e => setGearDraft(p => ({ ...p, port: Number(e.target.value) }))}
                    className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-slate-500 font-semibold">{lt.codeLabel}</label>
                  <input
                    value={gearDraft.code}
                    onChange={e => setGearDraft(p => ({ ...p, code: e.target.value.trim() }))}
                    placeholder="123456"
                    maxLength={6}
                    className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono tracking-widest font-bold"
                  />
                </div>
                <div>
                  <label className="text-slate-500 font-semibold">{lt.deviceLabel}</label>
                  <input
                    value={gearDraft.pcName}
                    onChange={e => setGearDraft(p => ({ ...p, pcName: e.target.value }))}
                    placeholder="Ноутбук / Телефон"
                    className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
                  />
                </div>
              </div>

              {gearStatus.msg && (
                <div className={`px-3 py-2 rounded-lg border font-medium flex items-center gap-1.5 ${
                  gearStatus.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}>
                  {gearStatus.ok && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{gearStatus.msg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={gearBusy}
                  onClick={() => handleTestAndSaveServer(false)}
                  className="h-10 px-3.5 rounded-lg border border-[#E5E7EB] hover:bg-slate-50 font-semibold text-slate-700 inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${gearBusy ? 'animate-spin' : ''}`} /> {lt.testBtn}
                </button>
                <button
                  type="button"
                  disabled={gearBusy}
                  onClick={() => handleTestAndSaveServer(true)}
                  className="flex-1 h-10 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                >
                  {lt.saveConnectBtn}
                </button>
              </div>

              {savedExists && (
                <button
                  type="button"
                  onClick={handleForgetServer}
                  className="w-full h-10 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> {lt.forgetBtn}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
