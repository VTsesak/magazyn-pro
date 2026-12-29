import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { dbCall } from '../lib/api';
import { Lang, TRANSLATIONS } from '../i18n/translations';

interface Props {
  open: boolean;
  lang: Lang;
  actionLabel?: string;
  onCancel: () => void;
  onVerified: () => void;
}

export const AdminLockModal: React.FC<Props> = ({ open, lang, actionLabel, onCancel, onVerified }) => {
  const t = TRANSLATIONS[lang];
  const [secret, setSecret] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    const res = await dbCall('users:verifyAdmin', { secret });
    setBusy(false);
    if (res?.ok) {
      setSecret('');
      onVerified();
    } else {
      setErr(t.auth.wrongSecret);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-sm p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{t.auth.adminRequired}</h3>
              <p className="text-xs text-slate-500 mt-0.5">{actionLabel || t.auth.adminRequiredDesc}</p>
            </div>
          </div>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <input
            type="password"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder="PIN (1111) / admin123"
            autoFocus
            className="w-full h-10 px-3 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          {err && <div className="text-xs text-red-600 font-medium">{err}</div>}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onCancel} className="px-3.5 py-2 rounded-lg border border-[#E5E7EB] text-xs font-medium text-slate-700 hover:bg-slate-50">
              {t.auth.cancel}
            </button>
            <button type="submit" disabled={busy || !secret} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50">
              {t.auth.confirm}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
