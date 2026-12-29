import React, { useState } from 'react';
import { FileText, Paperclip, Printer, Trash2 } from 'lucide-react';
import { DocumentRecord, Order, Product, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { buildPriceTagsHtml, buildReceiptHtml, formatDate, printDocumentHtml } from '../lib/format';
import { Lang } from '../i18n/translations';

interface Props {
  lang: Lang;
  user: User;
  currency: string;
  storeName: string;
  documents: DocumentRecord[];
  orders: Order[];
  products: Product[];
  onRefresh: () => void;
}

export const DocumentsPage: React.FC<Props> = ({ lang, user, currency, storeName, documents, orders, products, onRefresh }) => {
  const [title, setTitle] = useState('');

  const addAttachment = async () => {
    let file_path = '';
    let file_name = '';
    if (window.crmAPI?.saveAttachment) {
      const picked = await window.crmAPI.saveAttachment();
      if (!picked?.ok) return;
      file_path = picked.filePath || '';
      file_name = picked.fileName || '';
    }
    await dbCall('documents:create', {
      title: title.trim() || file_name || (lang === 'uk' ? 'Прикріплений документ' : 'Attached document'),
      type: 'attachment',
      file_path,
      file_name: file_name || 'document.pdf',
      __user: user,
    });
    setTitle('');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {/* Quick print templates */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => orders[0] && printDocumentHtml(buildReceiptHtml(orders[0], storeName, currency), orders[0].order_number)}
          className="bg-white rounded-xl border border-[#E5E7EB] p-5 text-left hover:border-blue-300 transition-colors"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3"><Printer className="w-4 h-4" /></div>
          <div className="text-sm font-semibold text-slate-900">{lang === 'uk' ? 'Товарний чек (PDF)' : 'Sales receipt (PDF)'}</div>
          <div className="text-xs text-slate-500 mt-1">{lang === 'uk' ? 'Друк останнього замовлення' : 'Print latest order'}</div>
        </button>
        <button
          onClick={() => printDocumentHtml(buildPriceTagsHtml(products, storeName, currency), 'Price tags')}
          className="bg-white rounded-xl border border-[#E5E7EB] p-5 text-left hover:border-blue-300 transition-colors"
        >
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3"><FileText className="w-4 h-4" /></div>
          <div className="text-sm font-semibold text-slate-900">{lang === 'uk' ? 'Цінники (A4 сітка)' : 'Price tags (A4 grid)'}</div>
          <div className="text-xs text-slate-500 mt-1">{products.length} {lang === 'uk' ? 'позицій' : 'products'}</div>
        </button>
        <div className="bg-white rounded-xl border border-[#E5E7EB] p-5">
          <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3"><Paperclip className="w-4 h-4" /></div>
          <div className="text-sm font-semibold text-slate-900">{lang === 'uk' ? 'Прикріпити скан / файл' : 'Attach scan / file'}</div>
          <div className="flex gap-2 mt-2">
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder={lang === 'uk' ? 'Назва...' : 'Title...'} className="flex-1 h-8 px-2.5 rounded-lg border border-[#E5E7EB] text-xs" />
            <button onClick={addAttachment} className="h-8 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium">+</button>
          </div>
        </div>
      </div>

      {/* Stored documents list */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#F9FAFB] text-left text-xs text-slate-500 border-b border-[#E5E7EB]">
              <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Назва документа' : 'Document title'}</th>
              <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Файл' : 'File'}</th>
              <th className="px-4 py-2.5 font-medium">{lang === 'uk' ? 'Дата' : 'Date'}</th>
              <th className="px-4 py-2.5 font-medium text-right"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {documents.map(d => (
              <tr key={d.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{d.title}</td>
                <td className="px-4 py-3 text-xs text-slate-500 font-mono">{d.file_name || '—'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{formatDate(d.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  {user.role === 'admin' && (
                    <button onClick={async () => { await dbCall('documents:delete', { id: d.id, __user: user }); onRefresh(); }} className="text-slate-400 hover:text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
