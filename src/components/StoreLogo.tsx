import React from 'react';

interface Props {
  mode?: string;
  initials?: string;
  color?: string;
  dataUrl?: string;
  size?: number;
  className?: string;
}

export const StoreLogo: React.FC<Props> = ({
  mode = 'generated',
  initials = 'MP',
  color = '#2563EB',
  dataUrl = '',
  size = 36,
  className = '',
}) => {
  if (mode === 'image' && dataUrl) {
    return (
      <img
        src={dataUrl}
        alt="Logo"
        style={{ width: size, height: size }}
        className={`rounded-xl object-cover border border-[#E5E7EB] bg-white shrink-0 ${className}`}
      />
    );
  }
  const safeInit = (initials || 'MP').trim().slice(0, 2).toUpperCase();
  if (safeInit === 'MP' || safeInit === 'МП' || safeInit === 'MA' || safeInit === 'МА') {
    return (
      <img
        src="./icon.png"
        alt="Магазин Pro"
        style={{ width: size, height: size }}
        className={`rounded-xl object-cover shrink-0 shadow-sm ${className}`}
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size, backgroundColor: color || '#2563EB', fontSize: Math.max(11, Math.round(size * 0.36)) }}
      className={`rounded-xl text-white font-bold flex items-center justify-center shrink-0 tracking-tight shadow-sm ${className}`}
    >
      {safeInit}
    </div>
  );
};
