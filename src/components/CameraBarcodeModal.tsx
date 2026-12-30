import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';

interface Props {
  open: boolean;
  lang: 'uk' | 'en';
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

export const CameraBarcodeModal: React.FC<Props> = ({ open, lang, onDetected, onClose }) => {
  const isEn = lang === 'en';
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [err, setErr] = useState('');
  const [manual, setManual] = useState('');
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer: any = null;
    let stopped = false;

    const start = async () => {
      setErr('');
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setErr(isEn ? 'Camera API unavailable on this device. Enter barcode manually below.' : 'Камера недоступна на цьому пристрої. Введіть штрихкод вручну нижче.');
          return;
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) { stream.getTracks().forEach(t => t.stop()); return; }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setActive(true);
        }

        const BD = (window as any).BarcodeDetector;
        if (BD) {
          const detector = new BD({ formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a', 'upc_e'] });
          timer = setInterval(async () => {
            if (!videoRef.current || stopped) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes && codes.length > 0 && codes[0].rawValue) {
                stopped = true;
                onDetected(String(codes[0].rawValue));
                onClose();
              }
            } catch {}
          }, 300);
        }
      } catch {
        setErr(isEn ? 'Camera permission denied or no camera found. Use manual input below.' : 'Немає доступу до камери або камера не знайдена. Використайте поле нижче.');
      }
    };
    start();

    return () => {
      stopped = true;
      setActive(false);
      if (timer) clearInterval(timer);
      if (stream) stream.getTracks().forEach(t => t.stop());
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E5E7EB] w-full max-w-md overflow-hidden shadow-2xl">
        <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Camera className="w-4 h-4 text-indigo-600" />
            {isEn ? 'Camera barcode scanner' : 'Сканер штрихкодів камерою'}
          </div>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative w-full aspect-[4/3] bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            {active && (
              <div className="pointer-events-none absolute inset-6 border-2 border-emerald-400/80 rounded-xl">
                <div className="absolute inset-x-3 top-1/2 h-0.5 bg-rose-500/80" />
              </div>
            )}
            {!active && !err && <span className="text-xs text-slate-300">{isEn ? 'Starting camera...' : 'Запуск камери...'}</span>}
          </div>

          {err && <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">{err}</div>}

          <form
            onSubmit={e => {
              e.preventDefault();
              if (manual.trim()) { onDetected(manual.trim()); setManual(''); onClose(); }
            }}
            className="flex gap-2"
          >
            <input
              value={manual}
              onChange={e => setManual(e.target.value)}
              placeholder={isEn ? 'Or type barcode manually...' : 'Або введіть штрихкод вручну...'}
              className="flex-1 h-11 px-3 rounded-xl border border-[#E5E7EB] text-sm font-mono"
            />
            <button type="submit" className="h-11 px-4 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1">
              <Check className="w-4 h-4" /> OK
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
