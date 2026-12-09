import React from 'react';
import { getScoreColor, SCORE_HIGH, SCORE_LOW, SCORE_MEDIUM, SCORE_SEVERE } from '../theme/brandTones';

interface LonelinessScaleBarProps {
  score: number;
  compact?: boolean;
}

export const LonelinessScaleBar: React.FC<LonelinessScaleBarProps> = ({ score, compact = true }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const scoreColor = getScoreColor(clamped);

  return (
    <div className="w-full">
      <div className="relative py-1.5">
        <div className="flex w-full h-2 rounded-full overflow-hidden">
          <div className="flex-1 h-full" style={{ backgroundColor: SCORE_LOW }} />
          <div className="flex-1 h-full" style={{ backgroundColor: SCORE_MEDIUM }} />
          <div className="flex-1 h-full" style={{ backgroundColor: SCORE_HIGH }} />
          <div className="flex-1 h-full" style={{ backgroundColor: SCORE_SEVERE }} />
        </div>
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full transition-all duration-500"
          style={{
            left: `${clamped}%`,
            backgroundColor: 'var(--sp-surface)',
            border: `2.5px solid ${scoreColor}`,
          }}
        />
      </div>
      <div
        className="flex justify-between text-[11px] tabular-nums mt-1"
        style={{ color: 'var(--sp-on-surface-variant)' }}
      >
        <span>{compact ? '0 İyi Denge' : '0 Düşük'}</span>
        {!compact && <span>25</span>}
        <span>50</span>
        {!compact && <span>75</span>}
        <span>{compact ? '100 Yüksek' : '100 Şiddetli'}</span>
      </div>
    </div>
  );
};
