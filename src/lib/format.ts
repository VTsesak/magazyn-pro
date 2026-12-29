import * as XLSX from 'xlsx';
import { Order, PrinterProfile, Product, Stocktake, StocktakeItem } from './types';

export function formatMoney(val: number | null | undefined, currency = '₴') {
  if (val === null || val === undefined) return '—';
  return `${Math.round(Number(val)).toLocaleString('uk-UA')} ${currency}`;
}

export function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return String(iso);
  }
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return String(iso);
  }
}

export function exportRowsToFile(rows: Record<string, any>[], filename: string, format: 'xlsx' | 'csv' | 'json') {
  if (format === 'json') {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, `${filename}.${format}`, { bookType: format });
}

export function printDocumentHtml(html: string, title = 'Document') {
  if (window.crmAPI?.printHtml) {
    window.crmAPI.printHtml(html, title);
    return;
  }
  const win = window.open('', '_blank', 'width=860,height=720');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 250);
}

const PAY_STATUS_LABELS: Record<string, string> = {
  paid_full: 'Оплачено повністю',
  partial: 'Часткова оплата',
  cod: 'Післяплата',
  unpaid: 'Не оплачено',
};

const PAY_METHOD_LABELS: Record<string, string> = {
  cash: 'Готівка',
  card: 'Картка (термінал)',
  iban: 'Рахунок ФОП (IBAN)',
  credit: 'Кредит / Частинами',
  certificate: 'Сертифікат',
  transfer: 'Переказ',
};

const DELIVERY_LABELS: Record<string, string> = {
  novaposhta: 'Нова Пошта',
  ukrposhta: 'Укрпошта',
  meest: 'Meest Express',
  courier: 'Власний курʼєр',
};

export function buildReceiptHtml(
  order: Order,
  settingsOrName: Record<string, string> | string = {},
  profile: PrinterProfile = '58mm'
) {
  const s: Record<string, string> = typeof settingsOrName === 'string' ? { store_name: settingsOrName } : settingsOrName;
  const storeName = s.store_name || 'Магазин Pro';
  const currency = s.currency || '₴';
  const isThermal = profile === '48mm' || profile === '52mm' || profile === '58mm' || profile === '80mm';
  const widthMm = profile === '48mm' ? '48mm' : profile === '52mm' ? '52mm' : profile === '58mm' ? '58mm' : profile === '80mm' ? '80mm' : profile === 'A5' ? '148mm' : '210mm';
  const fontSize = profile === '48mm' || profile === '52mm' ? '10px' : isThermal ? '11px' : '12px';

  const logoHtml = s.store_logo_mode === 'image' && s.store_logo_data
    ? `<img src="${s.store_logo_data}" style="width:36px;height:36px;object-fit:cover;border-radius:8px;margin-bottom:4px" />`
    : `<div style="width:32px;height:32px;border-radius:8px;background:${s.store_logo_color || '#2563EB'};color:#fff;font-weight:800;font-size:12px;display:inline-flex;align-items:center;justify-content:center;margin-bottom:4px">${(s.store_logo_initials || 'MP').slice(0, 2).toUpperCase()}</div>`;

  const rows = (order.items || []).map((it, i) => isThermal
    ? `<div style="border-bottom:1px dotted #d1d5db;padding:4px 0">
         <div style="font-weight:600">${it.product_name}</div>
         <div style="display:flex;justify-content:space-between;color:#374151">
           <span>${it.qty} × ${formatMoney(it.unit_price, currency)}</span>
           <b>${formatMoney(it.qty * it.unit_price, currency)}</b>
         </div>
       </div>`
    : `<tr><td>${i + 1}</td><td>${it.product_name}</td><td style="text-align:right">${it.qty}</td><td style="text-align:right">${formatMoney(it.unit_price, currency)}</td><td style="text-align:right"><b>${formatMoney(it.qty * it.unit_price, currency)}</b></td></tr>`
  ).join('');

  const remaining = Math.max(0, Number(order.total || 0) - Number(order.paid_amount ?? order.total));

  const deliveryHtml = order.delivery_enabled
    ? `<div style="margin-top:8px;padding:6px;border:1px solid #e5e7eb;border-radius:6px;font-size:0.92em">
         <div><b>Доставка:</b> ${DELIVERY_LABELS[order.delivery_service || ''] || order.delivery_service} (${order.delivery_type === 'courier' ? 'Курʼєр' : 'Відділення'})</div>
         ${order.delivery_address ? `<div>Адреса: ${order.delivery_address}</div>` : ''}
         ${order.delivery_tracking ? `<div>ТТН: <b>${order.delivery_tracking}</b></div>` : ''}
       </div>`
    : '';

  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: ${isThermal ? `${widthMm} auto` : profile}; margin: ${isThermal ? '0' : '12mm'}; }
    body { font-family: Inter, system-ui, Arial, sans-serif; color: #111827; font-size: ${fontSize}; margin: 0; padding: ${isThermal ? '8px' : '20px'}; width: ${isThermal ? '100%' : 'auto'}; box-sizing: border-box; }
    .center { text-align: center; }
    .muted { color: #6B7280; font-size: 0.9em; }
    .sep { border-top: 1px dashed #9CA3AF; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; }
    th, td { border: 1px solid #E5E7EB; padding: 6px; text-align: left; }
    th { background: #F9FAFB; font-weight: 600; }
    .barcode { font-family: monospace; letter-spacing: 2px; font-size: 0.95em; margin-top: 8px; }
  </style></head><body>
    <div class="center">
      ${logoHtml}
      <div style="font-size:1.25em;font-weight:800">${storeName}</div>
      ${s.store_phone ? `<div class="muted">${s.store_phone}</div>` : ''}
      ${s.store_address ? `<div class="muted">${s.store_address}</div>` : ''}
      ${s.store_edrpou ? `<div class="muted">ЄДРПОУ: ${s.store_edrpou}</div>` : ''}
      ${s.store_iban ? `<div class="muted" style="word-break:break-all">IBAN: ${s.store_iban}</div>` : ''}
    </div>
    <div class="sep"></div>
    <div class="row"><span><b>Чек ${order.order_number}</b></span><span>${formatDateTime(order.created_at)}</span></div>
    ${order.customer_name ? `<div class="row"><span>Клієнт:</span><span>${order.customer_name}</span></div>` : ''}
    <div class="row"><span>Оплата:</span><span>${PAY_METHOD_LABELS[order.payment_method] || order.payment_method}</span></div>
    <div class="row"><span>Статус:</span><span>${PAY_STATUS_LABELS[order.payment_status || 'paid_full'] || 'Оплачено'}</span></div>
    <div class="sep"></div>
    ${isThermal ? rows : `<table><thead><tr><th>№</th><th>Товар</th><th style="text-align:right">К-сть</th><th style="text-align:right">Ціна</th><th style="text-align:right">Сума</th></tr></thead><tbody>${rows}</tbody></table>`}
    <div style="margin-top:8px">
      ${order.discount > 0 ? `<div class="row"><span>Знижка:</span><span>−${formatMoney(order.discount, currency)}</span></div>` : ''}
      ${(order.loyalty_discount || 0) > 0 ? `<div class="row"><span>Бонуси Лояльність PRO:</span><span>−${formatMoney(order.loyalty_discount, currency)}</span></div>` : ''}
      <div class="row" style="font-size:1.2em;font-weight:800;margin-top:4px"><span>РАЗОМ:</span><span>${formatMoney(order.total, currency)}</span></div>
      ${order.payment_status === 'partial' ? `<div class="row muted"><span>Внесено: ${formatMoney(order.paid_amount, currency)}</span><span>До доплати: <b>${formatMoney(remaining, currency)}</b></span></div>` : ''}
    </div>
    ${deliveryHtml}
    <div class="sep"></div>
    <div class="center">
      <div>${s.receipt_footer || 'Дякуємо за покупку!'}</div>
      ${s.store_social ? `<div class="muted">${s.store_social}</div>` : ''}
      <div class="barcode">||| ${order.order_number} |||</div>
    </div>
  </body></html>`;
}

export function buildStocktakeActHtml(st: Stocktake, items: StocktakeItem[], storeName = 'Магазин Pro') {
  const rows = items.map((it, i) => {
    const diff = Number(it.actual_qty) - Number(it.expected_qty);
    return `<tr><td>${i + 1}</td><td>${it.sku || ''}</td><td>${it.name}</td><td>${it.expected_qty}</td><td>${it.actual_qty}</td><td>${diff > 0 ? '+' : ''}${diff}</td></tr>`;
  }).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Inter,Arial,sans-serif;padding:24px;font-size:12px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #E5E7EB;padding:8px;text-align:left}th{background:#F9FAFB}</style></head><body>
    <h1>${storeName} — Акт переобліку: ${st.title}</h1>
    <div>Дата: ${formatDateTime(st.started_at)} · Статус: ${st.status} · Сканер: ${st.scanner_count} / Ручний: ${st.manual_count}</div>
    <table><thead><tr><th>№</th><th>SKU</th><th>Товар</th><th>Облік</th><th>Факт</th><th>Різниця</th></tr></thead><tbody>${rows}</tbody></table>
  </body></html>`;
}

export function buildPriceTagsHtml(products: Product[], storeName = 'Магазин Pro', currency = '₴') {
  const tags = products.slice(0, 24).map(p => `<div style="border:1px dashed #9CA3AF;border-radius:8px;padding:12px;text-align:center">
    <div style="font-size:10px;color:#6B7280">${storeName}</div>
    <div style="font-weight:600;margin:6px 0;min-height:28px">${p.name}</div>
    <div style="font-size:20px;font-weight:800">${formatMoney(p.sale_price, currency)}</div>
    <div style="font-family:monospace;font-size:10px;color:#4B5563;margin-top:6px">|||| ${p.barcode || p.sku} ||||</div>
  </div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Inter,Arial,sans-serif;padding:16px}.tags{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}</style></head><body><div class="tags">${tags}</div></body></html>`;
}
