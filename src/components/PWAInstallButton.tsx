import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'home-banner';
}

const DISMISS_KEY = 'sosyal_pusula_install_banner_dismissed';

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  if (isInstalled) {
    return null;
  }

  if (variant === 'compact') {
    if (!isInstallable && !isIOS) return null;

    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (isInstallable) {
              void install();
            } else {
              setShowGuide(true);
            }
          }}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-outline)',
            color: 'var(--sp-primary)',
          }}
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Ana Ekrana Ekle</span>
        </button>
        {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  if (dismissed) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      <section
        aria-label="Ana ekrana ekleme hatırlatıcısı"
        className="rounded-[22px] p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        style={{
          backgroundColor: 'var(--sp-surface)',
          borderColor: 'var(--sp-outline)',
        }}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--sp-primary-container)' }}
          >
            <Smartphone className="w-4 h-4" style={{ color: 'var(--sp-primary)' }} />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
              Ana Ekrana Ekle
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Sosyal Pusula’yı ana ekranına ekleyerek tek dokunuşla açabilir, internet yokken de
              haftalık planını görüntüleyebilirsin.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => {
              if (isInstallable) {
                void install();
              } else {
                setShowGuide(true);
              }
            }}
            className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer hover:opacity-90"
            style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
          >
            {isIOS ? <Share className="w-3.5 h-3.5 shrink-0" /> : <Download className="w-3.5 h-3.5 shrink-0" />}
            <span>{isInstallable || isIOS ? 'Ana Ekrana Ekle' : 'Nasıl Eklenir?'}</span>
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Hatırlatıcıyı kapat"
            className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer hover:opacity-80"
            style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface-variant)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </section>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
};

const InstallGuideModal: React.FC<{ isIOS: boolean; onClose: () => void }> = ({
  isIOS,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
    onClick={onClose}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-guide-title"
      className="w-full max-w-sm rounded-3xl p-6 border shadow-2xl space-y-4"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3">
        <h3
          id="pwa-install-guide-title"
          className="text-base font-bold font-display"
          style={{ color: 'var(--sp-on-surface)' }}
        >
          {isIOS ? 'iPhone / iPad’de Ana Ekrana Ekle' : 'Ana Ekrana Ekleme Rehberi'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
          style={{ color: 'var(--sp-on-surface-variant)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {isIOS ? (
        <ol
          className="space-y-2.5 text-xs leading-relaxed list-decimal list-inside"
          style={{ color: 'var(--sp-on-surface-variant)' }}
        >
          <li>
            Safari çubuğundaki <strong>Paylaş</strong> simgesine dokun.
          </li>
          <li>
            Açılan menüde aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğine dokun.
          </li>
          <li>
            Sağ üstteki <strong>Ekle</strong> butonuna basarak Sosyal Pusula’yı ana ekranına ekle.
          </li>
        </ol>
      ) : (
        <ol
          className="space-y-2.5 text-xs leading-relaxed list-decimal list-inside"
          style={{ color: 'var(--sp-on-surface-variant)' }}
        >
          <li>
            Tarayıcının adres çubuğundaki <strong>Yükle</strong> simgesine veya sağ üstteki{' '}
            <strong>menü (⋮)</strong> butonuna dokun.
          </li>
          <li>
            <strong>“Ana ekrana ekle”</strong> veya <strong>“Uygulamayı yükle”</strong> seçeneğini
            seç.
          </li>
          <li>
            Onayladığında Sosyal Pusula cihazına uygulama kısayolu olarak eklenecektir.
          </li>
        </ol>
      )}

      <button
        type="button"
        onClick={onClose}
        className="w-full min-h-[42px] rounded-xl text-xs font-bold cursor-pointer"
        style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
      >
        Anladım
      </button>
    </div>
  </div>
);
