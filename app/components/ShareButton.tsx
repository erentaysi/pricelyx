"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";

// Telefonda sistemin paylaş menüsü açılır; masaüstünde link panoya kopyalanır.
export default function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        /* kullanıcı vazgeçti */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* pano izni yok */
    }
  };

  return (
    <button
      type="button"
      onClick={share}
      aria-label={copied ? "Link kopyalandı" : "Paylaş"}
      title={copied ? "Link kopyalandı" : "Paylaş"}
      className="w-12 h-12 bg-white/80 backdrop-blur border border-slate-100 text-slate-500 hover:text-primary hover:border-primary/20 rounded-2xl flex items-center justify-center shadow-xl transition-all duration-300 hover:scale-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      {copied ? <Check className="w-5 h-5 text-emerald-600" aria-hidden="true" /> : <Share2 className="w-5 h-5" aria-hidden="true" />}
    </button>
  );
}
