import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

interface Props {
  text: string;
  align?: 'left' | 'right';
}

export const HelpTip: React.FC<Props> = ({ text, align = 'left' }) => {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
        aria-label={text}
        className="w-5 h-5 rounded-full text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 inline-flex items-center justify-center transition-colors"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className={`absolute top-full mt-1.5 z-50 w-64 px-3 py-2 rounded-lg bg-slate-900 text-white text-[11px] leading-relaxed font-normal shadow-lg pointer-events-none ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {text}
        </span>
      )}
    </span>
  );
};
