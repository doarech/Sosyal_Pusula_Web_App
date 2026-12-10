import React from 'react';
import { Compass } from 'lucide-react';
import type { AiLearnedProfile } from '../types/models';
import type { BehavioralUserModel } from '../utils/userLearningProfile';

interface PersonalLearningCardProps {
  model: BehavioralUserModel;
  aiLearnedProfile: AiLearnedProfile | null;
}

const MATURITY_LABELS: Record<BehavioralUserModel['learningMaturity'], string> = {
  new: 'Başlangıç aşaması',
  emerging: 'Erken öğrenme',
  established: 'Gelişen profil',
  deep: 'Derin kişisel model',
};

export const PersonalLearningCard: React.FC<PersonalLearningCardProps> = ({
  model,
  aiLearnedProfile,
}) => {
  const {
    dataPointsUsed,
    learningMaturity,
    adaptiveCalibration,
    strongestCategories,
    frictionCategories,
    temporalRhythm,
    screenSensitivity,
    topChallengeReasons,
    recentReflections,
  } = model;

  return (
    <section
      aria-label="Kişiselleştirilmiş öğrenme özeti"
      className="rounded-[22px] p-5 sm:p-6 border space-y-5"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--sp-primary-container)' }}
          >
            <Compass className="w-5 h-5" style={{ color: 'var(--sp-primary)' }} />
          </div>
          <div>
            <h3 className="text-base font-bold font-display" style={{ color: 'var(--sp-on-surface)' }}>
              Sana Özel Öğrenen Pusula
            </h3>
            <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--sp-on-surface-variant)' }}>
              <span>{MATURITY_LABELS[learningMaturity]}</span>
              <span aria-hidden="true"> · </span>
              <span>{dataPointsUsed} veri noktası analiz edildi</span>
              <span aria-hidden="true"> · </span>
              <span>{recentReflections.length} kişisel not</span>
            </p>
          </div>
        </div>

        <div className="text-xs font-semibold sm:text-right tabular-nums" style={{ color: 'var(--sp-primary)' }}>
          {adaptiveCalibration.label} · maks. {adaptiveCalibration.recommendedMaxMinutes} dk
        </div>
      </div>

      {/* Evolving AI synthesis narrative */}
      {aiLearnedProfile ? (
        <div
          className="pt-4 border-t space-y-3"
          style={{ borderColor: 'color-mix(in srgb, var(--sp-outline) 55%, transparent)' }}
        >
          <p className="text-sm leading-relaxed" style={{ color: 'var(--sp-on-surface)' }}>
            {aiLearnedProfile.personaSummary}
          </p>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
            <span className="font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
              Uygulanan Uyarlama:{' '}
            </span>
            {aiLearnedProfile.adaptationRule}
          </p>

          {(aiLearnedProfile.effectiveStrategies.length > 0 || aiLearnedProfile.watchouts.length > 0) && (
            <div
              className="pt-3 border-t grid grid-cols-1 md:grid-cols-2 gap-4"
              style={{ borderColor: 'color-mix(in srgb, var(--sp-outline) 45%, transparent)' }}
            >
              {aiLearnedProfile.effectiveStrategies.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold" style={{ color: 'var(--sp-primary)' }}>
                    Sende İyi Çalışanlar
                  </div>
                  <ul className="space-y-1 text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    {aiLearnedProfile.effectiveStrategies.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {aiLearnedProfile.watchouts.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
                    Nazikçe Esnetilen Noktalar
                  </div>
                  <ul className="space-y-1 text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
                    {aiLearnedProfile.watchouts.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <p
          className="pt-4 border-t text-xs leading-relaxed"
          style={{
            borderColor: 'color-mix(in srgb, var(--sp-outline) 55%, transparent)',
            color: 'var(--sp-on-surface-variant)',
          }}
        >
          {adaptiveCalibration.rationale} Yeni değerlendirmeler, görev notları ve anket yanıtları eklendikçe
          yapay zeka sana özel kalıcı bir öğrenme özeti oluşturur.
        </p>
      )}

      {/* Behavioral signals strip with clean hairline dividers (no nested cards/pills) */}
      <div
        className="pt-4 border-t grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums"
        style={{ borderColor: 'color-mix(in srgb, var(--sp-outline) 55%, transparent)' }}
      >
        <div className="space-y-1">
          <div className="text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Tercih & Ritim
          </div>
          <div className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--sp-on-surface)' }}>
            {aiLearnedProfile?.preferredRhythm || temporalRhythm.preferredTimingLabel}
          </div>
          {temporalRhythm.bestWeekdays.length > 0 && (
            <div className="text-[11px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
              En verimli günler: {temporalRhythm.bestWeekdays.join(', ')}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Adım Yakınlığı
          </div>
          <div className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--sp-on-surface)' }}>
            {strongestCategories.length > 0
              ? `En rahat: ${strongestCategories.join(', ')}`
              : 'Kategori örüntüsü toplanıyor'}
          </div>
          {frictionCategories.length > 0 && (
            <div className="text-[11px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Hafifletilen: {frictionCategories.join(', ')}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="text-xs font-medium" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Ekran & Engel Analizi
          </div>
          <div className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--sp-on-surface)' }}>
            {screenSensitivity.insightText}
          </div>
          {topChallengeReasons.length > 0 && (
            <div className="text-[11px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Önceki engel: {topChallengeReasons[0].reason} ({topChallengeReasons[0].count}x)
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
