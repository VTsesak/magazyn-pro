import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, ShieldCheck, Store, Trash2, Users } from 'lucide-react';
import uk from '../i18n/uk.json';
import en from '../i18n/en.json';
import { dbCall } from '../lib/api';
import { User } from '../lib/types';

interface Props {
  initialLang: 'uk' | 'en';
  onLangChange: (lang: 'uk' | 'en') => void;
  onComplete: (user: User, settingsPatch: Record<string, string>) => void;
}

export const FirstRunWizard: React.FC<Props> = ({ initialLang, onLangChange, onComplete }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [lang, setLang] = useState<'uk' | 'en'>(initialLang);
  const dict = lang === 'en' ? en : uk;
  const w = dict.wizard;

  const [storeName, setStoreName] = useState('Магазин Pro');
  const [country, setCountry] = useState('Україна (+380)');
  const [currency, setCurrency] = useState('₴');

  const [adminName, setAdminName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const [staffList, setStaffList] = useState<Array<{ name: string; role: 'staff' | 'admin'; pin: string }>>([]);
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<'staff' | 'admin'>('staff');
  const [staffPin, setStaffPin] = useState('');

  const chooseLang = (l: 'uk' | 'en') => {
    setLang(l);
    onLangChange(l);
    if (l === 'en' && storeName === 'Магазин Pro') setStoreName('Magazyn Pro');
    if (l === 'uk' && storeName === 'Magazyn Pro') setStoreName('Магазин Pro');
  };

  const nextFromAdmin = () => {
    if (!adminName.trim() || password.length < 4) {
      setError(w.pwRequired);
      return;
    }
    if (password !== confirmPw) {
      setError(w.pwMismatch);
      return;
    }
    setError('');
    setStep(4);
  };

  const handleFinish = async () => {
    const patch = {
      lang,
      store_name: storeName.trim() || (lang === 'en' ? 'Magazyn Pro' : 'Магазин Pro'),
      store_country: country,
      currency,
      store_logo_initials: (storeName.trim().slice(0, 2) || 'MP').toUpperCase(),
      setup_completed: '1',
    };
    await dbCall('settings:setMany', { values: patch });
    const createdAdmin = await dbCall('users:create', {
      name: adminName.trim(),
      role: 'admin',
      password,
      pin: pin || '1111',
      avatar_color: '#2563EB',
    });
    for (const s of staffList) {
      await dbCall('users:create', {
        name: s.name,
        role: s.role,
        password: s.pin || '1234',
        pin: s.pin || '1234',
        avatar_color: s.role === 'admin' ? '#6366F1' : '#10B981',
      });
    }
    onComplete(
      {
        id: createdAdmin?.id || 1,
        name: adminName.trim(),
        role: 'admin',
        avatar_color: '#2563EB',
      },
      patch
    );
  };

  return (
    <div className="min-h-screen bg-[#F9FAFB] flex items-center justify-center p-6">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E5E7EB] shadow-sm overflow-hidden">
        {/* Progress Header */}
        <div className="px-7 py-5 bg-[#F9FAFB] border-b border-[#E5E7EB] flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-slate-900">{w.title}</h1>
            <div className="text-xs text-slate-500 mt-0.5">{w.stepOf.replace('{n}', String(step))}</div>
          </div>
          <div className="flex gap-1.5">
            {[1, 2, 3, 4].map(n => (
              <div key={n} className={`h-1.5 w-8 rounded-full ${step >= n ? 'bg-indigo-600' : 'bg-slate-200'}`} />
            ))}
          </div>
        </div>

        <div className="p-7 space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{w.step1Title}</h2>
                <p className="text-xs text-slate-500 mt-1">{w.step1Sub}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => chooseLang('uk')}
                  className={`p-6 rounded-xl border-2 text-left transition-all ${lang === 'uk' ? 'border-indigo-600 bg-indigo-50/60' : 'border-[#E5E7EB] hover:bg-slate-50'}`}
                >
                  <div className="text-2xl mb-2">🇺🇦</div>
                  <div className="text-sm font-bold text-slate-900">Українська</div>
                  <div className="text-xs text-slate-500 mt-0.5">Основна мова системи</div>
                </button>
                <button
                  type="button"
                  onClick={() => chooseLang('en')}
                  className={`p-6 rounded-xl border-2 text-left transition-all ${lang === 'en' ? 'border-indigo-600 bg-indigo-50/60' : 'border-[#E5E7EB] hover:bg-slate-50'}`}
                >
                  <div className="text-2xl mb-2">🇬🇧</div>
                  <div className="text-sm font-bold text-slate-900">English</div>
                  <div className="text-xs text-slate-500 mt-0.5">Full English interface</div>
                </button>
              </div>
              <div className="flex justify-end pt-2">
                <button onClick={() => setStep(2)} className="h-10 px-5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5">
                  {w.next} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center"><Store className="w-5 h-5" /></div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{w.step2Title}</h2>
                  <p className="text-slate-500">{w.step2Sub}</p>
                </div>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-slate-500 font-medium">{w.storeName}</label>
                  <input value={storeName} onChange={e => setStoreName(e.target.value)} className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-500 font-medium">{w.country}</label>
                    <select value={country} onChange={e => setCountry(e.target.value)} className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-white">
                      <option>Україна (+380)</option><option>Poland (+48)</option><option>Germany (+49)</option><option>USA (+1)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-500 font-medium">{w.currency}</label>
                    <select value={currency} onChange={e => setCurrency(e.target.value)} className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-white">
                      <option value="₴">UAH (₴)</option><option value="$">USD ($)</option><option value="€">EUR (€)</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <button onClick={() => setStep(1)} className="h-10 px-4 rounded-lg border border-[#E5E7EB] flex items-center gap-1.5"><ArrowLeft className="w-4 h-4" /> {w.back}</button>
                <button onClick={() => setStep(3)} className="h-10 px-5 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1.5">{w.next} <ArrowRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{w.step3Title}</h2>
                  <p className="text-slate-500">{w.step3Sub}</p>
                </div>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-slate-500 font-medium">{w.adminName}</label>
                  <input value={adminName} onChange={e => setAdminName(e.target.value)} placeholder={lang === 'en' ? 'John (Owner)' : 'Вадим (Власник)'} className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-500 font-medium">{w.password}</label>
                    <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
                  </div>
                  <div>
                    <label className="text-slate-500 font-medium">{w.confirmPassword}</label>
                    <input type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} className="w-full h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
                  </div>
                </div>
                <div>
                  <label className="text-slate-500 font-medium">{w.pinOptional}</label>
                  <input maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} placeholder="1111" className="w-36 h-10 px-3 mt-1 rounded-lg border border-[#E5E7EB] font-mono tracking-widest" />
                </div>
                {error && <div className="text-rose-600 font-medium">{error}</div>}
              </div>
              <div className="flex justify-between pt-2">
                <button onClick={() => setStep(2)} className="h-10 px-4 rounded-lg border border-[#E5E7EB] flex items-center gap-1.5"><ArrowLeft className="w-4 h-4" /> {w.back}</button>
                <button onClick={nextFromAdmin} className="h-10 px-5 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1.5">{w.next} <ArrowRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center"><Users className="w-5 h-5" /></div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">{w.step4Title}</h2>
                  <p className="text-slate-500">{w.step4Sub}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <input value={staffName} onChange={e => setStaffName(e.target.value)} placeholder={lang === 'en' ? 'Employee name' : 'Імʼя працівника'} className="flex-1 min-w-[160px] h-9 px-3 rounded-lg border border-[#E5E7EB]" />
                <select value={staffRole} onChange={e => setStaffRole(e.target.value as any)} className="h-9 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">
                  <option value="staff">{dict.roles.staff}</option>
                  <option value="admin">{dict.roles.admin}</option>
                </select>
                <input maxLength={4} value={staffPin} onChange={e => setStaffPin(e.target.value.replace(/\D/g, ''))} placeholder="PIN" className="w-20 h-9 px-2 rounded-lg border border-[#E5E7EB] font-mono" />
                <button
                  type="button"
                  onClick={() => {
                    if (!staffName.trim()) return;
                    setStaffList(prev => [...prev, { name: staffName.trim(), role: staffRole, pin: staffPin || '2222' }]);
                    setStaffName(''); setStaffPin('');
                  }}
                  className="h-9 px-3 rounded-lg bg-slate-900 text-white font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> {w.addStaffBtn.replace('+ ', '')}
                </button>
              </div>

              {staffList.length > 0 && (
                <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB] rounded-lg">
                  {staffList.map((s, i) => (
                    <div key={i} className="px-3 py-2 flex items-center justify-between">
                      <span><b>{s.name}</b> · {dict.roles[s.role]} · PIN {s.pin}</span>
                      <button onClick={() => setStaffList(prev => prev.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap justify-between gap-2 pt-3 border-t border-[#E5E7EB]">
                <button onClick={() => setStep(3)} className="h-10 px-4 rounded-lg border border-[#E5E7EB] flex items-center gap-1.5"><ArrowLeft className="w-4 h-4" /> {w.back}</button>
                <div className="flex gap-2">
                  <button onClick={handleFinish} className="h-10 px-4 rounded-lg border border-[#E5E7EB] text-slate-600 font-medium">{w.skipBtn}</button>
                  <button onClick={handleFinish} className="h-10 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5">
                    <Check className="w-4 h-4" /> {w.finish}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
