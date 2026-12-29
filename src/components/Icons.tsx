import React from 'react';

interface IconProps {
  className?: string;
}

// === NAVIGATION / MODULE ICONS ===
export const FunnelIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 5h18l-7 8v5l-4 2v-7L3 5z" />
    <circle cx="12" cy="8.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const OrdersIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M6 3h12a1 1 0 0 1 1 1v16l-3-2-2 2-2-2-2 2-2-2-3 2V4a1 1 0 0 1 1-1z" />
    <path d="M9 8h6M9 12h4" />
  </svg>
);

export const OrderListsIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M4 6l1.5 1.5L7.5 5M4 12l1.5 1.5L7.5 11" />
    <circle cx="5.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

export const BuyersIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 19.5c0-3.2 2.9-5.5 6.5-5.5s6.5 2.3 6.5 5.5" />
    <path d="M16.5 10.5a2.5 2.5 0 1 0 0-5M17.5 14c2.2.4 4 2 4 4.5" />
  </svg>
);

export const CallHistoryIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
    <path d="M15 4v4h4M19 4l-4 4" />
  </svg>
);

export const PaymentLogIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M3 10h18M7 15h4M15.5 15h1.5" />
  </svg>
);

export const ProductsGridIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3l7 4v10l-7 4-7-4V7l7-4z" />
    <path d="M12 12l7-4M12 12v9M12 12L5 8" />
  </svg>
);

export const StockLevelsIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 19h16" />
    <rect x="5" y="11" width="3.5" height="8" rx="0.8" />
    <rect x="10.25" y="6" width="3.5" height="13" rx="0.8" />
    <rect x="15.5" y="13.5" width="3.5" height="5.5" rx="0.8" />
  </svg>
);

export const StockMovementIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 8h13l-3-3M20 16H7l3 3" />
  </svg>
);

export const CategoriesIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <circle cx="17.5" cy="17.5" r="3.5" />
  </svg>
);

export const AnalyticsIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 19V5M4 19h16" />
    <path d="M7 15l4-4 3 3 5-6" />
    <circle cx="19" cy="8" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

export const SettingsGearIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export const PereoblikIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={className}>
    <path d="M4 6v12M7.5 6v12M11 6v12M14.5 6v12M18 6v12M20.5 6v12" />
    <path d="M2 12h20" stroke="#10B981" strokeWidth="1.6" />
  </svg>
);

export const LoyaltyIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3l2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9L12 3z" />
  </svg>
);

export const ImportExportIcon: React.FC<IconProps> = ({ className = 'w-[18px] h-[18px]' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M8 16V4m0 0L4 8m4-4l4 4" />
    <path d="M16 8v12m0 0l-4-4m4 4l4-4" />
  </svg>
);

// === ACTION ICONS ===
export const AddOrderIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 4h11l3 3v4" />
    <path d="M5 4v16h7" />
    <path d="M17 14v6M14 17h6" />
  </svg>
);

export const AddProductIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 3l7 4v4.5M12 3L5 7v10l7 4" />
    <path d="M17 14v6M14 17h6" />
  </svg>
);

export const AddPaymentIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="2" y="5" width="16" height="12" rx="2" />
    <path d="M2 9.5h16" />
    <circle cx="19" cy="17" r="4" fill="currentColor" stroke="none" opacity="0.2" />
    <path d="M19 15v4M17 17h4" />
  </svg>
);

export const StatusFilterIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
);

export const ColumnsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="4" width="5" height="16" rx="1" />
    <rect x="10" y="4" width="5" height="16" rx="1" />
    <rect x="17" y="4" width="4" height="16" rx="1" />
  </svg>
);

export const ReceiptPrintIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M7 9V3h10v6" />
    <rect x="3" y="9" width="18" height="8" rx="2" />
    <path d="M7 14h10v7l-2-1.2L12 21l-3-1.2L7 21v-7z" />
  </svg>
);

export const EditPencilIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
  </svg>
);

export const DeleteBinIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 7h16M10 11v6M14 11v6" />
    <path d="M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

// === PAYMENT METHOD ICONS ===
export const CashIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <circle cx="12" cy="12" r="2.8" />
    <path d="M6 12h.01M18 12h.01" strokeWidth="2.4" />
  </svg>
);

export const CardPayIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="2" y="5" width="20" height="14" rx="2.5" />
    <path d="M2 10h20M6 15h4" />
  </svg>
);

export const IbanBankIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#6366F1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 10l9-6 9 6H3z" />
    <path d="M5 10v8M10 10v8M14 10v8M19 10v8M3 20h18" />
  </svg>
);

export const CreditPayIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
    <path d="M12 3a9 9 0 0 1 9 9" strokeWidth="2.4" />
  </svg>
);

export const CertificateIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#EC4899" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" />
    <path d="M7.5 8a2.5 2.5 0 1 1 4.5-1.5M16.5 8a2.5 2.5 0 1 0-4.5-1.5" />
  </svg>
);

export const PartialPayIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="1.8" className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 3a9 9 0 0 1 0 18z" fill="#D97706" opacity="0.35" stroke="none" />
  </svg>
);

export const CodPayIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M3 7h11v10H3zM14 10h4l3 3v4h-7" />
    <circle cx="7" cy="18" r="1.8" />
    <circle cx="17.5" cy="18" r="1.8" />
  </svg>
);

// === DELIVERY BRAND BADGES (Local offline official-style logos) ===
export const DeliveryIcon: React.FC<{ id: string; className?: string }> = ({ id, className = 'w-5 h-5' }) => {
  if (id === 'novaposhta') {
    return <img src="./logos/delivery/novaposhta.svg" alt="Нова Пошта" className={`rounded-[5px] object-contain shrink-0 ${className}`} />;
  }
  if (id === 'ukrposhta') {
    return <img src="./logos/delivery/ukrposhta.svg" alt="Укрпошта" className={`rounded-[5px] object-contain shrink-0 ${className}`} />;
  }
  if (id === 'meest') {
    return <img src="./logos/delivery/meest.svg" alt="Meest Express" className={`rounded-[5px] object-contain shrink-0 ${className}`} />;
  }
  if (id === 'courier') {
    return (
      <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
        <rect width="24" height="24" rx="5" fill="#10B981" />
        <path d="M5 15h9V8H5v7zm9-4h3l2 2v2h-5v-4z" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinejoin="round" />
        <circle cx="8" cy="16.5" r="1.4" fill="#fff" />
        <circle cx="16.5" cy="16.5" r="1.4" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <rect width="24" height="24" rx="5" fill="#334155" />
      <path d="M5 9l1.5-3h11L19 9v9H5V9zm4 5h6" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

// === ORDER SOURCE ICONS ===
export const SourceIcon: React.FC<{ id: string; className?: string }> = ({ id, className = 'w-4 h-4' }) => {
  if (id === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" className={className}>
        <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#igGrad)" />
        <defs>
          <linearGradient id="igGrad" x1="0" y1="24" x2="24" y2="0">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="50%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <circle cx="12" cy="12" r="4" fill="none" stroke="#fff" strokeWidth="1.8" />
        <circle cx="17.2" cy="6.8" r="1.1" fill="#fff" />
      </svg>
    );
  }
  if (id === 'telegram') {
    return (
      <svg viewBox="0 0 24 24" className={className}>
        <circle cx="12" cy="12" r="10" fill="#2AABEE" />
        <path d="M16.8 7.5l-2 9.5c-.15.65-.55.8-1.1.5l-3-2.2-1.45 1.4c-.16.16-.3.3-.6.3l.2-3 5.5-5c.24-.2-.05-.32-.37-.12l-6.8 4.3-2.9-.9c-.63-.2-.64-.63.13-.93l11.4-4.4c.53-.2 1 .13.8.95z" fill="#fff" />
      </svg>
    );
  }
  if (id === 'website') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="#0EA5E9" strokeWidth="1.8" className={className}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
      </svg>
    );
  }
  if (id === 'phone') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
        <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="#2563EB" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 9l1.5-5h15L21 9v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9z" />
      <path d="M9 20v-6h6v6M3 9h18" />
    </svg>
  );
};

export function renderPayIconById(id: string, className = 'w-4 h-4') {
  switch (id) {
    case 'cash': return <CashIcon className={className} />;
    case 'card': return <CardPayIcon className={className} />;
    case 'iban': return <IbanBankIcon className={className} />;
    case 'credit': return <CreditPayIcon className={className} />;
    case 'certificate': return <CertificateIcon className={className} />;
    case 'partial': return <PartialPayIcon className={className} />;
    case 'cod': return <CodPayIcon className={className} />;
    default: return <CardPayIcon className={className} />;
  }
}
