import React, { useMemo, useState } from 'react';
import { AlertTriangle, Clock, Plus, ShoppingCart, X } from 'lucide-react';
import { Customer, Product, User } from '../lib/types';
import { formatMoney } from '../lib/format';
import { FunnelIcon, SourceIcon } from '../components/Icons';

export interface LeadCard {
  id: number;
  title: string;
  customer_name: string;
  phone: string;
  social: string;
  source: string;
  stage: 'new' | 'first_contact' | 'second_contact' | 'push' | 'won' | 'lost';
  amount: number;
  manager: string;
  note: string;
  loss_reason?: string;
  created_at: string;
  stage_entered_at: string;
}

const STAGES: Array<{ id: LeadCard['stage']; label: string; dot: string; slaHours: number }> = [
  { id: 'new', label: 'Новий', dot: 'bg-sky-500', slaHours: 4 },
  { id: 'first_contact', label: 'Перший контакт', dot: 'bg-indigo-500', slaHours: 24 },
  { id: 'second_contact', label: 'Другий контакт', dot: 'bg-amber-500', slaHours: 48 },
  { id: 'push', label: 'Дотискання', dot: 'bg-purple-500', slaHours: 72 },
  { id: 'won', label: 'Успішно', dot: 'bg-emerald-500', slaHours: 0 },
  { id: 'lost', label: 'Втрачено', dot: 'bg-rose-500', slaHours: 0 },
];

const LOSS_REASONS = ['Дорого', 'Немає в наявності', 'Недодзвін', 'Купив в іншому місці', 'Інше'];

const DEFAULT_LEADS: LeadCard[] = [
  {
    id: 1, title: 'Запит на павербанк Xiaomi', customer_name: 'Віктор Савченко', phone: '+380 67 111 22 33', social: '@vsavchenko',
    source: 'instagram', stage: 'new', amount: 990, manager: 'Олена (Продавець)', note: 'Писав у Direct',
    created_at: new Date(Date.now() - 6 * 3600000).toISOString(), stage_entered_at: new Date(Date.now() - 6 * 3600000).toISOString(),
  },
  {
    id: 2, title: 'Оптовий набір чохлів iPhone 15', customer_name: 'Катерина Лисенко', phone: '+380 50 444 55 66', social: '@katya_lysenko',
    source: 'telegram', stage: 'first_contact', amount: 2700, manager: 'Вадим (Власник)', note: 'Потрібно 6 шт. чорних',
    created_at: new Date(Date.now() - 12 * 3600000).toISOString(), stage_entered_at: new Date(Date.now() - 12 * 3600000).toISOString(),
  },
  {
    id: 3, title: 'Навушники TWS Pro ANC', customer_name: 'Ігор Мельник', phone: '+380 93 777 88 99', social: '',
    source: 'phone', stage: 'push', amount: 1290, manager: 'Олена (Продавець)', note: 'Чекає зарплату до пʼятниці',
    created_at: new Date(Date.now() - 30 * 3600000).toISOString(), stage_entered_at: new Date(Date.now() - 30 * 3600000).toISOString(),
  },
  {
    id: 4, title: 'Лампа LED Foldable', customer_name: 'Андрій Коваленко', phone: '+380 50 123 45 67', social: '@a_kovalenko',
    source: 'store', stage: 'won', amount: 640, manager: 'Вадим (Власник)', note: 'Готово до оформлення',
    created_at: new Date(Date.now() - 48 * 3600000).toISOString(), stage_entered_at: new Date(Date.now() - 4 * 3600000).toISOString(),
  },
];

interface Props {
  user: User;
  currency: string;
  settings: Record<string, string>;
  customers: Customer[];
  products: Product[];
  onSaveSettings: (vals: Record<string, string>) => Promise<void>;
  onCreateOrderFromLead: () => void;
}

export const FunnelsPage: React.FC<Props> = ({ user, currency, settings, customers, onSaveSettings, onCreateOrderFromLead }) => {
  const [leads, setLeads] = useState<LeadCard[]>(() => {
    try { const p = JSON.parse(settings.leads_json || '[]'); if (p.length) return p; } catch {}
    return DEFAULT_LEADS;
  });
  const [dragId, setDragId] = useState<number | null>(null);
  const [activeLead, setActiveLead] = useState<LeadCard | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState({ title: '', customer_name: '', phone: '', social: '', source: 'instagram', amount: 0, note: '' });
  const [lossModal, setLossModal] = useState<{ leadId: number; reason: string } | null>(null);
  const [ruleAlert, setRuleAlert] = useState('');

  const rules = useMemo(() => {
    try { return JSON.parse(settings.funnel_rules_json || '{}'); } catch { return {}; }
  }, [settings.funnel_rules_json]);

  const requirePhone = rules.requirePhoneForContact !== false;
  const requireAmount = rules.requireAmountForPush !== false;
  const requireLossReason = rules.requireLossReason !== false;

  const persist = (next: LeadCard[]) => {
    setLeads(next);
    onSaveSettings({ leads_json: JSON.stringify(next) });
  };

  const showRuleMsg = (msg: string) => {
    setRuleAlert(msg);
    setTimeout(() => setRuleAlert(''), 3500);
  };

  const duplicateCustomer = useMemo(() => {
    const ph = draft.phone.replace(/\D/g, '');
    const soc = draft.social.trim().toLowerCase();
    if (!ph && !soc) return null;
    return customers.find(c =>
      (ph.length >= 6 && (c.phone || '').replace(/\D/g, '').includes(ph)) ||
      (soc.length >= 3 && (c.social_handle || '').toLowerCase() === soc)
    ) || null;
  }, [draft.phone, draft.social, customers]);

  const moveLeadToStage = (leadId: number, targetStage: LeadCard['stage']) => {
    const lead = leads.find(l => l.id === leadId);
    if (!lead || lead.stage === targetStage) return;

    if (requirePhone && targetStage === 'first_contact' && !lead.phone.trim() && !lead.social.trim()) {
      showRuleMsg('Правило воронки: вкажіть телефон або соцмережу перед переходом у «Перший контакт».');
      return;
    }
    if (requireAmount && targetStage === 'push' && Number(lead.amount || 0) <= 0) {
      showRuleMsg('Правило воронки: вкажіть суму / товар перед переходом у «Дотискання».');
      return;
    }
    if (requireLossReason && targetStage === 'lost') {
      setLossModal({ leadId, reason: LOSS_REASONS[0] });
      return;
    }

    const next = leads.map(l => (l.id === leadId ? { ...l, stage: targetStage, stage_entered_at: new Date().toISOString() } : l));
    persist(next);
    if (targetStage === 'won') {
      showRuleMsg('Лід переведено в «Успішно»! Натисніть «Створити замовлення» в картці ліда.');
    }
  };

  const handleCreateLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const now = new Date().toISOString();
    const newLead: LeadCard = {
      id: Date.now(),
      title: draft.title.trim(),
      customer_name: draft.customer_name.trim() || 'Новий клієнт',
      phone: draft.phone.trim(),
      social: draft.social.trim(),
      source: draft.source,
      stage: 'new',
      amount: Number(draft.amount || 0),
      manager: user.name,
      note: draft.note.trim(),
      created_at: now,
      stage_entered_at: now,
    };
    persist([newLead, ...leads]);
    setDraft({ title: '', customer_name: '', phone: '', social: '', source: 'instagram', amount: 0, note: '' });
    setAddOpen(false);
  };

  const isOverdue = (lead: LeadCard, slaHours: number) => {
    if (!slaHours) return false;
    const elapsedHrs = (Date.now() - new Date(lead.stage_entered_at).getTime()) / 3600000;
    return elapsedHrs > slaHours;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center"><FunnelIcon className="w-5 h-5" /></div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Воронки продажів (Kanban)</h2>
            <p className="text-xs text-slate-500">Перетягуйте картки між етапами · SLA-контроль та перевірка правил активні</p>
          </div>
        </div>
        <button onClick={() => setAddOpen(true)} className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Додати лід
        </button>
      </div>

      {ruleAlert && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {ruleAlert}
        </div>
      )}

      {/* Kanban Columns */}
      <div className="flex gap-3 overflow-x-auto pb-3">
        {STAGES.map(st => {
          const colLeads = leads.filter(l => l.stage === st.id);
          const colSum = colLeads.reduce((s, l) => s + Number(l.amount || 0), 0);
          return (
            <div
              key={st.id}
              onDragOver={e => e.preventDefault()}
              onDrop={() => { if (dragId !== null) moveLeadToStage(dragId, st.id); setDragId(null); }}
              className="w-[248px] shrink-0 bg-[#F3F4F6]/80 rounded-xl border border-[#E5E7EB] p-2.5 flex flex-col gap-2 min-h-[420px]"
            >
              <div className="px-1.5 py-1 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <span className={`w-2 h-2 rounded-full ${st.dot}`} />{st.label}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">{colLeads.length}</span>
              </div>
              <div className="px-1.5 text-[10px] text-slate-400 font-medium">{formatMoney(colSum, currency)}</div>

              <div className="space-y-2 flex-1">
                {colLeads.map(lead => {
                  const overdue = isOverdue(lead, st.slaHours);
                  return (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => setDragId(lead.id)}
                      onClick={() => setActiveLead(lead)}
                      className={`bg-white rounded-xl border p-3 cursor-pointer hover:border-indigo-300 transition-all shadow-sm space-y-2 ${overdue ? 'border-rose-300' : 'border-[#E5E7EB]'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 leading-snug">{lead.title}</span>
                        <SourceIcon id={lead.source} className="w-4 h-4 shrink-0" />
                      </div>
                      <div className="text-[11px] text-slate-500">{lead.customer_name}</div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-xs font-bold text-slate-900">{formatMoney(lead.amount, currency)}</span>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-semibold">
                            <Clock className="w-2.5 h-2.5" /> SLA
                          </span>
                        )}
                      </div>
                      {lead.loss_reason && (
                        <div className="text-[10px] text-rose-600 bg-rose-50 px-2 py-0.5 rounded">Причина: {lead.loss_reason}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Slide-over Drawer for Lead Card */}
      {activeLead && (
        <div className="fixed inset-0 z-50 bg-slate-900/30 flex justify-end" onClick={() => setActiveLead(null)}>
          <div className="bg-white w-full max-w-md h-full border-l border-[#E5E7EB] shadow-2xl flex flex-col p-6 space-y-4 text-xs" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{activeLead.title}</h3>
                <div className="text-slate-500 mt-0.5">{activeLead.customer_name} · {activeLead.phone}</div>
              </div>
              <button onClick={() => setActiveLead(null)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] space-y-1.5">
              <div className="flex justify-between"><span>Етап:</span><b>{STAGES.find(s => s.id === activeLead.stage)?.label}</b></div>
              <div className="flex justify-between"><span>Сума:</span><b>{formatMoney(activeLead.amount, currency)}</b></div>
              <div className="flex justify-between"><span>Менеджер:</span><b>{activeLead.manager}</b></div>
              <div className="flex justify-between"><span>Соцмережа:</span><span>{activeLead.social || '—'}</span></div>
            </div>
            <div>
              <div className="text-slate-500 font-medium mb-1">Нотатка</div>
              <div className="p-3 rounded-lg border border-[#E5E7EB] bg-white">{activeLead.note || 'Без нотаток'}</div>
            </div>
            <div>
              <div className="text-slate-500 font-medium mb-1.5">Перевести на етап</div>
              <div className="flex flex-wrap gap-1.5">
                {STAGES.map(st => (
                  <button key={st.id} onClick={() => { moveLeadToStage(activeLead.id, st.id); setActiveLead(null); }} className={`px-2.5 py-1 rounded-full border text-[11px] font-medium ${activeLead.stage === st.id ? 'bg-indigo-600 text-white border-indigo-600' : 'border-[#E5E7EB] hover:bg-slate-50'}`}>
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-auto pt-4 border-t border-[#E5E7EB] flex gap-2">
              <button onClick={() => { setActiveLead(null); onCreateOrderFromLead(); }} className="flex-1 h-10 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-1.5">
                <ShoppingCart className="w-4 h-4" /> Створити замовлення
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Lead Modal with Duplicate Check */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <form onSubmit={handleCreateLead} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md p-5 space-y-3 shadow-xl text-xs">
            <div className="flex justify-between items-center"><h4 className="text-sm font-semibold">Новий лід у воронку</h4><button type="button" onClick={() => setAddOpen(false)}><X className="w-4 h-4 text-slate-400" /></button></div>
            <input required value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="Що шукає клієнт?" className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input value={draft.customer_name} onChange={e => setDraft({ ...draft, customer_name: e.target.value })} placeholder="Імʼя клієнта" className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <div className="grid grid-cols-2 gap-2">
              <input value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} placeholder="+380..." className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
              <input value={draft.social} onChange={e => setDraft({ ...draft, social: e.target.value })} placeholder="@instagram / @tg" className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            </div>
            {duplicateCustomer && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-between">
                <span>Знайдено клієнта в базі: <b>{duplicateCustomer.name}</b></span>
                <button type="button" onClick={() => setDraft(d => ({ ...d, customer_name: duplicateCustomer.name, phone: duplicateCustomer.phone }))} className="underline font-semibold">Привʼязати</button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <select value={draft.source} onChange={e => setDraft({ ...draft, source: e.target.value })} className="h-9 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">
                <option value="instagram">Instagram</option><option value="telegram">Telegram</option><option value="store">Магазин</option><option value="phone">Телефон</option><option value="website">Сайт</option>
              </select>
              <input type="number" value={draft.amount} onChange={e => setDraft({ ...draft, amount: Number(e.target.value) })} placeholder="Очікувана сума" className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            </div>
            <textarea value={draft.note} onChange={e => setDraft({ ...draft, note: e.target.value })} placeholder="Нотатка..." className="w-full h-16 p-2.5 rounded-lg border border-[#E5E7EB]" />
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setAddOpen(false)} className="h-9 px-3 rounded-lg border border-[#E5E7EB]">Скасувати</button><button type="submit" className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">Створити лід</button></div>
          </form>
        </div>
      )}

      {/* Mandatory Loss Reason Modal */}
      {lossModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-sm p-5 space-y-3 shadow-xl text-xs">
            <h4 className="text-sm font-semibold text-slate-900">Обовʼязкова причина втрати</h4>
            <div className="space-y-1.5">
              {LOSS_REASONS.map(r => (
                <button key={r} type="button" onClick={() => setLossModal({ ...lossModal, reason: r })} className={`w-full px-3 py-2 rounded-lg border text-left ${lossModal.reason === r ? 'border-rose-500 bg-rose-50 text-rose-800 font-semibold' : 'border-[#E5E7EB]'}`}>{r}</button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setLossModal(null)} className="h-8 px-3 rounded-lg border border-[#E5E7EB]">Скасувати</button>
              <button onClick={() => {
                persist(leads.map(l => l.id === lossModal.leadId ? { ...l, stage: 'lost', loss_reason: lossModal.reason, stage_entered_at: new Date().toISOString() } : l));
                setLossModal(null);
              }} className="h-8 px-4 rounded-lg bg-rose-600 text-white font-semibold">Підтвердити</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
