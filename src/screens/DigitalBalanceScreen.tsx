import React from 'react';
import { ArrowLeft, BarChart3, Clock, Shield, Smartphone, Sparkles } from 'lucide-react';
import { DualChart } from '../components/Charts';
import { useCompass } from '../data/compassStore';
import { SCREEN_TIME_COLOR } from '../theme/brandTones';
import { calculateCorrelation } from '../utils/statsAnalytics';

interface DigitalBalanceScreenProps {
  onBack: () => void;
}

export const DigitalBalanceScreen: React.FC<DigitalBalanceScreenProps> = ({ onBack }) => {
  const {
    allCheckIns,
    formatWeekLabel,
    trackedScreenHours,
    hasScreenTrackingEnabled,
    setTrackedScreenHours,
  } = useCompass();

  const avgScreen =
    allCheckIns.length > 0
      ? allCheckIns.reduce((acc, c) => acc + c.screenHours, 0) / allCheckIns.length
      : null;
  const maxScreen =
    allCheckIns.length > 0 ? Math.max(...allCheckIns.map((c) => c.screenHours)) : null;
  const correlation = calculateCorrelation(allCheckIns);

  const correlationCopy =
    correlation === null
      ? `Güvenilir bir korelasyon analizi için en az 5 ölçüm gerekiyor (${allCheckIns.length} / 5 tamamlandı).`
      : correlation >= 0.45
      ? `Ölçümlerinde ekran süresi arttıkça yalnızlık skorunun da yükseldiği görülüyor (r = +${correlation.toFixed(
          2
        )}). Pasif ekran süresi yerine kısa yüz yüze veya sesli temaslar denemek dengeyi güçlendirebilir.`
      : correlation <= -0.45
      ? `Ölçümlerinde ekran süresiyle yalnızlık skoru ters yönlü ilerliyor (r = ${correlation.toFixed(
          2
        )}). Dijital bağlantıları aktif iletişim için kullanıyor olabilirsin.`
      : `Mevcut verilerinde ekran süresi ile yalnızlık skoru arasında güçlü bir doğrusal ilişki saptanmadı (r = ${correlation.toFixed(
          2
        )}).`;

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
          Ekran Süresi & Dijital Denge
        </h1>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3.5 tabular-nums">
        <div
          className="rounded-[22px] p-5 border"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
            <Smartphone className="w-4 h-4" style={{ color: SCREEN_TIME_COLOR }} />
            <span>Ort. Günlük Ekran</span>
          </div>
          <div className="text-2xl font-bold font-display mt-1.5" style={{ color: SCREEN_TIME_COLOR }}>
            {avgScreen !== null ? `${avgScreen.toFixed(1)} sa` : '—'}
          </div>
        </div>

        <div
          className="rounded-[22px] p-5 border"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
            <Clock className="w-4 h-4" style={{ color: 'var(--sp-primary)' }} />
            <span>En Yüksek Hafta</span>
          </div>
          <div className="text-2xl font-bold font-display mt-1.5" style={{ color: 'var(--sp-on-surface)' }}>
            {maxScreen !== null ? `${maxScreen.toFixed(1)} sa` : '—'}
          </div>
        </div>
      </div>

      {/* Calibration card */}
      <section
        className="rounded-[22px] p-5 border space-y-3"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
              Günlük Ekran Ortalamanı Kalibre Et
            </h2>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Sonraki ölçümlerde varsayılan olarak kullanılacak günlük ekran saati
            </p>
          </div>
          <span className="text-base font-bold font-display tabular-nums" style={{ color: SCREEN_TIME_COLOR }}>
            {(trackedScreenHours ?? 4.0).toFixed(1)} sa
          </span>
        </div>
        <input
          type="range"
          min={0.5}
          max={16}
          step={0.5}
          value={trackedScreenHours ?? (hasScreenTrackingEnabled ? 3.5 : 4.0)}
          onChange={(e) => setTrackedScreenHours(parseFloat(e.target.value), true)}
          className="w-full accent-[var(--sp-primary)] cursor-pointer"
        />
      </section>

      {/* Correlation Insight */}
      <section
        className="rounded-[22px] p-5 border space-y-3"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--sp-primary-container) 42%, var(--sp-surface))',
          borderColor: 'var(--sp-outline)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--sp-primary)' }} />
            <span>Ekran & Yalnızlık İlişkisi</span>
          </div>
          <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--sp-primary)' }}>
            {correlation !== null
              ? `r = ${correlation >= 0 ? '+' : ''}${correlation.toFixed(2)}`
              : `${allCheckIns.length} / 5 ölçüm`}
          </span>
        </div>

        {correlation === null && (
          <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--sp-surface)' }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, (allCheckIns.length / 5) * 100)}%`,
                backgroundColor: 'var(--sp-primary)',
              }}
            />
          </div>
        )}

        <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
          {correlationCopy}
        </p>
      </section>

      {allCheckIns.length > 0 && (
        <section
          className="rounded-[22px] p-5 border space-y-3"
          style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
        >
          <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            Haftalık Karşılaştırma
          </h2>
          <DualChart checkIns={allCheckIns} formatWeek={formatWeekLabel} />
        </section>
      )}

      {/* Mindful usage tips */}
      <section
        className="rounded-[22px] p-5 border space-y-3"
        style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--sp-primary)' }} />
          <h2 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
            Bilinçli Kullanım İpuçları
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            {
              title: 'Pasif Gezinmeden Aktif Temasa',
              desc: 'Akışta gezinmek yerine sevdiğin birine kısa bir sesli mesaj bırakmak yalnızlık hissini hızla azaltır.',
            },
            {
              title: 'Uyku Öncesi 30 Dakika',
              desc: 'Yatmadan yarım saat önce ekranı kenara bırakmak ertesi günkü sosyal enerjini korur.',
            },
            {
              title: 'Bildirim Molaları',
              desc: 'Sosyal bir buluşma veya yürüyüş sırasında telefonu sessize almak anın içinde kalmanı kolaylaştırır.',
            },
            {
              title: 'Niyetli Açılış',
              desc: 'Telefonu her eline aldığında “Şu an neye ihtiyacım var?” diye sormak otomatik döngüleri kırar.',
            },
          ].map((tip) => (
            <div
              key={tip.title}
              className="p-3.5 rounded-2xl border space-y-1"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 35%, var(--sp-surface))',
                borderColor: 'var(--sp-outline)',
              }}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                <Shield className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
                <span>{tip.title}</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
                {tip.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
