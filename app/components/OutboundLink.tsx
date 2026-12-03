'use client';

import React from 'react';

interface OutboundLinkProps {
  href: string;
  productId: string;
  vendorId: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Mağaza linki: doğrudan mağazaya (ya da ortaklık linkine) gider, araya bizim sunucumuz girmez.
 * Tıklama istatistiği tarayıcıdan arka planda gönderilir (sendBeacon: sayfa kapansa da iletilir).
 * Eskiden /git/[id] üzerinden gidiyordu: veritabanı Seul'de olduğundan her tıklama ~0,5-1 sn bekliyordu.
 */
export default function OutboundLink({ href, productId, vendorId, className, children }: OutboundLinkProps) {
  const track = () => {
    try {
      const body = JSON.stringify({ productId, vendorId });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/click', new Blob([body], { type: 'application/json' }));
      else fetch('/api/click', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
    } catch {
      /* istatistik gönderilemedi: kullanıcı yine mağazaya gider */
    }
  };
  return (
    <a
      href={href}
      target="_blank"
      // Mağaza (affiliate) linki: Google kuralı gereği sponsored + nofollow
      rel="sponsored nofollow noopener noreferrer"
      onClick={track}
      onAuxClick={(e) => { if (e.button === 1) track(); }}
      className={className}
    >
      {children}
    </a>
  );
}
