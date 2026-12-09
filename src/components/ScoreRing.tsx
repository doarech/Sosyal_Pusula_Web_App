import React, { useEffect, useState } from 'react';
import { getScoreColor } from '../theme/brandTones';

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
}

export const ScoreRing: React.FC<ScoreRingProps> = ({
  score,
  size = 138,
  strokeWidth = 10,
}) => {
  const clamped = Math.max(0, Math.min(100, score));
  const [animatedPct, setAnimatedPct] = useState(0);

  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimatedPct(clamped / 100));
    return () => cancelAnimationFrame(id);
  }, [clamped]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - animatedPct);
  const scoreColor = getScoreColor(clamped);
  const isCompact = size < 100;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--sp-surface-variant)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={scoreColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className="font-display font-bold tabular-nums leading-none"
          style={{
            fontSize: isCompact ? 21 : 34,
            color: scoreColor,
          }}
        >
          {clamped}
        </span>
        <span
          className="font-semibold tabular-nums mt-1"
          style={{
            fontSize: isCompact ? 10 : 11,
            color: 'var(--sp-on-surface-variant)',
          }}
        >
          {isCompact ? '/ 100' : '/ 100 Skor'}
        </span>
      </div>
    </div>
  );
};
