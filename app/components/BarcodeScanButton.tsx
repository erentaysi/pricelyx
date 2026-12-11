"use client";

// Kamerayla barkod okutma. Okunan kod /urunler?q=<barkod> aramasına gider; o sayfa ürünü bulursa
// doğrudan ürün sayfasına yönlendirir (app/urunler/page.tsx, piinti_find_by_barcode).
// Tarayıcının kendi okuyucusu varsa (Android Chrome) o kullanılır. Yoksa (iPhone Safari, Firefox)
// zxing okuyucusu yalnız düğmeye basılınca yüklenir; wasm dosyası kendi sitemizden gelir (public/vendor).
// Görüntü hiçbir yere gönderilmez, okuma telefonda yapılır.

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ScanBarcode, X } from 'lucide-react';

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const WASM_URL = '/vendor/zxing_reader-3.1.9.wasm'; // barcode-detector 3.2.6 -> zxing-wasm 3.1.9 (sürüm değişirse dosyayı yenile)

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

async function makeDetector(): Promise<Detector> {
  const Native = (window as any).BarcodeDetector;
  if (Native) {
    try {
      const supported: string[] = await Native.getSupportedFormats();
      const formats = FORMATS.filter((f) => supported.includes(f));
      if (formats.length) return new Native({ formats });
    } catch { /* yedeğe geç */ }
  }
  const mod = await import('barcode-detector/ponyfill');
  mod.prepareZXingModule({
    overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? WASM_URL : prefix + path) },
    fireImmediately: true,
  });
  return new mod.BarcodeDetector({ formats: FORMATS as any });
}

function cameraError(e: any): string {
  const name = e?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Kamera izni verilmedi. Tarayıcı ayarlarından bu siteye kamera izni verip tekrar dene.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Bu cihazda kamera bulunamadı.';
  if (name === 'NotReadableError') return 'Kamera başka bir uygulama tarafından kullanılıyor olabilir. Onu kapatıp tekrar dene.';
  return 'Kamera açılamadı. Barkod numarasını arama kutusuna yazarak da arayabilirsin.';
}

export default function BarcodeScanButton() {
  const router = useRouter();
  const [supported, setSupported] = useState(false);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'starting' | 'scanning' | 'found' | 'error'>('starting');
  const [message, setMessage] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setSupported(!!navigator.mediaDevices?.getUserMedia); }, []);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setStatus('starting');
    setMessage('');
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (stopped) return;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const detector = await makeDetector();
        if (stopped) return;
        setStatus('scanning');
        const tick = async () => {
          if (stopped) return;
          try {
            if (video.readyState >= 2) {
              const codes = await detector.detect(video);
              const code = codes.map((c) => (c.rawValue || '').replace(/\D/g, '')).find((v) => v.length >= 8 && v.length <= 14);
              if (code && !stopped) {
                stopped = true;
                setStatus('found');
                setMessage(code);
                navigator.vibrate?.(60);
                stream?.getTracks().forEach((t) => t.stop());
                router.push(`/urunler?q=${code}`);
                setTimeout(() => setOpen(false), 400);
                return;
              }
            }
          } catch { /* tek kare okunamadı, devam */ }
          timer = setTimeout(tick, 200);
        };
        tick();
      } catch (e) {
        if (stopped) return;
        setStatus('error');
        setMessage(cameraError(e));
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      document.removeEventListener('keydown', onKey);
    };
  }, [open, router]);

  if (!supported) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Kamerayla barkod okut"
        title="Kamerayla barkod okut"
        className="w-11 shrink-0 flex items-center justify-center text-slate-500 hover:text-primary transition-colors cursor-pointer"
      >
        <ScanBarcode className="w-5 h-5" aria-hidden="true" />
      </button>

      {open && (
        <div role="dialog" aria-modal="true" aria-labelledby="scan-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <h2 id="scan-title" className="text-base font-semibold text-slate-900">Barkod okut</h2>
              <button ref={closeRef} type="button" onClick={() => setOpen(false)} aria-label="Kapat" className="w-10 h-10 -mr-2 flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="relative aspect-[4/3] bg-black">
              <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
              {status !== 'error' && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-lg border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              )}
              {status === 'error' && (
                <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">{message}</p>
              )}
            </div>
            <p className="px-4 py-3 text-sm text-slate-600" aria-live="polite">
              {status === 'starting' && 'Kamera açılıyor…'}
              {status === 'scanning' && 'Ürünün barkodunu çerçevenin içine getir. Okununca ürün sayfası açılır.'}
              {status === 'found' && `Barkod okundu: ${message}. Ürün aranıyor…`}
              {status === 'error' && 'İstersen barkodun altındaki numarayı arama kutusuna yazabilirsin.'}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
