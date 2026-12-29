import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Search } from 'lucide-react';
import ukDict from '../../i18n/uk.json';
import enDict from '../../i18n/en.json';
import { HelpTip } from '../../components/HelpTip';

interface Props {
  lang: 'uk' | 'en';
}

export const UserGuidePage: React.FC<Props> = ({ lang }) => {
  const g = (lang === 'en' ? enDict : ukDict).guide;
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string>('orders');

  const q = query.trim().toLowerCase();
  const sections = (g.sections || []).filter((s: any) =>
    !q ||
    s.title.toLowerCase().includes(q) ||
    s.summary.toLowerCase().includes(q) ||
    (s.steps || []).some((st: string) => st.toLowerCase().includes(q))
  );

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-[#E5E7EB] p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-bold text-slate-900">{g.title}</h3>
            <HelpTip text={g.subtitle} />
          </div>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={g.searchPlaceholder}
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] text-xs"
          />
        </div>
      </div>

      <div className="space-y-2.5">
        {sections.map((sec: any) => {
          const isOpen = openId === sec.id || Boolean(q);
          return (
            <div key={sec.id} className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenId(isOpen && !q ? '' : sec.id)}
                className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base shrink-0">{sec.icon}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">{sec.title}</div>
                    <div className="text-[11px] text-slate-500 truncate">{sec.summary}</div>
                  </div>
                </div>
                {isOpen ? <ChevronDown className="w-4 h-4 text-indigo-600 shrink-0" /> : <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
              </button>
              {isOpen && (
                <div className="px-5 pb-4 pt-1 border-t border-[#E5E7EB] bg-[#F9FAFB]/60 space-y-2">
                  {(sec.steps || []).map((step: string, idx: number) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed">
                      <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">{idx + 1}</span>
                      <span>{step}</span>
                    </div>
                  ))}
                  {sec.tip && (
                    <div className="mt-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                      <b>{g.tipLabel}:</b> {sec.tip}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {sections.length === 0 && (
          <div className="bg-white rounded-xl border border-[#E5E7EB] p-8 text-center text-xs text-slate-400">
            {g.noResults}
          </div>
        )}
      </div>
    </div>
  );
};
