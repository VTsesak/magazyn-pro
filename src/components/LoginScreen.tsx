import React, { useEffect, useState } from 'react';
import { Lock, User as UserIcon, Eye, ShieldCheck, KeyRound, Delete } from 'lucide-react';
import { User } from '../lib/types';
import { dbCall } from '../lib/api';
import { Lang, TRANSLATIONS } from '../i18n/translations';

interface Props {
  lang: Lang;
  guestEnabled: boolean;
  onLogin: (user: User) => void;
}

export const LoginScreen: React.FC<Props> = ({ lang, guestEnabled, onLogin }) => {
  const t = TRANSLATIONS[lang];
  const [users, setUsers] = useState<User[]>([]);
  const [selected, setSelected] = useState<User | null>(null);
  const [mode, setMode] = useState<'pin' | 'password'>('pin');
  const [secret, setSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dbCall('users:listPublic').then((list: User[]) => {
      setUsers(list || []);
      if (list && list.length > 0) setSelected(list[0]);
    });
  }, []);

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
    if (secret.length >= 6) return;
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

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex items-center justify-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 bg-white rounded-2xl border border-[#E5E7EB] overflow-hidden shadow-sm">
        {/* Left brand panel */}
        <div className="md:col-span-2 bg-[#2563EB] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center mb-6">
              <div className="grid grid-cols-2 gap-1">
                <span className="w-2 h-2 rounded-full bg-white" />
                <span className="w-2 h-2 rounded-full bg-white/75" />
                <span className="w-2 h-2 rounded-full bg-white/75" />
                <span className="w-2 h-2 rounded-full bg-white" />
              </div>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Магазин Pro</h1>
            <p className="text-blue-100 text-sm mt-2 leading-relaxed">
              {lang === 'uk'
                ? 'Офлайн десктоп-система для магазину з інтегрованим Переоблік PRO та ролями доступу.'
                : 'Offline desktop store CRM with integrated Stocktake PRO and role-based access.'}
            </p>
          </div>
          <div className="space-y-2 text-xs text-blue-100 border-t border-white/20 pt-4 mt-8">
            <div className="font-semibold text-white">
              {lang === 'uk' ? 'Тестові доступи (за замовчуванням):' : 'Default test credentials:'}
            </div>
            <div>Admin: PIN <code className="bg-white/20 px-1.5 py-0.5 rounded">1111</code> · pass <code className="bg-white/20 px-1.5 py-0.5 rounded">admin123</code></div>
            <div>Staff: PIN <code className="bg-white/20 px-1.5 py-0.5 rounded">2222</code> · pass <code className="bg-white/20 px-1.5 py-0.5 rounded">staff123</code></div>
          </div>
        </div>

        {/* Right login panel */}
        <div className="md:col-span-3 p-8 flex flex-col justify-center">
          <h2 className="text-xl font-semibold text-slate-900">{t.auth.title}</h2>
          <p className="text-sm text-slate-500 mt-1 mb-5">{t.auth.subtitle}</p>

          {/* Profile picker */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
            {users.map((u) => {
              const active = selected?.id === u.id;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => { setSelected(u); setSecret(''); setError(''); }}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/70'
                      : 'border-[#E5E7EB] hover:bg-slate-50 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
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
          </div>

          {/* Mode tabs */}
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
              <div className="flex items-center justify-center gap-3 mb-4 py-2">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full border-2 ${
                      secret.length > i ? 'bg-blue-600 border-blue-600' : 'border-slate-300 bg-white'
                    }`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2 max-w-[240px] mx-auto">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={busy}
                    onClick={() => handlePinDigit(d)}
                    className="h-11 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 text-base font-semibold text-slate-800"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSecret('')}
                  className="h-11 rounded-xl border border-[#E5E7EB] bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-600"
                >
                  C
                </button>
                <button
                  type="button"
                  onClick={() => handlePinDigit('0')}
                  className="h-11 rounded-xl border border-[#E5E7EB] bg-white hover:bg-slate-50 text-base font-semibold text-slate-800"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => setSecret((s) => s.slice(0, -1))}
                  className="h-11 rounded-xl border border-[#E5E7EB] bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600"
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
                className="w-full h-10 px-3.5 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={busy || !secret}
                className="w-full h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium disabled:opacity-50"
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
              className="mt-5 w-full py-2.5 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" /> {t.auth.guestBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
