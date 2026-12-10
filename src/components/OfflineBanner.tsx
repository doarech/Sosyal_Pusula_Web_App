import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 right-4 md:left-auto md:right-5 md:max-w-sm z-40 rounded-2xl px-4 py-2.5 border shadow-lg flex items-center gap-2.5 text-xs font-medium"
      style={{
        backgroundColor: 'var(--sp-surface)',
        borderColor: 'var(--sp-primary)',
        color: 'var(--sp-on-surface)',
      }}
    >
      <WifiOff className="w-4 h-4 shrink-0" style={{ color: 'var(--sp-primary)' }} />
      <span>
        Çevrimdışı mod — Mevcut haftalık planın ve kayıtlı verilerin cihazından görüntüleniyor.
      </span>
    </div>
  );
};
