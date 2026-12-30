import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '../../lib/format';
import { HelpTip } from '../../components/HelpTip';
import ukDict from '../../i18n/uk.json';
import enDict from '../../i18n/en.json';

interface Props {
  lang: 'uk' | 'en';
  settings: Record<string, string>;
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  onUpdateBadgeChange?: (hasUpdate: boolean) => void;
  notify: (msg: string) => void;
}

const APP_FALLBACK_VERSION = '2.3.0';

function compareSemver(a: string, b: string) {
  const pa = a.replace(/^v/, '').split('.').map(Number);
  const pb = b.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

export const UpdatesPage: React.FC<Props> = ({ lang, settings, onSaveSettings, onUpdateBadgeChange, notify }) => {
  const ut = (lang === 'en' ? enDict : ukDict).updates;
  const [appVersion, setAppVersion] = useState(APP_FALLBACK_VERSION);
  const [status, setStatus] = useState<'idle' | 'checking' | 'available' | 'downloading' | 'downloaded' | 'up-to-date' | 'error'>('idle');
  const [remoteVersion, setRemoteVersion] = useState('');
  const [releaseUrl, setReleaseUrl] = useState('https://github.com/VTsesak/magazyn-pro/releases');
  const [percent, setPercent] = useState(0);
  const [errMsg, setErrMsg] = useState('');

  const autoWeekly = settings.auto_update_weekly !== '0';
  const lastChecked = settings.last_update_check || '';

  useEffect(() => {
    const updater = (window.crmAPI as any)?.updater;
    if (!updater) return;
    updater.getVersion?.().then((v: string) => { if (v) setAppVersion(v); });
    const unsub = updater.onEvent?.((ev: any) => {
      if (ev.status === 'checking') setStatus('checking');
      if (ev.status === 'available') {
        setStatus('available');
        setRemoteVersion(ev.version || '');
        onUpdateBadgeChange?.(true);
      }
      if (ev.status === 'up-to-date') {
        setStatus('up-to-date');
        setRemoteVersion(ev.version || appVersion);
        onUpdateBadgeChange?.(false);
      }
      if (ev.status === 'downloading') {
        setStatus('downloading');
        setPercent(Number(ev.percent || 0));
      }
      if (ev.status === 'downloaded') {
        setStatus('downloaded');
        setRemoteVersion(ev.version || remoteVersion);
        onUpdateBadgeChange?.(true);
      }
      if (ev.status === 'error') {
        setStatus('error');
        setErrMsg(ev.message || 'Error');
      }
    });
    return () => { if (typeof unsub === 'function') unsub(); };
  }, []);

  const checkGithubReleaseFallback = async () => {
    const res = await fetch('https://api.github.com/repos/VTsesak/magazyn-pro/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
    const data = await res.json();
    const tag = String(data.tag_name || '').replace(/^v/, '');
    if (data.html_url) setReleaseUrl(data.html_url);
    if (tag && compareSemver(tag, appVersion) > 0) {
      setRemoteVersion(tag);
      setStatus('available');
      onUpdateBadgeChange?.(true);
    } else {
      setRemoteVersion(tag || appVersion);
      setStatus('up-to-date');
      onUpdateBadgeChange?.(false);
    }
  };

  const handleCheck = async () => {
    setStatus('checking');
    setErrMsg('');
    const now = new Date().toISOString();
    await onSaveSettings({ last_update_check: now });
    try {
      const updater = (window.crmAPI as any)?.updater;
      if (updater) {
        const res = await updater.check();
        if (res?.status === 'dev') {
          await checkGithubReleaseFallback();
          return;
        }
        if (res?.ok === false) {
          await checkGithubReleaseFallback();
        }
      } else {
        await checkGithubReleaseFallback();
      }
    } catch (e: any) {
      setStatus('error');
      setErrMsg(e?.message || 'Offline');
    }
  };

  const handleDownload = async () => {
    const updater = (window.crmAPI as any)?.updater;
    if (updater) {
      setStatus('downloading');
      setPercent(5);
      const res = await updater.download();
      if (res?.ok === false) {
        window.open(releaseUrl, '_blank');
      }
    } else {
      window.open(releaseUrl, '_blank');
      notify(ut.openedGithub);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <RefreshCw className={`w-5 h-5 ${status === 'checking' ? 'animate-spin' : ''}`} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-slate-900">{ut.title}</h3>
                <HelpTip text={ut.helpTip} />
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                <span>{ut.currentVersion}: <b className="text-slate-800 font-mono">Магазин Pro v{appVersion}</b></span>
                {lastChecked && <span>· {ut.lastChecked}: {formatDateTime(lastChecked)}</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {status === 'available' && (
              <button
                type="button"
                onClick={handleDownload}
                className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> {ut.downloadBtn} v{remoteVersion}
              </button>
            )}
            {status === 'downloaded' && (
              <button
                type="button"
                onClick={() => (window.crmAPI as any)?.updater?.install?.()}
                className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
              >
                {ut.restartInstall}
              </button>
            )}
            <button
              type="button"
              disabled={status === 'checking'}
              onClick={handleCheck}
              className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${status === 'checking' ? 'animate-spin' : ''}`} />
              {status === 'checking' ? ut.checking : ut.checkBtn}
            </button>
          </div>
        </div>

        {/* Status Feedback & Progress Bar */}
        {status === 'downloading' && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-indigo-700">
              <span>{ut.downloading}</span>
              <span>{percent}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-600 transition-all" style={{ width: `${Math.max(4, percent)}%` }} />
            </div>
          </div>
        )}

        {status === 'up-to-date' && (
          <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{ut.upToDate} (v{remoteVersion || appVersion})</span>
          </div>
        )}

        {status === 'available' && (
          <div className="px-4 py-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium flex items-center justify-between gap-2">
            <span>{ut.newAvailable}: <b>v{remoteVersion}</b></span>
            <a href={releaseUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline font-semibold">
              GitHub <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {status === 'error' && (
          <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {ut.errorPrefix}: {errMsg}
          </div>
        )}

        {/* Weekly auto-check toggle */}
        <div className="flex items-center justify-between pt-2">
          <div>
            <div className="text-xs font-semibold text-slate-800">{ut.autoWeekly}</div>
            <div className="text-[11px] text-slate-500">{ut.autoWeeklySub}</div>
          </div>
          <button
            type="button"
            onClick={() => onSaveSettings({ auto_update_weekly: autoWeekly ? '0' : '1' }).then(() => notify(ut.saved))}
            className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${autoWeekly ? 'bg-indigo-600' : 'bg-slate-200'}`}
          >
            <span className={`w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-all ${autoWeekly ? 'left-5' : 'left-0.5'}`} />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] flex items-start gap-2.5 text-xs text-slate-600">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{ut.dbSafeNote}</span>
        </div>
      </div>
    </div>
  );
};
