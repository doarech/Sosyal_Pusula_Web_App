import React, { useState } from 'react';
import { Heart, Headphones, Info, Phone, X } from 'lucide-react';
import { SCORE_HIGH, SCORE_SEVERE } from '../theme/brandTones';

interface ProfessionalSupportCardProps {
  score: number;
}

export const ProfessionalSupportCard: React.FC<ProfessionalSupportCardProps> = ({ score }) => {
  const [showGuide, setShowGuide] = useState(false);

  if (score < 51) return null;

  const isSevere = score >= 76;
  const accentColor = isSevere ? SCORE_SEVERE : SCORE_HIGH;

  return (
    <>
      <section
        className="rounded-[22px] p-5 border transition-colors"
        style={{
          backgroundColor: `${accentColor}14`,
          borderColor: `${accentColor}48`,
        }}
      >
        <div className="flex items-start gap-3.5">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${accentColor}24` }}
          >
            <Heart className="w-5 h-5" style={{ color: accentColor }} />
          </div>
          <div className="flex-1 min-w-0">
            <h3
              className="text-sm font-bold leading-snug"
              style={{ color: 'var(--sp-on-surface)' }}
            >
              {isSevere
                ? 'Yalnız Değilsin — Profesyonel Destek Al'
                : 'Bir Uzmanla Görüşmek İyi Gelebilir'}
            </h3>
            <p
              className="text-xs leading-relaxed mt-1"
              style={{ color: 'var(--sp-on-surface-variant)' }}
            >
              {isSevere
                ? 'Skorun şu an desteğe ihtiyaç duyabileceğini gösteriyor. Bir psikolog veya psikolojik danışmandan profesyonel yardım almanı içtenlikle öneririz.'
                : 'Yalnızlık hissin son dönemde yükselmiş görünüyor. Bir ruh sağlığı uzmanıyla konuşmak bu süreci daha sağlıklı aşmana yardımcı olabilir.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 mt-4">
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-[14px] border text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap transition-opacity hover:opacity-85 cursor-pointer"
            style={{
              borderColor: `${accentColor}73`,
              color: accentColor,
              backgroundColor: 'transparent',
            }}
          >
            <Info className="w-4 h-4 shrink-0" />
            <span>Nasıl Destek Alırım?</span>
          </button>

          <a
            href="tel:183"
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-[14px] text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: accentColor }}
          >
            <Headphones className="w-4 h-4 shrink-0" />
            <span>ALO 183 Destek</span>
          </a>
        </div>

        {isSevere && (
          <a
            href="tel:112"
            className="mt-2.5 w-full min-h-[44px] px-4 py-2.5 rounded-[14px] border text-xs font-bold flex items-center justify-center gap-2 whitespace-nowrap transition-opacity hover:opacity-85"
            style={{
              borderColor: `${accentColor}8C`,
              color: accentColor,
            }}
          >
            <Phone className="w-4 h-4 shrink-0" />
            <span>Acil Durumda 112&apos;yi Ara</span>
          </a>
        )}
      </section>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl p-6 border shadow-xl"
            style={{
              backgroundColor: 'var(--sp-surface)',
              borderColor: 'var(--sp-outline)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-3">
              <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                Profesyonel Destek Rehberi
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center cursor-pointer hover:opacity-75"
                style={{ color: 'var(--sp-on-surface-variant)' }}
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs leading-relaxed">
              <p style={{ color: 'var(--sp-on-surface-variant)' }}>
                Sosyal Pusula bir farkındalık aracıdır ve tıbbi tanı koymaz. Zorlandığın dönemlerde
                bir uzmanla görüşmek güçlü ve sağlıklı bir adımdır.
              </p>
              <ul className="space-y-2 list-disc pl-4" style={{ color: 'var(--sp-on-surface)' }}>
                <li>
                  Devlet hastanelerinin psikiyatri veya psikoloji polikliniklerinden (MHRS) ya da
                  aile sağlığı merkezlerinden randevu alabilirsin.
                </li>
                <li>
                  Üniversite öğrencisiysen kampüs psikolojik danışmanlık birimlerine ücretsiz
                  başvurabilirsin.
                </li>
                <li>
                  Belediyelerin psikolojik destek merkezleri ve ALO 183 Sosyal Destek Hattı (7/24)
                  ücretsiz rehberlik sunar.
                </li>
              </ul>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--sp-primary)',
                  color: 'var(--sp-on-primary)',
                }}
              >
                Anladım
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
