import React, { useState } from 'react';
import { Printer, X } from 'lucide-react';
import { Order, PrinterProfile } from '../lib/types';
import { buildReceiptHtml, printDocumentHtml } from '../lib/format';

interface Props {
  open: boolean;
  order: Order | null;
  settings: Record<string, string>;
  onClose: () => void;
}

const PROFILES: PrinterProfile[] = ['48mm', '52mm', '58mm', '80mm', 'A5', 'A4'];

export const PrintPreviewModal: React.FC<Props> = ({ open, order, settings, onClose }) => {
  const [profile, setProfile] = useState<PrinterProfile>((settings.printer_profile as PrinterProfile) || '58mm');

  if (!open || !order) return null;

  const html = buildReceiptHtml(order, settings, profile);
  const previewWidth =
    profile === '48mm' ? 210 :
    profile === '52mm' ? 228 :
    profile === '58mm' ? 260 :
    profile === '80mm' ? 330 :
    profile === 'A5' ? 460 : 580;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-semibold text-slate-900">Попередній перегляд друку — {order.order_number}</h3>
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
              {PROFILES.map(p => (
                <button
                  key={p}
                  onClick={() => setProfile(p)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold ${profile === p ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => printDocumentHtml(html, order.order_number)}
              className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Друк / PDF
            </button>
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-[#F3F4F6] p-6 flex justify-center">
          <iframe
            title="Print Preview"
            srcDoc={html}
            style={{ width: previewWidth, minHeight: 460 }}
            className="bg-white rounded-lg border border-[#E5E7EB] shadow-sm transition-all"
          />
        </div>
      </div>
    </div>
  );
};
