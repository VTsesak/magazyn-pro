import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Barcode, CheckCircle2, EyeOff, Lock, Plus, RotateCcw, Send, ShieldCheck, Undo2, Volume2, VolumeX, AlertTriangle, Printer } from 'lucide-react';
import { Stocktake, StocktakeItem, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { playScanBeep } from '../lib/audio';
import { buildStocktakeActHtml, formatDateTime, printDocumentHtml } from '../lib/format';
import { Lang } from '../i18n/translations';

interface Props {
  lang: Lang;
  user: User;
  storeName: string;
  soundEnabled: boolean;
  blindForStaff: boolean;
  onApproved: () => void;
  requireAdmin: (label: string, action: () => void) => void;
}

interface RecentScan {
  itemId: number;
  name: string;
  delta: number;
  prevQty: number;
  newQty: number;
  source: 'scanner' | 'manual';
  ts: string;
}

export const StocktakeProPanel: React.FC<Props> = ({ lang, user, storeName, soundEnabled, blindForStaff, onApproved, requireAdmin }) => {
  const isAdmin = user.role === 'admin';
  const [list, setList] = useState<Stocktake[]>([]);
  const [active, setActive] = useState<Stocktake | null>(null);
  const [items, setItems] = useState<StocktakeItem[]>([]);
  const [scanInput, setScanInput] = useState('');
  const [multiplier, setMultiplier] = useState(1);
  const [filter, setFilter] = useState<'all' | 'pending' | 'matched' | 'diff' | 'discontinued'>('all');
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);
  const [flashClass, setFlashClass] = useState('');
  const [soundOn, setSoundOn] = useState(soundEnabled);
  const [newTitle, setNewTitle] = useState('');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizWarehouse, setWizWarehouse] = useState('Основний склад');
  const [wizCategory, setWizCategory] = useState('Всі категорії');
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isBlind = !isAdmin && (blindForStaff || Boolean(active?.blind_mode));

  const loadList = async (openId?: number) => {
    const rows: Stocktake[] = (await dbCall('stocktakes:list')) || [];
    setList(rows);
    const targetId = openId || active?.id || rows[0]?.id;
    if (targetId) {
      const full = await dbCall('stocktakes:get', { id: targetId });
      if (full) {
        setActive(full);
        setItems(full.items || []);
      }
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && recentScans.length > 0 && active?.status !== 'approved') {
        e.preventDefault();
        handleUndo();
      } else if (e.key === 'F4') {
        e.preventDefault();
        setMultiplier(m => (m === 1 ? 10 : m === 10 ? 20 : 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [recentScans, active]);

  const triggerFlash = (cls: string) => {
    setFlashClass(cls);
    setTimeout(() => setFlashClass(''), 360);
  };

  const handleCreateStocktake = async () => {
    const title = newTitle.trim() || (lang === 'uk' ? `Переоблік від ${new Date().toLocaleDateString('uk-UA')}` : `Stocktake ${new Date().toLocaleDateString('en-US')}`);
    const res = await dbCall('stocktakes:create', { title, blind_mode: blindForStaff ? 1 : 0, __user: user });
    setNewTitle('');
    if (res?.id) await loadList(res.id);
  };

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || active.status === 'approved') return;
    const raw = scanInput.trim();
    if (!raw) return;

    // Multiplier shortcut like *20
    if (/^\*\d+$/.test(raw)) {
      const n = Math.max(1, Math.min(999, parseInt(raw.slice(1), 10)));
      setMultiplier(n);
      setScanInput('');
      setBannerMsg({ type: 'ok', text: lang === 'uk' ? `Множник встановлено: ×${n}` : `Multiplier set: ×${n}` });
      return;
    }

    const low = raw.toLowerCase();
    const match = items.find(
      it => (it.barcode && it.barcode.toLowerCase() === low) || (it.sku && it.sku.toLowerCase() === low) || it.name.toLowerCase().includes(low)
    );

    if (!match) {
      playScanBeep('error', soundOn);
      triggerFlash('flash-err');
      setBannerMsg({ type: 'err', text: lang === 'uk' ? `Товар «${raw}» не знайдено. Натисніть "+ Новий" щоб додати.` : `Item "${raw}" not found.` });
      return;
    }

    if (match.is_discontinued && !match.was_restored) {
      playScanBeep('overstock', soundOn);
      triggerFlash('flash-warn');
      const ok = window.confirm(
        lang === 'uk'
          ? `Увага! «${match.name}» має статус ЗНЯТИЙ з обліку. Поновити та додати +${multiplier} шт.?`
          : `Warning! "${match.name}" is DISCONTINUED. Restore and add +${multiplier} pcs?`
      );
      if (!ok) {
        setScanInput('');
        return;
      }
      await applyQtyChange(match, Number(match.actual_qty) + multiplier, 'scanner', 1);
      setScanInput('');
      return;
    }

    await applyQtyChange(match, Number(match.actual_qty) + multiplier, 'scanner', 0);
    setScanInput('');
    if (multiplier !== 1) setMultiplier(1);
    inputRef.current?.focus();
  };

  const applyQtyChange = async (it: StocktakeItem, newQty: number, source: 'scanner' | 'manual', wasRestored = 0) => {
    const safeQty = Math.max(0, newQty);
    const delta = safeQty - Number(it.actual_qty);
    await dbCall('stocktakes:updateItem', {
      item_id: it.id,
      actual_qty: safeQty,
      scan_source: source,
      was_restored: wasRestored,
      __user: user,
    });

    setItems(prev =>
      prev.map(x => (x.id === it.id ? { ...x, actual_qty: safeQty, scan_source: source, was_restored: wasRestored || x.was_restored } : x))
    );
    setActive(prev =>
      prev
        ? {
            ...prev,
            scanner_count: prev.scanner_count + (source === 'scanner' ? 1 : 0),
            manual_count: prev.manual_count + (source === 'manual' ? 1 : 0),
          }
        : prev
    );
    setRecentScans(prev => [{ itemId: it.id, name: it.name, delta, prevQty: Number(it.actual_qty), newQty: safeQty, source, ts: new Date().toLocaleTimeString('uk-UA') }, ...prev].slice(0, 5));

    if (safeQty === it.expected_qty) {
      playScanBeep('complete', soundOn);
      triggerFlash('flash-ok');
    } else if (safeQty > it.expected_qty) {
      playScanBeep('overstock', soundOn);
      triggerFlash('flash-warn');
    } else {
      playScanBeep('scan', soundOn);
      triggerFlash('flash-ok');
    }
    setBannerMsg({ type: 'ok', text: `${it.name}: ${safeQty} (очік. ${isBlind ? '?' : it.expected_qty})` });
  };

  const handleUndo = async () => {
    const last = recentScans[0];
    if (!last) return;
    await dbCall('stocktakes:updateItem', { item_id: last.itemId, actual_qty: last.prevQty, scan_source: 'manual', __user: user });
    setItems(prev => prev.map(x => (x.id === last.itemId ? { ...x, actual_qty: last.prevQty } : x)));
    setRecentScans(prev => prev.slice(1));
    playScanBeep('undo', soundOn);
  };

  const handleAddUnknownItem = async () => {
    if (!active || !scanInput.trim()) return;
    const val = scanInput.trim();
    const res = await dbCall('stocktakes:addNewItem', {
      stocktake_id: active.id,
      barcode: /^\d+$/.test(val) ? val : '',
      name: /^\d+$/.test(val) ? `Новий товар ${val}` : val,
      qty: multiplier,
      __user: user,
    });
    if (res?.ok) {
      playScanBeep('scan', soundOn);
      setScanInput('');
      await loadList(active.id);
    }
  };

  const stats = useMemo(() => {
    const activeItems = items.filter(i => !i.is_discontinued || i.was_restored);
    const totalExpected = activeItems.reduce((s, i) => s + Number(i.expected_qty || 0), 0);
    const totalActual = activeItems.reduce((s, i) => s + Number(i.actual_qty || 0), 0);
    const matched = activeItems.filter(i => Number(i.actual_qty) === Number(i.expected_qty)).length;
    const diffCount = activeItems.filter(i => Number(i.actual_qty) !== Number(i.expected_qty)).length;
    const totalActions = (active?.scanner_count || 0) + (active?.manual_count || 0);
    const honestyPct = totalActions > 0 ? Math.round(((active?.scanner_count || 0) / totalActions) * 100) : 100;
    const progressPct = activeItems.length ? Math.round((activeItems.filter(i => i.actual_qty > 0).length / activeItems.length) * 100) : 0;
    return { totalExpected, totalActual, matched, diffCount, honestyPct, progressPct, totalCount: activeItems.length };
  }, [items, active]);

  const filteredItems = items.filter(it => {
    if (filter === 'discontinued') return Boolean(it.is_discontinued && !it.was_restored);
    if (filter === 'matched') return Number(it.actual_qty) === Number(it.expected_qty);
    if (filter === 'diff') return Number(it.actual_qty) !== Number(it.expected_qty) && (!it.is_discontinued || it.was_restored);
    if (filter === 'pending') return Number(it.actual_qty) === 0 && !it.is_discontinued;
    return true;
  });

  const handleApprove = () => {
    if (!active) return;
    requireAdmin(lang === 'uk' ? 'Затвердити переоблік і оновити залишки на складі?' : 'Approve stocktake and update inventory stock?', async () => {
      await dbCall('stocktakes:approve', { id: active.id, comment: 'Затверджено адміністратором', __user: user });
      await loadList(active.id);
      onApproved();
      setBannerMsg({ type: 'ok', text: lang === 'uk' ? 'Переоблік затверджено! Залишки на складі оновлено.' : 'Stocktake approved! Stock updated.' });
    });
  };

  return (
    <div className={`space-y-4 ${flashClass}`}>
      {/* Header & Session picker */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Переоблік PRO</h3>
              {isBlind && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-semibold">
                  <EyeOff className="w-3 h-3" /> {lang === 'uk' ? 'Сліпий режим' : 'Blind mode'}
                </span>
              )}
              {active?.status === 'approved' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                  <Lock className="w-3 h-3" /> {lang === 'uk' ? 'Затверджено' : 'Approved'}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500">
              {active ? `${active.title} · ${formatDateTime(active.started_at)}` : lang === 'uk' ? 'Оберіть або створіть переоблік' : 'Select or create a stocktake'}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={active?.id || ''}
            onChange={e => loadList(Number(e.target.value))}
            className="h-9 px-3 rounded-lg border border-[#E5E7EB] text-xs bg-white"
          >
            {list.map(st => (
              <option key={st.id} value={st.id}>{st.title} ({st.status})</option>
            ))}
          </select>
          <input
            value={newTitle}
            onChange={e => setNewTitle(e.target.value)}
            placeholder={lang === 'uk' ? 'Назва нової ревізії...' : 'New session title...'}
            className="h-9 px-3 rounded-lg border border-[#E5E7EB] text-xs w-44"
          />
          <button onClick={() => setWizardOpen(true)} className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Почати новий переоблік
          </button>
          <button
            onClick={() => setSoundOn(s => !s)}
            className="h-9 w-9 rounded-lg border border-[#E5E7EB] flex items-center justify-center text-slate-600 hover:bg-slate-50"
            title={soundOn ? 'Sound ON' : 'Sound OFF'}
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-600" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
        </div>
      </div>

      {/* Omnibox scanner + multiplier + metrics */}
      {active && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-3.5">
              <div className="text-[11px] text-slate-500">{lang === 'uk' ? 'Прогрес сканування' : 'Progress'}</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{stats.progressPct}%</div>
              <div className="h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                <div className="h-full bg-blue-600 rounded-full" style={{ width: `${stats.progressPct}%` }} />
              </div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-3.5">
              <div className="text-[11px] text-slate-500">{lang === 'uk' ? 'Факт / Облік' : 'Actual / Expected'}</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {stats.totalActual} / {isBlind ? '•••' : stats.totalExpected}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">{stats.totalCount} {lang === 'uk' ? 'активних позицій' : 'active SKUs'}</div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-3.5">
              <div className="text-[11px] text-slate-500">{lang === 'uk' ? 'Розбіжності' : 'Discrepancies'}</div>
              <div className="text-xl font-bold text-amber-600 mt-1">{isBlind ? '•••' : stats.diffCount}</div>
              <div className="text-[11px] text-emerald-600 mt-1">{lang === 'uk' ? `Зійшлося: ${isBlind ? '?' : stats.matched}` : `Matched: ${isBlind ? '?' : stats.matched}`}</div>
            </div>
            <div className="bg-white rounded-xl border border-[#E5E7EB] p-3.5">
              <div className="text-[11px] text-slate-500">{lang === 'uk' ? 'Індикатор чесності' : 'Honesty index'}</div>
              <div className="text-xl font-bold text-emerald-600 mt-1 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> {stats.honestyPct}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {lang === 'uk' ? `Сканер: ${active.scanner_count} · Ручний: ${active.manual_count}` : `Scan: ${active.scanner_count} · Manual: ${active.manual_count}`}
              </div>
            </div>
          </div>

          {/* Scanner Omnibox */}
          <form onSubmit={handleScanSubmit} className="bg-white rounded-xl border border-[#E5E7EB] p-3 flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[220px] relative">
              <Barcode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                value={scanInput}
                onChange={e => setScanInput(e.target.value)}
                disabled={active.status === 'approved'}
                placeholder={lang === 'uk' ? 'Скануйте штрихкод, SKU, назву або введіть *20 для множника...' : 'Scan barcode, SKU, name, or type *20 multiplier...'}
                className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#E5E7EB] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 disabled:bg-slate-50"
              />
            </div>
            <button
              type="button"
              onClick={() => setMultiplier(m => (m === 1 ? 5 : m === 5 ? 10 : m === 10 ? 20 : 1))}
              className={`h-10 px-3 rounded-lg border text-xs font-bold ${multiplier > 1 ? 'bg-blue-50 border-blue-300 text-blue-700' : 'border-[#E5E7EB] text-slate-600'}`}
              title="F4"
            >
              ×{multiplier} (F4)
            </button>
            <button type="submit" disabled={active.status === 'approved'} className="h-10 px-4 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50">
              {lang === 'uk' ? 'Додати пік' : 'Scan'}
            </button>
            <button type="button" onClick={handleAddUnknownItem} disabled={active.status === 'approved' || !scanInput.trim()} className="h-10 px-3 rounded-lg border border-[#E5E7EB] text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40">
              + {lang === 'uk' ? 'Новий товар' : 'New item'}
            </button>
          </form>

          {bannerMsg && (
            <div className={`px-3.5 py-2 rounded-lg text-xs font-medium border flex items-center justify-between ${
              bannerMsg.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
              bannerMsg.type === 'warn' ? 'bg-amber-50 border-amber-200 text-amber-800' :
              'bg-red-50 border-red-200 text-red-700'
            }`}>
              <span>{bannerMsg.text}</span>
              <button onClick={() => setBannerMsg(null)} className="opacity-60 hover:opacity-100">×</button>
            </div>
          )}

          {/* Last 5 scans strip + Undo */}
          {recentScans.length > 0 && (
            <div className="bg-white rounded-xl border border-[#E5E7EB] px-3.5 py-2 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">{lang === 'uk' ? 'Останні піки:' : 'Last scans:'}</span>
              {recentScans.map((s, idx) => (
                <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-[11px] text-slate-700">
                  <span className="truncate max-w-[140px]">{s.name}</span>
                  <b className="text-blue-600">{s.delta >= 0 ? `+${s.delta}` : s.delta}</b>
                </span>
              ))}
              {active.status !== 'approved' && (
                <button onClick={handleUndo} className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                  <Undo2 className="w-3.5 h-3.5" /> Ctrl+Z
                </button>
              )}
            </div>
          )}

          {/* Filter pills & actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'pending', 'matched', 'diff', 'discontinued'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${filter === f ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-[#E5E7EB] hover:bg-slate-50'}`}
                >
                  {f === 'all' ? (lang === 'uk' ? 'Усі' : 'All') :
                   f === 'pending' ? (lang === 'uk' ? 'Не пораховано' : 'Pending') :
                   f === 'matched' ? (lang === 'uk' ? 'Зійшлося' : 'Matched') :
                   f === 'diff' ? (lang === 'uk' ? 'Розбіжності' : 'Diff') :
                   (lang === 'uk' ? 'Зняті' : 'Discontinued')}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => printDocumentHtml(buildStocktakeActHtml(active, items, storeName), active.title)}
                className="h-8 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> {lang === 'uk' ? 'Акт PDF' : 'Act PDF'}
              </button>
              {active.status !== 'approved' && !isAdmin && (
                <button
                  onClick={async () => {
                    await dbCall('stocktakes:submitForReview', { id: active.id, __user: user });
                    await loadList(active.id);
                  }}
                  className="h-8 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> {lang === 'uk' ? 'На перевірку адміну' : 'Submit to admin'}
                </button>
              )}
              {active.status !== 'approved' && isAdmin && (
                <button
                  onClick={handleApprove}
                  className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {lang === 'uk' ? 'Затвердити й оновити склад' : 'Approve & update stock'}
                </button>
              )}
            </div>
          </div>

          {/* Items Table */}
          <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F9FAFB] text-left text-xs text-slate-500 border-b border-[#E5E7EB]">
                    <th className="px-4 py-2.5 font-medium">SKU / Barcode</th>
                    <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Назва товару' : 'Product'}</th>
                    <th className="px-4 py-2.5 font-medium text-right">{lang === 'uk' ? 'Облік' : 'Expected'}</th>
                    <th className="px-4 py-2.5 font-medium text-center">{lang === 'uk' ? 'Факт' : 'Actual'}</th>
                    <th className="px-4 py-2.5 font-medium text-right">{lang === 'uk' ? 'Різниця' : 'Diff'}</th>
                    <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Статус' : 'Status'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredItems.map(it => {
                    const diff = Number(it.actual_qty) - Number(it.expected_qty);
                    const rowCls = it.is_new_item ? 'bg-cyan-50/40' : it.was_restored ? 'bg-amber-50/40' : it.is_discontinued ? 'bg-slate-50/70 text-slate-400' : '';
                    return (
                      <tr key={it.id} className={rowCls}>
                        <td className="px-4 py-2.5 text-xs font-mono text-slate-500">
                          <div>{it.sku}</div>
                          <div className="text-[10px] text-slate-400">{it.barcode}</div>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{it.name}</span>
                            {it.is_new_item === 1 && <span className="px-1.5 py-0.5 rounded bg-cyan-100 text-cyan-800 text-[10px] font-semibold">Новий</span>}
                            {it.was_restored === 1 && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">Відновлено</span>}
                            {it.is_discontinued === 1 && !it.was_restored && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px] font-semibold">
                                <AlertTriangle className="w-2.5 h-2.5" /> Знятий
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-600">{isBlind ? '•••' : it.expected_qty}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              disabled={active.status === 'approved'}
                              onClick={() => applyQtyChange(it, Number(it.actual_qty) - 1, 'manual')}
                              className="w-6 h-6 rounded border border-[#E5E7EB] hover:bg-slate-100 text-xs disabled:opacity-40"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              disabled={active.status === 'approved'}
                              value={it.actual_qty}
                              onChange={e => applyQtyChange(it, Number(e.target.value), 'manual')}
                              className="w-16 h-7 text-center rounded border border-[#E5E7EB] text-xs font-semibold"
                            />
                            <button
                              disabled={active.status === 'approved'}
                              onClick={() => applyQtyChange(it, Number(it.actual_qty) + 1, 'manual')}
                              className="w-6 h-6 rounded border border-[#E5E7EB] hover:bg-slate-100 text-xs disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className={`px-4 py-2.5 text-right text-xs font-bold ${isBlind ? 'text-slate-400' : diff === 0 ? 'text-emerald-600' : diff > 0 ? 'text-blue-600' : 'text-red-600'}`}>
                          {isBlind ? '•••' : diff > 0 ? `+${diff}` : diff}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {it.is_discontinued && !it.was_restored && active.status !== 'approved' ? (
                            <button
                              onClick={() => applyQtyChange(it, 1, 'manual', 1)}
                              className="inline-flex items-center gap-1 text-amber-700 hover:underline font-medium"
                            >
                              <RotateCcw className="w-3 h-3" /> {lang === 'uk' ? 'Поновити' : 'Restore'}
                            </button>
                          ) : (
                            <span className="text-slate-500">{it.scan_source === 'scanner' ? 'Сканер' : it.scan_source === 'manual' ? 'Ручний' : '—'}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Internal DB Stocktake Wizard Modal */}
      {wizardOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md p-5 space-y-4 shadow-xl text-xs">
            <h4 className="text-sm font-bold text-slate-900">Почати новий переоблік (з внутрішньої бази)</h4>
            <div>
              <label className="text-slate-500 font-medium">Крок 1. Склад / точка продажу</label>
              <select value={wizWarehouse} onChange={e => setWizWarehouse(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-white">
                <option>Основний склад</option><option>Магазин</option><option>Усі склади</option>
              </select>
            </div>
            <div>
              <label className="text-slate-500 font-medium">Крок 2. Категорія товарів</label>
              <select value={wizCategory} onChange={e => setWizCategory(e.target.value)} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB] bg-white">
                <option>Всі категорії</option><option>Аксесуари</option><option>Кабелі</option><option>Зарядки</option><option>Гаджети</option><option>Аудіо</option>
              </select>
            </div>
            <div>
              <label className="text-slate-500 font-medium">Назва ревізії</label>
              <input value={newTitle} onChange={e => setNewTitle(e.target.value)} placeholder={`Переоблік: ${wizWarehouse} (${wizCategory})`} className="w-full h-9 px-3 mt-1 rounded-lg border border-[#E5E7EB]" />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setWizardOpen(false)} className="h-9 px-3 rounded-lg border border-[#E5E7EB]">Скасувати</button>
              <button onClick={async () => {
                const title = newTitle.trim() || `Переоблік: ${wizWarehouse} · ${wizCategory}`;
                const res = await dbCall('stocktakes:create', { title, blind_mode: blindForStaff ? 1 : 0, __user: user });
                setNewTitle(''); setWizardOpen(false);
                if (res?.id) await loadList(res.id);
              }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">Підтягнути товари й почати</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
