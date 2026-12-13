"use client";

// Kamerayla barkod okutma. Okunan kod /urunler?q=<barkod> aramasına gider; o sayfa ürünü bulursa
// doğrudan ürün sayfasına yönlendirir (app/urunler/page.tsx, piinti_find_by_barcode).
// Tarayıcının kendi okuyucusu varsa (Android Chrome) o kullanılır. Yoksa (iPhone Safari, Firefox)
// zxing okuyucusu yalnız düğmeye basılınca yüklenir; wasm dosyası kendi sitemizden gelir (public/vendor).
// Görüntü hiçbir yere gönderilmez, okuma telefonda yapılır.

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ScanBarcode, X } from 'lucide-react';

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
const WASM_URL = '/vendor/zxing_reader-3.1.9.wasm'; // barcode-detector 3.2.6 -> zxing-wasm 3.1.9 (sürüm değişirse dosyayı yenile)

const SLOW_MS = 7000;

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

async function nativeDetector(): Promise<Detector | null> {
  const Native = (window as any).BarcodeDetector;
  if (!Native) return null;
  try {
    const supported: string[] = await Native.getSupportedFormats();
    const formats = FORMATS.filter((f) => supported.includes(f));
    return formats.length ? new Native({ formats }) : null;
  } catch {
    return null;
  }
}

async function zxingDetector(): Promise<Detector> {
  const mod = await import('barcode-detector/ponyfill');
  await mod.prepareZXingModule({
    overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? WASM_URL : prefix + path) },
    fireImmediately: true,
  });
  return new mod.BarcodeDetector({ formats: FORMATS as any });
}

/**
 * Yakındaki barkod bulanık çıkarsa hiçbir okuyucu okuyamaz. Sürekli netleme açılır; 2 kat yakınlaştırma ile
 * telefon netleyebildiği uzaklıkta (15-20 cm) dururken barkod yine büyük görünür. Desteklemeyen cihazda atlanır.
 */
async function sharpenCamera(track: MediaStreamTrack): Promise<void> {
  const caps: any = track.getCapabilities?.() || {};
  const wanted: any[] = [];
  if (caps.focusMode?.includes?.('continuous')) wanted.push({ focusMode: 'continuous' });
  if (caps.zoom?.max >= 2) wanted.push({ zoom: Math.max(2, caps.zoom.min || 1) });
  for (const c of wanted) {
    try { await track.applyConstraints({ advanced: [c] }); } catch { /* ayar yok: olduğu gibi devam */ }
  }
}

/** Ekranda görünen 4:3 alanı kopyalar: okuyucu yalnız kullanıcının gördüğü yere bakar. */
function visibleFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement): HTMLCanvasElement | null {
  const { videoWidth: vw, videoHeight: vh } = video;
  if (!vw || !vh) return null;
  const w = Math.min(vw, Math.round((vh * 4) / 3));
  const h = Math.min(vh, Math.round((vw * 3) / 4));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, (vw - w) / 2, (vh - h) / 2, w, h, 0, 0, w, h);
  return canvas;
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
  const [slow, setSlow] = useState(false); // birkaç saniyedir okunamadı: ipucu ve elle yazma çıkar
  const [typed, setTyped] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { setSupported(!!navigator.mediaDevices?.getUserMedia); }, []);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    setStatus('starting');
    setMessage('');
    setSlow(false);
    setTyped('');
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (stopped) return;
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        await sharpenCamera(stream.getVideoTracks()[0]);
        const detectors: Detector[] = [];
        const native = await nativeDetector();
        if (native) detectors.push(native);
        else detectors.push(await zxingDetector());
        if (stopped) return;
        setStatus('scanning');
        // Android'in kendi okuyucusu bazı telefonlarda hep boş döner ya da hata verir: zxing de devreye girer.
        if (native) zxingDetector().then((d) => { detectors.push(d); }, () => {});
        const canvas = document.createElement('canvas');
        let turn = 0;
        const tick = async () => {
          if (stopped) return;
          try {
            const frame = video.readyState >= 2 ? visibleFrame(video, canvas) : null;
            if (frame) {
              const codes = await detectors[turn++ % detectors.length].detect(frame);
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
          timer = setTimeout(tick, 120);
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
      clearTimeout(slowTimer);
      stream?.getTracks().forEach((t) => t.stop());
      document.removeEventListener('keydown', onKey);
    };
  }, [open, router]);

  const typedCode = typed.replace(/\D/g, '');
  const submitTyped = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (typedCode.length < 8 || typedCode.length > 14) return;
    setOpen(false);
    router.push(`/urunler?q=${typedCode}`);
  };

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
            <div className="relative aspect-[4/3] overflow-hidden bg-black">
              <video ref={videoRef} muted playsInline className="absolute inset-0 h-full w-full object-cover" />
              {status !== 'error' && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-[22%] top-1/2 h-24 -translate-y-1/2 rounded-lg border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              )}
              {status === 'error' && (
                <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white">{message}</p>
              )}
            </div>
            <p className="px-4 py-3 text-sm text-slate-600" aria-live="polite">
              {status === 'starting' && 'Kamera açılıyor…'}
              {status === 'scanning' && !slow && 'Barkodu çerçeveye getir, telefonu 15-20 cm uzakta tut. Okununca ürün sayfası açılır.'}
              {status === 'scanning' && slow && 'Henüz okuyamadım. Telefonu biraz uzaklaştır, ışıklı bir yerde sabit tut ya da barkodun altındaki numarayı yaz.'}
              {status === 'found' && `Barkod okundu: ${message}. Ürün aranıyor…`}
              {status === 'error' && 'Barkodun altındaki numarayı yazarak da arayabilirsin.'}
            </p>
            {(status === 'error' || (slow && status !== 'found')) && (
              // Bu pencere arama formunun içinde durur: iç içe form olmasın diye Enter ve düğme elle yakalanır.
              <div className="flex gap-2 px-4 pb-4">
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') submitTyped(e); }}
                  aria-label="Barkod numarası"
                  placeholder="Barkod numarası"
                  className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-base text-slate-900 outline-none focus:border-primary"
                />
                <button type="button" onClick={submitTyped} disabled={typedCode.length < 8 || typedCode.length > 14} className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer disabled:cursor-default">
                  Ara
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
