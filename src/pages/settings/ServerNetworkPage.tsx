import React, { useEffect, useState } from 'react';
import { CheckCircle2, CloudDownload, CloudUpload, HardDrive, Laptop, RefreshCw, Server, Trash2, Wifi, WifiOff } from 'lucide-react';
import {
  connectServerWs,
  disconnectServerWs,
  flushOfflineQueue,
  forgetSavedServer,
  getOfflineQueue,
  getServerConfig,
  humanizeServerError,
  parseHostPort,
  pullDatabaseFromServer,
  pushDatabaseToServer,
  saveServerConfig,
  ServerConnStatus,
  ServerNetworkConfig,
  subscribeServerStatus,
  verifyServerPair,
} from '../../lib/serverClient';
import { User } from '../../lib/types';
import { HelpTip } from '../../components/HelpTip';
import ukDict from '../../i18n/uk.json';
import enDict from '../../i18n/en.json';

interface Props {
  lang: 'uk' | 'en';
  user: User;
  onConnected: () => void;
  notify: (msg: string) => void;
}

export const ServerNetworkPage: React.FC<Props> = ({ lang, user, onConnected, notify }) => {
  const nt = (lang === 'en' ? enDict : ukDict).network;
  const [cfg, setCfg] = useState<ServerNetworkConfig>(() => getServerConfig());
  const [connStatus, setConnStatus] = useState<ServerConnStatus>('local');
  const [queueCount, setQueueCount] = useState(() => getOfflineQueue().length);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [syncDone, setSyncDone] = useState('');

  useEffect(() => {
    // Auto-fill hostname from Electron if pcName is still default
    (window.crmAPI as any)?.getHostname?.().then((info: any) => {
      if (info?.hostname && cfg.pcName === 'Ноутбук Магазин №1') {
        setCfg(prev => ({ ...prev, pcName: info.hostname }));
      }
    });
    return subscribeServerStatus(st => {
      setConnStatus(st.status);
      setQueueCount(st.queueCount);
    });
  }, []);

  const handleModeSwitch = (mode: 'local' | 'server') => {
    const next = saveServerConfig({ ...cfg, mode });
    setCfg(next);
    setErr('');
    if (mode === 'local') {
      disconnectServerWs();
      notify(nt.switchedLocal);
      onConnected();
    }
  };

  const handleHostChange = (raw: string) => {
    setErr('');
    const parsed = parseHostPort(raw, cfg.port || 4850);
    setCfg(prev => ({
      ...prev,
      host: parsed.host,
      port: parsed.extractedPort ? parsed.port : prev.port,
    }));
  };

  const handleConnect = async () => {
    if (!cfg.host.trim() || !cfg.code.trim()) {
      setErr(nt.fillRequired);
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const parsed = parseHostPort(cfg.host, cfg.port || 4850);
      const next = saveServerConfig({ ...cfg, host: parsed.host, port: parsed.port, mode: 'server' });
      setCfg(next);
      await verifyServerPair(next, user);
      connectServerWs(user);
      notify(nt.connectedOk);
      onConnected();
    } catch (e: any) {
      setErr(humanizeServerError(e, lang));
    } finally {
      setBusy(false);
    }
  };

  const handlePull = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await pullDatabaseFromServer();
      if (!r.ok) throw new Error(r.error);
      setSyncDone(nt.pullOk);
      notify(nt.pullOk);
      onConnected();
    } catch (e: any) {
      setErr(e?.message || 'Sync error');
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    setBusy(true);
    setErr('');
    try {
      const r = await pushDatabaseToServer();
      if (!r.ok) throw new Error(r.error);
      setSyncDone(nt.pushOk);
      notify(nt.pushOk);
      onConnected();
    } catch (e: any) {
      setErr(e?.message || 'Sync error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Server className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-slate-900">{nt.title}</h3>
              <HelpTip text={nt.helpTip} />
            </div>
          </div>

          <span className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 ${
            connStatus === 'online' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
            connStatus === 'offline' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
            'bg-slate-100 text-slate-600'
          }`}>
            {connStatus === 'online' ? <Wifi className="w-3.5 h-3.5" /> : connStatus === 'offline' ? <WifiOff className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
            {connStatus === 'online' ? nt.statusOnline : connStatus === 'offline' ? `${nt.statusOfflineQueue} (${queueCount})` : nt.statusLocal}
          </span>
        </div>

        {/* Mode Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleModeSwitch('local')}
            className={`p-4 rounded-xl border text-left transition-all ${cfg.mode === 'local' ? 'border-indigo-600 bg-indigo-50/70' : 'border-[#E5E7EB] hover:bg-slate-50'}`}
          >
            <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-indigo-600" /> {nt.modeLocal}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">{nt.modeLocalDesc}</div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('server')}
            className={`p-4 rounded-xl border text-left transition-all ${cfg.mode === 'server' ? 'border-indigo-600 bg-indigo-50/70' : 'border-[#E5E7EB] hover:bg-slate-50'}`}
          >
            <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Server className="w-4 h-4 text-indigo-600" /> {nt.modeServer}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">{nt.modeServerDesc}</div>
          </button>
        </div>

        {cfg.mode === 'server' && (
          <div className="space-y-4 pt-2 border-t border-[#E5E7EB]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCfg(prev => ({ ...prev, host: '127.0.0.1', port: 4850 }))}
                className="h-9 px-3.5 rounded-lg border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 font-semibold inline-flex items-center gap-1.5"
              >
                <Laptop className="w-3.5 h-3.5" /> {nt.thisPcBtn}
              </button>
              <button
                type="button"
                onClick={() => { const clean = forgetSavedServer(); setCfg(clean); notify(nt.forgotOk); onConnected(); }}
                className="h-9 px-3 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" /> {nt.forgetBtn}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-slate-500 font-semibold">{nt.hostLabel}</label>
                <input
                  value={cfg.host}
                  onChange={e => handleHostChange(e.target.value)}
                  onPaste={e => {
                    const pasted = e.clipboardData?.getData('text');
                    if (pasted && (pasted.includes(':') || /^https?:\/\//i.test(pasted))) {
                      e.preventDefault();
                      handleHostChange(pasted);
                    }
                  }}
                  placeholder="192.168.1.221"
                  className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 font-semibold">{nt.portLabel}</label>
                <input
                  type="number"
                  value={cfg.port}
                  onChange={e => setCfg(prev => ({ ...prev, port: Number(e.target.value) }))}
                  className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono"
                />
              </div>
              <div>
                <label className="text-slate-500 font-semibold">{nt.codeLabel}</label>
                <input
                  value={cfg.code}
                  onChange={e => setCfg(prev => ({ ...prev, code: e.target.value.trim() }))}
                  placeholder="123456"
                  maxLength={6}
                  className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] font-mono tracking-widest font-bold"
                />
              </div>
              <div>
                <label className="text-slate-500 font-semibold">{nt.pcNameLabel}</label>
                <input
                  value={cfg.pcName}
                  onChange={e => setCfg(prev => ({ ...prev, pcName: e.target.value }))}
                  placeholder="Ноутбук Магазин №1"
                  className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB]"
                />
              </div>
            </div>

            {err && <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">{err}</div>}
            {syncDone && (
              <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> {syncDone}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleConnect}
                className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} /> {nt.connectBtn}
              </button>

              {queueCount > 0 && (
                <button
                  type="button"
                  onClick={async () => { const r = await flushOfflineQueue(); notify(`${nt.flushed}: ${r.flushed}`); }}
                  className="h-9 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold"
                >
                  {nt.flushQueueBtn} ({queueCount})
                </button>
              )}
            </div>

            {/* Initial Sync Block */}
            <div className="p-4 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] space-y-2.5">
              <div className="font-bold text-slate-800">{nt.initialSyncTitle}</div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={handlePull} className="h-8 px-3 rounded-lg bg-white border border-indigo-200 text-indigo-700 hover:bg-indigo-50 font-semibold inline-flex items-center gap-1.5">
                  <CloudDownload className="w-3.5 h-3.5" /> {nt.pullDbBtn}
                </button>
                <button type="button" disabled={busy} onClick={handlePush} className="h-8 px-3 rounded-lg bg-white border border-[#E5E7EB] text-slate-700 hover:bg-slate-50 font-semibold inline-flex items-center gap-1.5">
                  <CloudUpload className="w-3.5 h-3.5" /> {nt.pushDbBtn}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
