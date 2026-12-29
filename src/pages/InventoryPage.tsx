import React, { useState } from 'react';
import { ArrowLeftRight, Download, ImageIcon, MinusCircle, Plus, Printer, Search, X } from 'lucide-react';
import { Product, User } from '../lib/types';
import { dbCall } from '../lib/api';
import { buildPriceTagsHtml, exportRowsToFile, formatMoney, printDocumentHtml } from '../lib/format';
import { Lang, TRANSLATIONS } from '../i18n/translations';
import { StocktakeProPanel } from './StocktakeProPanel';
import { ImportExportWizard } from './ImportExportWizard';
import { AddProductIcon, DeleteBinIcon, EditPencilIcon } from '../components/Icons';

interface Props {
  lang: Lang;
  user: User;
  currency: string;
  storeName: string;
  activeTab: string;
  products: Product[];
  soundEnabled: boolean;
  blindForStaff: boolean;
  onRefresh: () => void;
  requireAdmin: (label: string, action: () => void) => void;
}

export const InventoryPage: React.FC<Props> = ({ lang, user, currency, storeName, activeTab, products, soundEnabled, blindForStaff, onRefresh, requireAdmin }) => {
  const t = TRANSLATIONS[lang];
  const isAdmin = user.role === 'admin';
  const isGuest = user.role === 'guest';
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<Array<{ label: string; sku: string; price: number; qty: number }>>([]);
  const [photoData, setPhotoData] = useState('');
  const [previewProd, setPreviewProd] = useState<Product | null>(null);
  const [warehouse, setWarehouse] = useState<'all' | 'main' | 'store'>('all');
  const [transferOpen, setTransferOpen] = useState(false);
  const [writeOffProd, setWriteOffProd] = useState<Product | null>(null);
  const [woQty, setWoQty] = useState(1);
  const [woReason, setWoReason] = useState('Брак / Пошкодження');
  const [woComment, setWoComment] = useState('');
  const [trProdId, setTrProdId] = useState<number>(products[0]?.id || 0);
  const [trFrom, setTrFrom] = useState('Основний склад');
  const [trTo, setTrTo] = useState('Магазин');
  const [trQty, setTrQty] = useState(1);
  const [trComment, setTrComment] = useState('');
  const [movements, setMovements] = useState<Array<{ id: number; type: string; prod: string; qty: number; from: string; to: string; note: string; at: string }>>([]);

  if (activeTab === 'stocktake') {
    return <StocktakeProPanel lang={lang} user={user} storeName={storeName} soundEnabled={soundEnabled} blindForStaff={blindForStaff} onApproved={onRefresh} requireAdmin={requireAdmin} />;
  }
  if (activeTab === 'import') {
    return <ImportExportWizard lang={lang} user={user} onImported={onRefresh} />;
  }

  const categories = Array.from(new Set(products.map(p => p.category)));
  const filtered = products.filter(p => {
    if (activeTab === 'low' && !(p.status === 'active' && p.stock_qty > 0 && p.stock_qty <= p.min_stock)) return false;
    if (activeTab === 'out' && p.stock_qty > 0) return false;
    const q = search.trim().toLowerCase();
    const okQ = !q || p.name.toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q) || (p.barcode || '').includes(q);
    const okC = catFilter === 'all' || p.category === catFilter;
    return okQ && okC;
  });

  const openEditor = (p?: Product) => {
    if (p) {
      setEditing({ ...p, weight_g: 0, length_cm: 0, width_cm: 0, height_cm: 0, currency: 'UAH', description: '' });
      setPhotoData(p.image_data || '');
    } else {
      setEditing({ category: 'Загальне', unit: 'шт', status: 'active', min_stock: 5, stock_qty: 0, cost_price: 0, sale_price: 0, weight_g: 0, length_cm: 0, width_cm: 0, height_cm: 0, currency: 'UAH', description: '', image_data: '' });
      setPhotoData('');
    }
    setHasVariants(false);
    setVariants([]);
    setModalOpen(true);
  };

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setPhotoData(String(r.result || ''));
    r.readAsDataURL(file);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.name) return;
    await dbCall('products:save', { product: { ...editing, image_data: photoData }, __user: user });
    setModalOpen(false);
    setEditing(null);
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t.common.search} className="h-9 pl-9 pr-3 rounded-lg border border-[#E5E7EB] bg-white text-xs w-64" />
          </div>
          <select value={warehouse} onChange={e => setWarehouse(e.target.value as any)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium">
            <option value="all">Усі склади</option>
            <option value="main">Основний склад</option>
            <option value="store">Магазин</option>
          </select>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs">
            <option value="all">{t.common.all}</option>
            {categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2">
          {!isGuest && (
            <button onClick={() => { setTrProdId(products[0]?.id || 0); setTransferOpen(true); }} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-indigo-700 hover:bg-indigo-50 flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" /> Перемістити товар
            </button>
          )}
          <button onClick={() => printDocumentHtml(buildPriceTagsHtml(filtered, storeName, currency), 'Price tags')} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5">
            <Printer className="w-3.5 h-3.5" /> Цінники
          </button>
          <button onClick={() => exportRowsToFile(filtered, 'products', 'xlsx')} className="h-9 px-3 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> .xlsx
          </button>
          {!isGuest && (
            <button onClick={() => openEditor()} className="h-9 px-3.5 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold flex items-center gap-1.5">
              <AddProductIcon className="w-4 h-4" /> Новий товар
            </button>
          )}
        </div>
      </div>

      {/* Category chips */}
      {activeTab === 'categories' && (
        <div className="flex flex-wrap gap-2">
          {categories.map(c => (
            <button key={c} onClick={() => setCatFilter(catFilter === c ? 'all' : c)} className={`px-3 py-1.5 rounded-lg border text-xs font-medium ${catFilter === c ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-[#E5E7EB] text-slate-700'}`}>
              {c} ({products.filter(p => p.category === c).length})
            </button>
          ))}
        </div>
      )}

      <div className="bg-white rounded-xl border border-[#E5E7EB] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#F9FAFB] text-left text-xs text-slate-500 border-b border-[#E5E7EB]">
              <th className="px-4 py-2.5 font-medium w-16">Фото</th>
              <th className="px-4 py-2.5 font-medium">SKU / Штрихкод</th>
              <th className="px-4 py-2.5 font-medium">Назва</th>
              <th className="px-4 py-2.5 font-medium">Категорія</th>
              {isAdmin && <th className="px-4 py-2.5 font-medium text-right">Закуп.</th>}
              <th className="px-4 py-2.5 font-medium text-right">Роздріб</th>
              <th className="px-4 py-2.5 font-medium text-right">Залишок</th>
              <th className="px-4 py-2.5 font-medium">Статус</th>
              {!isGuest && <th className="px-4 py-2.5 font-medium text-right">Дії</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E7EB]">
            {filtered.map(p => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-2">
                  <button
                    type="button"
                    onClick={() => setPreviewProd(p)}
                    className="w-11 h-11 rounded-lg border border-[#E5E7EB] bg-[#F3F4F6] flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-indigo-400 transition-all"
                    title="Переглянути фото"
                  >
                    {p.image_data ? (
                      <img src={p.image_data} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-slate-400" />
                    )}
                  </button>
                </td>
                <td className="px-4 py-3 text-xs font-mono text-slate-500"><div>{p.sku}</div><div className="text-[10px] text-slate-400">{p.barcode}</div></td>
                <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{p.category}</td>
                {isAdmin && <td className="px-4 py-3 text-right text-xs text-slate-500">{formatMoney(p.cost_price, currency)}</td>}
                <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatMoney(p.sale_price, currency)}</td>
                <td className={`px-4 py-3 text-right font-semibold ${p.stock_qty <= p.min_stock && p.status === 'active' ? 'text-amber-600' : 'text-slate-900'}`}>{p.stock_qty} <span className="text-xs font-normal text-slate-400">{p.unit}</span></td>
                <td className="px-4 py-3"><span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${p.status === 'active' ? 'bg-emerald-50 text-emerald-700' : p.status === 'reserved' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{t.statuses[p.status]}</span></td>
                {!isGuest && (
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button onClick={() => { setWriteOffProd(p); setWoQty(1); setWoComment(''); }} className="p-1.5 rounded hover:bg-amber-50 text-slate-400 hover:text-amber-700" title="Списати"><MinusCircle className="w-4 h-4" /></button>
                      <button onClick={() => openEditor(p)} className="p-1.5 rounded hover:bg-slate-100 text-slate-500" title="Редагувати"><EditPencilIcon className="w-4 h-4" /></button>
                      {isAdmin && (
                        <button onClick={() => requireAdmin(`Видалити «${p.name}»?`, async () => { await dbCall('products:delete', { id: p.id, __user: user }); onRefresh(); })} className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-600" title="Видалити"><DeleteBinIcon className="w-4 h-4" /></button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* === KeyCRM-style Product Card Modal (image_2f12af.png) === */}
      {modalOpen && editing && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <form onSubmit={saveProduct} className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">{editing.id ? 'Картка товару' : 'Новий товар'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
              {/* Left 2 columns */}
              <div className="md:col-span-2 space-y-5">
                <div className="space-y-3">
                  <div>
                    <label className="text-slate-500 font-medium">Назва</label>
                    <input required value={editing.name || ''} onChange={e => setEditing({ ...editing, name: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100 focus:outline-none focus:ring-2 focus:ring-sky-400/30" />
                  </div>
                  <div>
                    <label className="text-slate-500 font-medium">Категорія</label>
                    <input value={editing.category || ''} onChange={e => setEditing({ ...editing, category: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100" />
                  </div>
                </div>

                {/* Розміри за замовчуванням */}
                <div>
                  <div className="text-slate-800 font-semibold border-b border-[#E5E7EB] pb-1 mb-3">Розміри за замовчуванням</div>
                  <div className="grid grid-cols-5 gap-2">
                    {[
                      { k: 'weight_g', label: 'Вага', unit: 'г' },
                      { k: 'length_cm', label: 'Довжина', unit: 'см' },
                      { k: 'width_cm', label: 'Ширина', unit: 'см' },
                      { k: 'height_cm', label: 'Висота', unit: 'см' },
                    ].map(f => (
                      <div key={f.k}>
                        <label className="text-slate-500 text-[11px]">{f.label}</label>
                        <div className="flex mt-1 rounded-lg overflow-hidden border border-sky-100">
                          <input type="number" value={editing[f.k] || ''} onChange={e => setEditing({ ...editing, [f.k]: e.target.value })} className="w-full h-8 px-2 bg-[#F0F9FF] focus:outline-none" />
                          <span className="px-2 bg-sky-100 text-sky-800 flex items-center text-[10px] font-semibold">{f.unit}</span>
                        </div>
                      </div>
                    ))}
                    <div>
                      <label className="text-slate-500 text-[11px]">Одиниці</label>
                      <input value={editing.unit || 'шт'} onChange={e => setEditing({ ...editing, unit: e.target.value })} className="w-full h-8 px-2 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100" />
                    </div>
                  </div>
                </div>

                {/* Ціни та валюта */}
                <div>
                  <div className="text-slate-800 font-semibold border-b border-[#E5E7EB] pb-1 mb-3">Ціни та валюта</div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-slate-500">Валюта</label>
                      <select value={editing.currency || 'UAH'} onChange={e => setEditing({ ...editing, currency: e.target.value })} className="w-full h-9 px-2.5 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100">
                        <option value="UAH">Гривня (грн)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                      </select>
                    </div>
                    {isAdmin && (
                      <div>
                        <label className="text-slate-500">Закупівельна вартість</label>
                        <div className="flex mt-1 rounded-lg overflow-hidden border border-sky-100">
                          <input type="number" step="0.01" value={editing.cost_price ?? 0} onChange={e => setEditing({ ...editing, cost_price: Number(e.target.value) })} className="w-full h-9 px-2 bg-[#F0F9FF]" />
                          <span className="px-2.5 bg-sky-100 text-sky-800 flex items-center font-semibold">грн</span>
                        </div>
                      </div>
                    )}
                    <div>
                      <label className="text-slate-500">Вартість продажу</label>
                      <div className="flex mt-1 rounded-lg overflow-hidden border border-sky-100">
                        <input type="number" step="0.01" value={editing.sale_price ?? 0} onChange={e => setEditing({ ...editing, sale_price: Number(e.target.value) })} className="w-full h-9 px-2 bg-[#F0F9FF]" />
                        <span className="px-2.5 bg-sky-100 text-sky-800 flex items-center font-semibold">грн</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Залишки */}
                <div>
                  <div className="text-slate-800 font-semibold border-b border-[#E5E7EB] pb-1 mb-3">Залишки</div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-slate-500">Артикул (SKU)</label>
                      <input value={editing.sku || ''} onChange={e => setEditing({ ...editing, sku: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100" />
                    </div>
                    <div>
                      <label className="text-slate-500">Штрихкод</label>
                      <input value={editing.barcode || ''} onChange={e => setEditing({ ...editing, barcode: e.target.value })} className="w-full h-9 px-3 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100" />
                    </div>
                    <div>
                      <label className="text-slate-500">Поточний залишок</label>
                      <input type="number" value={editing.stock_qty ?? 0} onChange={e => setEditing({ ...editing, stock_qty: Number(e.target.value) })} className="w-full h-9 px-3 mt-1 rounded-lg bg-[#F0F9FF] border border-sky-100" />
                    </div>
                  </div>
                </div>

                {/* Товар має кілька варіантів */}
                <div className="pt-2 space-y-2">
                  <label className="flex items-center gap-2.5 cursor-pointer font-medium text-slate-800">
                    <button type="button" onClick={() => setHasVariants(v => !v)} className={`w-9 h-5 rounded-full relative transition-colors ${hasVariants ? 'bg-blue-500' : 'bg-slate-200'}`}>
                      <span className={`w-4 h-4 rounded-full bg-white shadow absolute top-0.5 transition-all ${hasVariants ? 'left-4' : 'left-0.5'}`} />
                    </button>
                    <span>Товар має кілька варіантів</span>
                  </label>
                  {hasVariants && (
                    <div className="p-3 rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] space-y-2">
                      {variants.map((v, i) => (
                        <div key={i} className="grid grid-cols-4 gap-2">
                          <input value={v.label} onChange={e => setVariants(prev => prev.map((x, idx) => idx === i ? { ...x, label: e.target.value } : x))} placeholder="Розмір / колір" className="h-8 px-2 rounded border border-[#E5E7EB] bg-white" />
                          <input value={v.sku} onChange={e => setVariants(prev => prev.map((x, idx) => idx === i ? { ...x, sku: e.target.value } : x))} placeholder="SKU" className="h-8 px-2 rounded border border-[#E5E7EB] bg-white" />
                          <input type="number" value={v.price} onChange={e => setVariants(prev => prev.map((x, idx) => idx === i ? { ...x, price: Number(e.target.value) } : x))} placeholder="Ціна" className="h-8 px-2 rounded border border-[#E5E7EB] bg-white" />
                          <input type="number" value={v.qty} onChange={e => setVariants(prev => prev.map((x, idx) => idx === i ? { ...x, qty: Number(e.target.value) } : x))} placeholder="К-сть" className="h-8 px-2 rounded border border-[#E5E7EB] bg-white" />
                        </div>
                      ))}
                      <button type="button" onClick={() => setVariants(prev => [...prev, { label: '', sku: '', price: editing.sale_price || 0, qty: 0 }])} className="text-blue-600 font-medium hover:underline flex items-center gap-1"><Plus className="w-3 h-3" /> Додати варіант</button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right column: Photo + Description */}
              <div className="space-y-4">
                <div>
                  <label className="text-slate-500 font-medium block mb-1.5">Фото товару</label>
                  <label className="w-32 h-32 rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-400 flex flex-col items-center justify-center cursor-pointer overflow-hidden bg-[#F9FAFB]">
                    {photoData ? <img src={photoData} alt="Product" className="w-full h-full object-cover" /> : <Plus className="w-6 h-6 text-slate-400" />}
                    <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
                  </label>
                </div>
                <div>
                  <label className="text-slate-500 font-medium block mb-1.5">Опис товару</label>
                  <textarea value={editing.description || ''} onChange={e => setEditing({ ...editing, description: e.target.value })} rows={8} placeholder="Характеристики, комплектація..." className="w-full p-3 rounded-xl bg-[#F0F9FF] border border-sky-100 focus:outline-none" />
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#E5E7EB] flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="h-9 px-4 rounded-lg border border-[#E5E7EB] text-xs font-medium text-slate-700 hover:bg-slate-50">Скасувати</button>
              <button type="submit" className="h-9 px-5 rounded-lg bg-[#0EA5E9] hover:bg-[#0284C7] text-white text-xs font-semibold">Зберегти товар</button>
            </div>
          </form>
        </div>
      )}
      {/* Transfer Between Warehouses Modal */}
      {transferOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md p-5 space-y-3 shadow-xl text-xs">
            <div className="flex justify-between items-center"><h4 className="text-sm font-semibold">⇄ Переміщення між складами</h4><button onClick={() => setTransferOpen(false)}><X className="w-4 h-4 text-slate-400" /></button></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-slate-500">Звідки</label><select value={trFrom} onChange={e => setTrFrom(e.target.value)} className="w-full h-9 px-2 mt-1 rounded-lg border border-[#E5E7EB] bg-white"><option>Основний склад</option><option>Магазин</option></select></div>
              <div><label className="text-slate-500">Куди</label><select value={trTo} onChange={e => setTrTo(e.target.value)} className="w-full h-9 px-2 mt-1 rounded-lg border border-[#E5E7EB] bg-white"><option>Магазин</option><option>Основний склад</option></select></div>
            </div>
            <select value={trProdId} onChange={e => setTrProdId(Number(e.target.value))} className="w-full h-9 px-2.5 rounded-lg border border-[#E5E7EB] bg-white">{products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.stock_qty} {p.unit})</option>)}</select>
            <input type="number" min={1} value={trQty} onChange={e => setTrQty(Number(e.target.value))} placeholder="Кількість" className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <input value={trComment} onChange={e => setTrComment(e.target.value)} placeholder="Коментар до переміщення..." className="w-full h-9 px-3 rounded-lg border border-[#E5E7EB]" />
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setTransferOpen(false)} className="h-9 px-3 rounded-lg border border-[#E5E7EB]">Скасувати</button>
              <button onClick={() => {
                const p = products.find(x => x.id === trProdId);
                if (p) setMovements(prev => [{ id: Date.now(), type: 'transfer', prod: p.name, qty: trQty, from: trFrom, to: trTo, note: trComment, at: new Date().toLocaleTimeString('uk-UA') }, ...prev]);
                setTransferOpen(false);
              }} className="h-9 px-4 rounded-lg bg-indigo-600 text-white font-semibold">Підтвердити</button>
            </div>
          </div>
        </div>
      )}

      {/* Write-off Modal */}
      {writeOffProd && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md p-5 space-y-3 shadow-xl text-xs">
            <div className="flex justify-between items-center"><h4 className="text-sm font-semibold text-rose-700">Списання товару</h4><button onClick={() => setWriteOffProd(null)}><X className="w-4 h-4 text-slate-400" /></button></div>
            <div className="p-2.5 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] font-semibold text-slate-900">{writeOffProd.name} (Залишок: {writeOffProd.stock_qty} {writeOffProd.unit})</div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={1} max={writeOffProd.stock_qty || 1} value={woQty} onChange={e => setWoQty(Number(e.target.value))} placeholder="Кількість" className="h-9 px-3 rounded-lg border border-[#E5E7EB]" />
              <select value={woReason} onChange={e => setWoReason(e.target.value)} className="h-9 px-2 rounded-lg border border-[#E5E7EB] bg-white">
                <option>Брак / Пошкодження</option><option>Прострочення</option><option>Потреби магазину</option><option>Нестача</option><option>Інше</option>
              </select>
            </div>
            <textarea required value={woComment} onChange={e => setWoComment(e.target.value)} placeholder="Обовʼязковий коментар до списання..." className="w-full h-20 p-2.5 rounded-lg border border-[#E5E7EB]" />
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setWriteOffProd(null)} className="h-9 px-3 rounded-lg border border-[#E5E7EB]">Скасувати</button>
              <button disabled={!woComment.trim()} onClick={async () => {
                await dbCall('products:save', { product: { ...writeOffProd, stock_qty: Math.max(0, Number(writeOffProd.stock_qty) - Number(woQty)) }, __user: user });
                setMovements(prev => [{ id: Date.now(), type: 'write_off', prod: writeOffProd.name, qty: woQty, from: 'Магазин', to: woReason, note: woComment, at: new Date().toLocaleTimeString('uk-UA') }, ...prev]);
                setWriteOffProd(null); onRefresh();
              }} className="h-9 px-4 rounded-lg bg-rose-600 text-white font-semibold disabled:opacity-40">Списати</button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Photo Lightbox */}
      {previewProd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setPreviewProd(null)}>
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-5 max-w-sm w-full shadow-2xl space-y-3" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">{previewProd.name}</h4>
                <div className="text-xs text-slate-500 font-mono">{previewProd.sku} · {formatMoney(previewProd.sale_price, currency)}</div>
              </div>
              <button onClick={() => setPreviewProd(null)} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="aspect-square rounded-xl bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center overflow-hidden">
              {previewProd.image_data ? (
                <img src={previewProd.image_data} alt={previewProd.name} className="w-full h-full object-cover" />
              ) : (
                <div className="text-center text-slate-400 text-xs space-y-2">
                  <ImageIcon className="w-10 h-10 mx-auto text-slate-300" />
                  <div>Фото ще не завантажено</div>
                </div>
              )}
            </div>
            <button onClick={() => { const target = previewProd; setPreviewProd(null); openEditor(target); }} className="w-full h-9 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold">
              {previewProd.image_data ? 'Змінити фото в картці' : 'Додати фото товару'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
