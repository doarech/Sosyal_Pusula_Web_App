import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  History,
  LogIn,
  LogOut,
  Moon,
  Quote,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useCompass } from '../data/compassStore';
import { BRAND_TONES, SCREEN_TIME_COLOR } from '../theme/brandTones';

interface SettingsScreenProps {
  onBack: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenHistory: () => void;
  onOpenDigitalBalance: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onBack,
  onOpenAuth,
  onOpenHistory,
  onOpenDigitalBalance,
}) => {
  const {
    accountUser,
    isCloudSyncing,
    cloudSyncError,
    refreshCloudData,
    logoutAccount,
    brandTone,
    setBrandTone,
    isDarkTheme,
    toggleDarkMode,
    showMotivationCard,
    setShowMotivationCard,
    hasScreenTrackingEnabled,
    trackedScreenHours,
    setTrackedScreenHours,
    clearAllUserData,
  } = useCompass();

  const [showResetModal, setShowResetModal] = useState(false);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3.5 rounded-2xl border inline-flex items-center gap-2 text-xs font-semibold cursor-pointer hover:opacity-85"
          style={{
            backgroundColor: 'var(--sp-surface)',
            borderColor: 'var(--sp-outline)',
            color: 'var(--sp-on-surface)',
          }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Geri</span>
        </button>
        <h1 className="text-2xl font-bold font-display" style={{ color: 'var(--sp-on-bg)' }}>
          Ayarlar & Tercihler
        </h1>
      </div>

      {/* Account & Cloud Sync */}
      <section
        className="rounded-[24px] p-5 border space-y-4"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--sp-primary-container)' }}
            >
              {accountUser ? (
                <UserCheck className="w-5 h-5" style={{ color: 'var(--sp-primary)' }} />
              ) : (
                <Cloud className="w-5 h-5" style={{ color: 'var(--sp-primary)' }} />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
                Hesap & Yedekleme (İsteğe Bağlı)
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--sp-on-surface-variant)' }}>
                {accountUser
                  ? `@${accountUser.username} hesabıyla oturum açık · Verilerin bulutta yedekleniyor`
                  : 'Hesap açmadan da tüm özellikleri kullanabilirsin; dilersen verilerini başka cihazlara aktarmak için giriş yapabilirsin'}
              </p>
            </div>
          </div>
        </div>

        {cloudSyncError && (
          <p className="text-xs font-medium" style={{ color: 'var(--sp-error)' }}>
            {cloudSyncError}
          </p>
        )}

        {accountUser ? (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void refreshCloudData()}
              disabled={isCloudSyncing}
              className="min-h-[42px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-85 disabled:opacity-50"
              style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCloudSyncing ? 'animate-spin' : ''}`} />
              <span>{isCloudSyncing ? 'Senkronize Ediliyor...' : 'Buluttan Yenile'}</span>
            </button>
            <button
              type="button"
              onClick={() => void logoutAccount()}
              className="min-h-[42px] px-4 rounded-xl border text-xs font-bold inline-flex items-center gap-2 cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--sp-error)', color: 'var(--sp-error)' }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Çıkış Yap</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Giriş Yap</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="min-h-[40px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:opacity-85"
              style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface-variant)' }}
            >
              <span>Yeni Hesap Oluştur</span>
            </button>
          </div>
        )}
      </section>

      {/* Brand Tone selector */}
      <section
        className="rounded-[24px] p-5 border space-y-4"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div>
          <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            Logo & Renk Teması
          </h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Uygulamanın marka simgesini ve renk paletini seç
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {BRAND_TONES.map((tone) => {
            const isSel = brandTone === tone.key;
            return (
              <button
                key={tone.key}
                type="button"
                onClick={() => setBrandTone(tone.key)}
                className="p-3.5 rounded-2xl border flex items-center gap-3 text-left cursor-pointer transition-colors"
                style={{
                  backgroundColor: isSel ? 'var(--sp-primary-container)' : 'transparent',
                  borderColor: isSel ? 'var(--sp-primary)' : 'var(--sp-outline)',
                }}
              >
                <img
                  src={tone.logoUrl}
                  alt={tone.displayName}
                  className="w-11 h-11 rounded-xl object-cover shrink-0 border"
                  style={{ borderColor: 'var(--sp-outline)' }}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold truncate" style={{ color: 'var(--sp-on-surface)' }}>
                    {tone.displayName}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    {tone.subtitle}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full border"
                    style={{ backgroundColor: tone.previewSurface, borderColor: 'var(--sp-outline)' }}
                  />
                  {isSel && (
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: 'var(--sp-primary)', color: 'var(--sp-on-primary)' }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Appearance & Motivation Card toggles */}
      <section
        className="rounded-[24px] p-5 border space-y-4"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
          Görünüm
        </h2>

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {isDarkTheme ? (
              <Moon className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
            ) : (
              <Sun className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
            )}
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
                Karanlık Mod
              </div>
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Akşam saatlerinde göz konforu için koyu arayüz kullan
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isDarkTheme}
            onClick={toggleDarkMode}
            className="w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
            style={{
              backgroundColor: isDarkTheme ? 'var(--sp-primary)' : 'var(--sp-surface-variant)',
              justifyContent: isDarkTheme ? 'flex-end' : 'flex-start',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
          </button>
        </div>

        <div className="h-px" style={{ backgroundColor: 'var(--sp-outline)', opacity: 0.45 }} />

        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Quote className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
                Ana Sayfada İlham Kartı
              </div>
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Son ölçümüne eşlik eden motivasyon sözünü göster
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showMotivationCard}
            onClick={() => setShowMotivationCard(!showMotivationCard)}
            className="w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
            style={{
              backgroundColor: showMotivationCard ? 'var(--sp-primary)' : 'var(--sp-surface-variant)',
              justifyContent: showMotivationCard ? 'flex-end' : 'flex-start',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
          </button>
        </div>
      </section>

      {/* Screen time calibration */}
      <section
        className="rounded-[24px] p-5 border space-y-4"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 shrink-0" style={{ color: SCREEN_TIME_COLOR }} />
            <div>
              <div className="text-sm font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
                Günlük Ekran Süresi Kalibrasyonu
              </div>
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Tarayıcılar sistem ekran kullanımını okuyamadığı için varsayılan günlük ortalamanı buradan ayarlayabilirsin
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hasScreenTrackingEnabled}
            onClick={() =>
              setTrackedScreenHours(trackedScreenHours ?? 3.5, !hasScreenTrackingEnabled)
            }
            className="w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
            style={{
              backgroundColor: hasScreenTrackingEnabled
                ? 'var(--sp-primary)'
                : 'var(--sp-surface-variant)',
              justifyContent: hasScreenTrackingEnabled ? 'flex-end' : 'flex-start',
            }}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
          </button>
        </div>

        {hasScreenTrackingEnabled && (
          <div className="pt-1 space-y-2">
            <div className="flex justify-between text-xs font-semibold tabular-nums">
              <span style={{ color: 'var(--sp-on-surface-variant)' }}>Varsayılan Ortalama</span>
              <span style={{ color: SCREEN_TIME_COLOR }}>
                {(trackedScreenHours ?? 3.5).toFixed(1)} sa / gün
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={16}
              step={0.5}
              value={trackedScreenHours ?? 3.5}
              onChange={(e) => setTrackedScreenHours(parseFloat(e.target.value), true)}
              className="w-full accent-[var(--sp-primary)] cursor-pointer"
            />
          </div>
        )}
      </section>

      {/* Navigation cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={onOpenHistory}
          className="rounded-[20px] p-4 border flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="flex items-center gap-3">
            <History className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
            <div>
              <div className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                Ölçüm Geçmişi
              </div>
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Geçmiş değerlendirmelerini incele
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--sp-on-surface-variant)' }} />
        </button>

        <button
          type="button"
          onClick={onOpenDigitalBalance}
          className="rounded-[20px] p-4 border flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 shrink-0" style={{ color: SCREEN_TIME_COLOR }} />
            <div>
              <div className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                Ekran Süresi & Denge
              </div>
              <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Korelasyon ve kullanım ipuçları
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 shrink-0" style={{ color: 'var(--sp-on-surface-variant)' }} />
        </button>
      </div>

      {/* Privacy & Data reset */}
      <section
        className="rounded-[24px] p-5 border space-y-3"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
          <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            {accountUser ? 'Hesap Gizliliği & Veri Yönetimi' : 'Cihaz İçi Gizlilik'}
          </h2>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
          {accountUser
            ? 'Tüm ölçüm skorların, haftalık planların ve notların yalnızca kendi hesabına özel olarak güvenle saklanır. Başka bir kullanıcı verilerine erişemez.'
            : 'Misafir modunda ölçüm skorların, haftalık planların ve notların yalnızca bu tarayıcıda yerel olarak saklanır. Başka cihazlardan erişmek için yukarıdan hesap oluşturabilirsin.'}
        </p>
        <button
          type="button"
          onClick={() => setShowResetModal(true)}
          className="min-h-[44px] px-4 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          style={{
            borderColor: 'var(--sp-error)',
            color: 'var(--sp-error)',
          }}
        >
          <Trash2 className="w-4 h-4" />
          <span>Tüm Kayıtları Sıfırla</span>
        </button>
      </section>

      {showResetModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setShowResetModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl p-6 border shadow-2xl space-y-4"
            style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
              Tüm Kayıtlar Silinsin mi?
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Tüm geçmiş ölçümlerin, haftalık planların ve görev notların kalıcı olarak silinecek.
              Bu işlem geri alınamaz.
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="flex-1 min-h-[44px] px-4 rounded-xl border text-xs font-semibold cursor-pointer"
                style={{ borderColor: 'var(--sp-outline)', color: 'var(--sp-on-surface)' }}
              >
                Vazgeç
              </button>
              <button
                type="button"
                onClick={() => {
                  clearAllUserData();
                  setShowResetModal(false);
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--sp-error)' }}
              >
                Evet, Sıfırla
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
