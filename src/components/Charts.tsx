import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Repeat,
  Smartphone,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { CheckInEntity, WeeklyReviewEntity } from '../types/models';
import {
  getScoreColor,
  SCORE_HIGH,
  SCORE_LOW,
  SCORE_MEDIUM,
  SCORE_SEVERE,
  SCREEN_TIME_COLOR,
} from '../theme/brandTones';
import {
  type CategoryStat,
  type DayConsistencyPoint,
  type LevelBucket,
  type NamedCount,
  type PlanCompletionPoint,
  formatFullDate,
  formatShortDate,
} from '../utils/statsAnalytics';

export const DualChart: React.FC<{
  checkIns: CheckInEntity[];
  formatWeek: (week: string) => string;
}> = ({ checkIns, formatWeek }) => {
  const items = checkIns.slice(0, 7).reverse();

  if (items.length === 0) return null;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-4 mb-3 text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: '#F97316' }} />
          <span>Yalnızlık Skoru</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs inline-block" style={{ backgroundColor: SCREEN_TIME_COLOR }} />
          <span>Ekran Süresi (sa)</span>
        </div>
      </div>

      <div className="w-full h-36 flex items-end justify-between gap-2 pt-3 border-b" style={{ borderColor: 'var(--sp-outline)' }}>
        {items.map((entry) => {
          const scoreH = Math.max(8, (Math.max(1, Math.min(100, entry.score)) / 100) * 100);
          const screenH = Math.max(8, Math.min(100, (entry.screenHours / 10) * 100));
          const scoreColor = getScoreColor(entry.score);
          return (
            <div key={entry.id} className="flex-1 flex flex-col items-center h-full justify-end group">
              <div className="flex items-end justify-center gap-1 w-full h-full pb-1">
                <div
                  title={`Skor: ${entry.score}`}
                  className="w-2.5 sm:w-3.5 rounded-t-sm transition-all duration-300"
                  style={{ height: `${scoreH}%`, backgroundColor: scoreColor }}
                />
                <div
                  title={`Ekran: ${entry.screenHours.toFixed(1)} sa`}
                  className="w-2.5 sm:w-3.5 rounded-t-sm transition-all duration-300 opacity-85"
                  style={{ height: `${screenH}%`, backgroundColor: SCREEN_TIME_COLOR }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between gap-2 mt-1.5">
        {items.map((entry) => (
          <div
            key={entry.id}
            className="flex-1 text-center text-[10px] truncate tabular-nums"
            style={{ color: 'var(--sp-on-surface-variant)' }}
          >
            {formatWeek(entry.weekString)}
          </div>
        ))}
      </div>
    </div>
  );
};

export const LonelinessTrendChartCard: React.FC<{
  checkInsChrono: CheckInEntity[];
  scoreDelta: number | null;
}> = ({ checkInsChrono, scoreDelta }) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(Math.max(0, checkInsChrono.length - 1));
  const safeIndex = Math.max(0, Math.min(selectedIndex, Math.max(0, checkInsChrono.length - 1)));
  const selectedEntry = checkInsChrono[safeIndex] ?? null;

  const width = 520;
  const height = 180;
  const leftPad = 32;
  const rightPad = 14;
  const topPad = 14;
  const bottomPad = 24;
  const chartW = width - leftPad - rightPad;
  const chartH = height - topPad - bottomPad;

  const points = checkInsChrono.map((item, idx) => {
    const x =
      checkInsChrono.length === 1
        ? leftPad + chartW / 2
        : leftPad + (idx / (checkInsChrono.length - 1)) * chartW;
    const y = topPad + chartH * (1 - Math.max(0, Math.min(100, item.score)) / 100);
    return { x, y, item };
  });

  let linePath = '';
  if (points.length >= 2) {
    linePath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      linePath += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
  }

  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${topPad + chartH} L ${points[0].x} ${
          topPad + chartH
        } Z`
      : '';

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3.5"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {(scoreDelta ?? 0) <= 0 ? (
            <TrendingDown className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
          ) : (
            <TrendingUp className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
          )}
          <div>
            <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
              Yalnızlık Skoru Eğilimi
            </h3>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Detay görmek için grafik noktasına dokun
            </p>
          </div>
        </div>
        {scoreDelta !== null && (
          <span
            className="text-xs font-bold tabular-nums whitespace-nowrap"
            style={{ color: scoreDelta <= 0 ? SCORE_LOW : SCORE_HIGH }}
          >
            {scoreDelta === 0 ? 'Sabit' : scoreDelta < 0 ? `${scoreDelta} puan` : `+${scoreDelta} puan`}
          </span>
        )}
      </div>

      {selectedEntry && (
        <div
          className="rounded-[14px] px-3.5 py-2.5 border flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 55%, var(--sp-surface))',
            borderColor: `${getScoreColor(selectedEntry.score)}55`,
          }}
        >
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
              {formatFullDate(selectedEntry.timestamp)}
            </div>
            <div className="text-xs font-semibold" style={{ color: getScoreColor(selectedEntry.score) }}>
              {selectedEntry.levelLabel}
            </div>
          </div>
          <div className="flex items-baseline gap-1 tabular-nums">
            <span
              className="text-xl font-bold font-display"
              style={{ color: getScoreColor(selectedEntry.score) }}
            >
              {selectedEntry.score}
            </span>
            <span className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              / 100
            </span>
          </div>
        </div>
      )}

      <div className="w-full">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 overflow-visible">
          <defs>
            <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--sp-primary)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--sp-primary)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[25, 50, 75].map((t) => {
            const y = topPad + chartH * (1 - t / 100);
            return (
              <g key={t}>
                <line
                  x1={leftPad}
                  y1={y}
                  x2={leftPad + chartW}
                  y2={y}
                  stroke="var(--sp-outline)"
                  strokeDasharray="4 4"
                  strokeOpacity="0.6"
                />
                <text
                  x={leftPad - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--sp-on-surface-variant)"
                >
                  {t}
                </text>
              </g>
            );
          })}

          <line
            x1={leftPad}
            y1={topPad + chartH}
            x2={leftPad + chartW}
            y2={topPad + chartH}
            stroke="var(--sp-outline)"
          />

          {areaPath && <path d={areaPath} fill="url(#trendGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="var(--sp-primary)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          )}

          {points[safeIndex] && (
            <line
              x1={points[safeIndex].x}
              y1={topPad}
              x2={points[safeIndex].x}
              y2={topPad + chartH}
              stroke="var(--sp-primary)"
              strokeOpacity="0.35"
              strokeDasharray="4 4"
            />
          )}

          {points.map((pt, idx) => {
            const isSel = idx === safeIndex;
            const dotColor = getScoreColor(pt.item.score);
            const step = points.length <= 5 ? 1 : points.length <= 8 ? 2 : 3;
            const showLabel = idx === 0 || idx === points.length - 1 || idx % step === 0 || isSel;
            return (
              <g
                key={pt.item.id}
                className="cursor-pointer"
                onClick={() => setSelectedIndex(idx)}
              >
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                {isSel && <circle cx={pt.x} cy={pt.y} r="10" fill={dotColor} fillOpacity="0.22" />}
                <circle cx={pt.x} cy={pt.y} r={isSel ? 6 : 4.5} fill="var(--sp-surface)" />
                <circle cx={pt.x} cy={pt.y} r={isSel ? 4.5 : 3.2} fill={dotColor} />
                {showLabel && (
                  <text
                    x={pt.x}
                    y={height - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--sp-on-surface-variant)"
                  >
                    {formatShortDate(pt.item.timestamp)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

export const LevelDistributionCard: React.FC<{ buckets: LevelBucket[] }> = ({ buckets }) => {
  const colorFor = (key: LevelBucket['key']) =>
    key === 'low' ? SCORE_LOW : key === 'medium' ? SCORE_MEDIUM : key === 'high' ? SCORE_HIGH : SCORE_SEVERE;

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3.5"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
        Yalnızlık Seviye Dağılımı
      </h3>
      <div
        className="w-full h-3.5 rounded-full overflow-hidden flex gap-0.5"
        style={{ backgroundColor: 'var(--sp-surface-variant)' }}
      >
        {buckets
          .filter((b) => b.count > 0)
          .map((b) => (
            <div
              key={b.key}
              style={{ width: `${b.fraction * 100}%`, backgroundColor: colorFor(b.key) }}
            />
          ))}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs tabular-nums">
        {buckets.map((b) => (
          <div key={b.key} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ backgroundColor: colorFor(b.key) }}
            />
            <span
              style={{
                color: b.count > 0 ? 'var(--sp-on-surface)' : 'var(--sp-on-surface-variant)',
              }}
            >
              {b.label}: {b.count} (%{Math.round(b.fraction * 100)})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ScreenTimeTrendChartCard: React.FC<{
  checkInsChrono: CheckInEntity[];
  avgScreenHours: number;
}> = ({ checkInsChrono, avgScreenHours }) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(Math.max(0, checkInsChrono.length - 1));
  const safeIndex = Math.max(0, Math.min(selectedIndex, Math.max(0, checkInsChrono.length - 1)));
  const selectedEntry = checkInsChrono[safeIndex] ?? null;

  const peak = Math.max(...checkInsChrono.map((c) => c.screenHours), 6);
  const maxScaleHours = Math.max(8, Math.ceil(peak + 1));

  const diffFromAvg = selectedEntry ? selectedEntry.screenHours - avgScreenHours : 0;
  const diffText =
    Math.abs(diffFromAvg) < 0.1
      ? 'Ortalamayla aynı'
      : diffFromAvg > 0
      ? `+${diffFromAvg.toFixed(1)} sa ort. üstü`
      : `${diffFromAvg.toFixed(1)} sa ort. altı`;

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3.5"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div className="flex items-center gap-2.5">
        <Smartphone className="w-5 h-5 shrink-0" style={{ color: SCREEN_TIME_COLOR }} />
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            Günlük Ortalama Ekran Süresi
          </h3>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Çubuğa dokunarak haftalık detayı incele
          </p>
        </div>
      </div>

      {selectedEntry && (
        <div
          className="rounded-[14px] px-3.5 py-2.5 border flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 55%, var(--sp-surface))',
            borderColor: `${SCREEN_TIME_COLOR}55`,
          }}
        >
          <div>
            <div className="text-xs font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
              {formatFullDate(selectedEntry.timestamp)}
            </div>
            <div className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              {diffText}
            </div>
          </div>
          <div className="text-base font-bold tabular-nums" style={{ color: SCREEN_TIME_COLOR }}>
            {selectedEntry.screenHours.toFixed(1)} sa / gün
          </div>
        </div>
      )}

      <div className="relative h-44 pt-2 flex flex-col">
        <div className="relative flex-1 flex items-end gap-2 border-b pb-1" style={{ borderColor: 'var(--sp-outline)' }}>
          <div
            className="absolute left-0 right-0 border-t border-dashed pointer-events-none flex justify-end"
            style={{
              bottom: `${Math.min(100, (avgScreenHours / maxScaleHours) * 100)}%`,
              borderColor: 'var(--sp-primary)',
              opacity: 0.6,
            }}
          >
            <span className="text-[10px] -mt-4 px-1 tabular-nums" style={{ color: 'var(--sp-primary)' }}>
              ort {avgScreenHours.toFixed(1)}s
            </span>
          </div>

          {checkInsChrono.map((item, idx) => {
            const pct = Math.max(6, Math.min(100, (item.screenHours / maxScaleHours) * 100));
            const isSel = idx === safeIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className="flex-1 h-full flex items-end justify-center cursor-pointer group"
              >
                <div
                  className="w-full max-w-[30px] rounded-t-md transition-all"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: isSel ? 'var(--sp-primary)' : SCREEN_TIME_COLOR,
                    opacity: isSel ? 1 : 0.72,
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="flex gap-2 mt-1.5">
          {checkInsChrono.map((item, idx) => {
            const isSel = idx === safeIndex;
            const show = checkInsChrono.length <= 7 || idx % 2 === 0 || isSel;
            return (
              <div
                key={item.id}
                className="flex-1 text-center text-[10px] truncate tabular-nums"
                style={{ color: 'var(--sp-on-surface-variant)' }}
              >
                {show ? formatShortDate(item.timestamp) : ''}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const ScreenVsScoreScatterCard: React.FC<{
  checkInsChrono: CheckInEntity[];
  correlation: number | null;
}> = ({ checkInsChrono, correlation }) => {
  const [selectedIndex, setSelectedIndex] = useState<number>(Math.max(0, checkInsChrono.length - 1));
  const safeIndex = Math.max(0, Math.min(selectedIndex, Math.max(0, checkInsChrono.length - 1)));
  const selectedEntry = checkInsChrono[safeIndex] ?? null;

  const maxXHours = Math.max(8, Math.ceil(Math.max(...checkInsChrono.map((c) => c.screenHours), 6) + 1));

  const width = 520;
  const height = 180;
  const leftPad = 32;
  const rightPad = 14;
  const topPad = 12;
  const bottomPad = 24;
  const chartW = width - leftPad - rightPad;
  const chartH = height - topPad - bottomPad;
  const midX = leftPad + chartW * 0.5;
  const midY = topPad + chartH * 0.5;

  const explanation =
    correlation === null
      ? null
      : correlation >= 0.45
      ? 'Ekran süresi arttıkça yalnızlık skorunun da yükselme eğilimi gösterdiği görülüyor.'
      : correlation <= -0.45
      ? 'Ekran süresi ve yalnızlık skoru arasında ters yönlü bir örüntü var.'
      : 'Seçilen dönemde ekran süresi ile yalnızlık skoru arasında belirgin doğrusal bir bağ saptanmadı.';

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3.5"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div className="flex items-center gap-2.5">
        <Activity className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            Ekran Süresi ↔ Yalnızlık Dağılımı
          </h3>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Yatay eksen ekran saati, dikey eksen yalnızlık skoru
          </p>
        </div>
      </div>

      {selectedEntry && (
        <div
          className="rounded-[14px] px-3.5 py-2 flex items-center justify-between gap-2 text-xs tabular-nums"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 55%, var(--sp-surface))',
          }}
        >
          <span className="font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
            {formatShortDate(selectedEntry.timestamp)}
          </span>
          <span className="font-bold" style={{ color: getScoreColor(selectedEntry.score) }}>
            {selectedEntry.screenHours.toFixed(1)} sa ekran · {selectedEntry.score} puan
          </span>
        </div>
      )}

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
        <line x1={leftPad} y1={midY} x2={leftPad + chartW} y2={midY} stroke="var(--sp-outline)" strokeDasharray="4 4" />
        <line x1={midX} y1={topPad} x2={midX} y2={topPad + chartH} stroke="var(--sp-outline)" strokeDasharray="4 4" />
        <line x1={leftPad} y1={topPad + chartH} x2={leftPad + chartW} y2={topPad + chartH} stroke="var(--sp-outline)" />
        <line x1={leftPad} y1={topPad} x2={leftPad} y2={topPad + chartH} stroke="var(--sp-outline)" />

        {[
          { y: topPad + 6, text: '100' },
          { y: midY + 3, text: '50' },
          { y: topPad + chartH, text: '0' },
        ].map((lbl) => (
          <text key={lbl.text} x={leftPad - 6} y={lbl.y} textAnchor="end" fontSize="10" fill="var(--sp-on-surface-variant)">
            {lbl.text}
          </text>
        ))}

        <text x={leftPad + 8} y={height - 4} textAnchor="middle" fontSize="10" fill="var(--sp-on-surface-variant)">
          0 sa
        </text>
        <text x={midX} y={height - 4} textAnchor="middle" fontSize="10" fill="var(--sp-on-surface-variant)">
          {Math.round(maxXHours / 2)} sa
        </text>
        <text x={leftPad + chartW - 8} y={height - 4} textAnchor="middle" fontSize="10" fill="var(--sp-on-surface-variant)">
          {maxXHours} sa
        </text>

        {checkInsChrono.map((item, idx) => {
          const px = leftPad + Math.max(0, Math.min(1, item.screenHours / maxXHours)) * chartW;
          const py = topPad + chartH * (1 - Math.max(0, Math.min(100, item.score)) / 100);
          const ptColor = getScoreColor(item.score);
          const isSel = idx === safeIndex;
          return (
            <g key={item.id} className="cursor-pointer" onClick={() => setSelectedIndex(idx)}>
              <circle cx={px} cy={py} r="14" fill="transparent" />
              {isSel && <circle cx={px} cy={py} r="12" fill={ptColor} fillOpacity="0.25" />}
              <circle cx={px} cy={py} r={isSel ? 7 : 5.5} fill="var(--sp-surface)" />
              <circle cx={px} cy={py} r={isSel ? 5.5 : 4.2} fill={ptColor} />
            </g>
          );
        })}
      </svg>

      <div
        className="rounded-[14px] p-3.5 space-y-2"
        style={{ backgroundColor: 'color-mix(in srgb, var(--sp-primary-container) 45%, var(--sp-surface))' }}
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
            <BarChart3 className="w-4 h-4" style={{ color: 'var(--sp-primary)' }} />
            <span>İstatistiksel İlişki (Pearson r)</span>
          </div>
          <span className="font-bold tabular-nums" style={{ color: 'var(--sp-primary)' }}>
            {correlation !== null
              ? `r = ${correlation >= 0 ? '+' : ''}${correlation.toFixed(2)}`
              : `${checkInsChrono.length} / 5 ölçüm`}
          </span>
        </div>
        {correlation !== null ? (
          <p className="text-xs leading-relaxed" style={{ color: 'var(--sp-on-surface-variant)' }}>
            {explanation}
          </p>
        ) : (
          <>
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--sp-surface)' }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, (checkInsChrono.length / 5) * 100)}%`,
                  backgroundColor: 'var(--sp-primary)',
                }}
              />
            </div>
            <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
              Güvenilir korelasyon analizi için seçili dönemde en az 5 ölçüm gerekiyor.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

export const TaskCompletionOverviewCard: React.FC<{
  completedCount: number;
  totalCount: number;
  completionRate: number;
  reflectionCount: number;
  planCount: number;
}> = ({ completedCount, totalCount, completionRate, reflectionCount, planCount }) => {
  const size = 104;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(1, completionRate)));

  return (
    <div
      className="rounded-[22px] p-5 border flex items-center gap-5"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sp-surface-variant)" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--sp-primary)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 500ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-bold font-display tabular-nums" style={{ color: 'var(--sp-on-surface)' }}>
            %{Math.round(completionRate * 100)}
          </span>
          <span className="text-[10px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Tamamlandı
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-2">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" style={{ color: 'var(--sp-primary)' }} />
          <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            Adım Özeti
          </h3>
        </div>
        <div className="flex justify-between text-xs tabular-nums">
          <span style={{ color: 'var(--sp-on-surface-variant)' }}>Tamamlanan Adım</span>
          <span className="font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            {completedCount} / {totalCount}
          </span>
        </div>
        <div className="flex justify-between text-xs tabular-nums">
          <span style={{ color: 'var(--sp-on-surface-variant)' }}>Yazılan Not</span>
          <span className="font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            {reflectionCount} adım
          </span>
        </div>
        <div className="flex justify-between text-xs tabular-nums">
          <span style={{ color: 'var(--sp-on-surface-variant)' }}>Takip Edilen Plan</span>
          <span className="font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            {planCount} plan
          </span>
        </div>
      </div>
    </div>
  );
};

export const CategoryBreakdownCard: React.FC<{ categories: CategoryStat[] }> = ({ categories }) => {
  const [selected, setSelected] = useState<string | undefined>(
    categories.find((c) => c.total > 0)?.category ?? categories[0]?.category
  );

  const catColor = (category: string) => {
    if (category === 'Sosyal') return 'var(--sp-primary)';
    if (category === 'Aktivite') return SCORE_LOW;
    if (category === 'Dijital Detoks') return SCREEN_TIME_COLOR;
    if (category === 'İlk Adım') return SCORE_MEDIUM;
    return 'var(--sp-tertiary)';
  };

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div>
        <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
          Kategori Bazlı Tamamlama
        </h3>
        <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
          Detay için bir kategoriye dokun
        </p>
      </div>

      <div className="space-y-2">
        {categories.map((stat) => {
          const isSel = stat.category === selected;
          const color = catColor(stat.category);
          return (
            <button
              key={stat.category}
              type="button"
              onClick={() => setSelected(stat.category)}
              className="w-full text-left px-3 py-2.5 rounded-[14px] border transition-colors cursor-pointer space-y-1.5"
              style={{
                backgroundColor: isSel
                  ? 'color-mix(in srgb, var(--sp-surface-variant) 65%, var(--sp-surface))'
                  : 'transparent',
                borderColor: isSel ? color : 'transparent',
              }}
            >
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
                  {stat.category}
                </span>
                <span
                  className="font-bold"
                  style={{ color: stat.total === 0 ? 'var(--sp-on-surface-variant)' : color }}
                >
                  {stat.total === 0
                    ? 'Henüz yok'
                    : `${stat.completed}/${stat.total} (%${Math.round(stat.rate * 100)})`}
                </span>
              </div>
              <div
                className="w-full h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--sp-surface-variant)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${stat.rate * 100}%`, backgroundColor: color }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const DayConsistencyChartCard: React.FC<{ daySeries: DayConsistencyPoint[] }> = ({
  daySeries,
}) => {
  const firstNonZero = daySeries.findIndex((d) => d.total > 0);
  const [selectedIndex, setSelectedIndex] = useState(firstNonZero >= 0 ? firstNonZero : 0);
  const safeIdx = Math.max(0, Math.min(selectedIndex, Math.max(0, daySeries.length - 1)));
  const selectedDay = daySeries[safeIdx];

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div className="flex items-center gap-2.5">
        <Repeat className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            7 Günlük Ritim Tutarlılığı
          </h3>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Planların hangi gününde daha istikrarlısın?
          </p>
        </div>
      </div>

      {selectedDay && (
        <div
          className="rounded-xl px-3.5 py-2 flex items-center justify-between text-xs tabular-nums"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 60%, var(--sp-surface))',
          }}
        >
          <span className="font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
            {selectedDay.dayNumber}. Gün Adımları
          </span>
          <span className="font-bold" style={{ color: 'var(--sp-primary)' }}>
            {selectedDay.total === 0
              ? 'Kayıt yok'
              : `${selectedDay.completed}/${selectedDay.total} (%${Math.round(selectedDay.rate * 100)})`}
          </span>
        </div>
      )}

      <div className="flex items-end gap-2 h-32 pt-2 border-b pb-1" style={{ borderColor: 'var(--sp-outline)' }}>
        {daySeries.map((pt, idx) => {
          const isSel = idx === safeIdx;
          const pct = pt.total > 0 ? Math.max(pt.completed > 0 ? 10 : 0, pt.rate * 100) : 0;
          return (
            <button
              key={pt.dayNumber}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className="flex-1 h-full flex items-end justify-center cursor-pointer"
            >
              <div
                className="w-full max-w-[28px] h-full rounded-md overflow-hidden flex items-end"
                style={{ backgroundColor: 'var(--sp-surface-variant)' }}
              >
                {pct > 0 && (
                  <div
                    className="w-full rounded-md transition-all"
                    style={{
                      height: `${pct}%`,
                      backgroundColor: 'var(--sp-primary)',
                      opacity: isSel ? 1 : 0.68,
                    }}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        {daySeries.map((pt) => (
          <div
            key={pt.dayNumber}
            className="flex-1 text-center text-[10px] tabular-nums"
            style={{ color: 'var(--sp-on-surface-variant)' }}
          >
            {pt.dayNumber}.G
          </div>
        ))}
      </div>
    </div>
  );
};

export const PlanProgressChartCard: React.FC<{ planSeries: PlanCompletionPoint[] }> = ({
  planSeries,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(Math.max(0, planSeries.length - 1));
  if (planSeries.length === 0) return null;

  const safeIdx = Math.max(0, Math.min(selectedIndex, planSeries.length - 1));
  const selectedPlan = planSeries[safeIdx];

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div className="flex items-center gap-2.5">
        <CalendarDays className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            Haftalık Plan Tamamlama Trendi
          </h3>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Plan çubuğuna dokunarak odak alanını gör
          </p>
        </div>
      </div>

      <div
        className="rounded-[14px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs tabular-nums"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 60%, var(--sp-surface))',
        }}
      >
        <div>
          <div className="font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
            {selectedPlan.label} · {selectedPlan.focusArea}
          </div>
          <div
            className="text-[11px]"
            style={{
              color: selectedPlan.isActive ? 'var(--sp-primary)' : 'var(--sp-on-surface-variant)',
            }}
          >
            {selectedPlan.isActive ? 'Aktif Haftalık Plan' : 'Tamamlanmış Plan'}
          </div>
        </div>
        <span className="font-bold text-sm" style={{ color: 'var(--sp-primary)' }}>
          {selectedPlan.completed}/{selectedPlan.total} (%{Math.round(selectedPlan.rate * 100)})
        </span>
      </div>

      <div className="flex items-end gap-2 h-32 pt-2 border-b pb-1" style={{ borderColor: 'var(--sp-outline)' }}>
        {planSeries.map((pt, idx) => {
          const isSel = idx === safeIdx;
          const pct = Math.max(10, pt.rate * 100);
          return (
            <button
              key={pt.planId}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className="flex-1 h-full flex items-end justify-center cursor-pointer"
            >
              <div
                className="w-full max-w-[32px] rounded-t-md transition-all"
                style={{
                  height: `${pct}%`,
                  backgroundColor: isSel
                    ? 'var(--sp-primary)'
                    : pt.isActive
                    ? 'var(--sp-tertiary)'
                    : 'var(--sp-primary)',
                  opacity: isSel || pt.isActive ? 1 : 0.55,
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="flex gap-2">
        {planSeries.map((pt) => (
          <div
            key={pt.planId}
            className="flex-1 text-center text-[10px] truncate tabular-nums"
            style={{ color: 'var(--sp-on-surface-variant)' }}
          >
            {pt.label}
          </div>
        ))}
      </div>
    </div>
  );
};

export const SurveyAnalyticsCard: React.FC<{
  reviewsChrono: WeeklyReviewEntity[];
  avgEmotionalRating: number | null;
  totalEasyMarked: number;
  totalHardMarked: number;
  difficultyBreakdown: NamedCount[];
  challengeReasonCounts: NamedCount[];
}> = ({
  reviewsChrono,
  avgEmotionalRating,
  totalEasyMarked,
  totalHardMarked,
  difficultyBreakdown,
  challengeReasonCounts,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(Math.max(0, reviewsChrono.length - 1));
  const safeIdx = Math.max(0, Math.min(selectedIdx, Math.max(0, reviewsChrono.length - 1)));
  const selectedReview = reviewsChrono[safeIdx] ?? null;
  const totalMarked = totalEasyMarked + totalHardMarked;

  const width = 520;
  const height = 120;
  const leftPad = 24;
  const rightPad = 12;
  const topPad = 10;
  const bottomPad = 22;
  const chartW = width - leftPad - rightPad;
  const chartH = height - topPad - bottomPad;

  const points = reviewsChrono.map((rev, i) => {
    const x =
      reviewsChrono.length === 1
        ? leftPad + chartW / 2
        : leftPad + (i / (reviewsChrono.length - 1)) * chartW;
    const rating = Math.max(1, Math.min(5, rev.emotionalRating));
    const y = topPad + chartH * (1 - (rating - 1) / 4);
    return { x, y, rev };
  });

  let pathD = '';
  if (points.length >= 2) {
    pathD = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      pathD += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
  }

  return (
    <div
      className="rounded-[22px] p-5 border space-y-3.5"
      style={{ backgroundColor: 'var(--sp-surface)', borderColor: 'var(--sp-outline)' }}
    >
      <div className="flex items-center gap-2.5">
        <ClipboardCheck className="w-5 h-5 shrink-0" style={{ color: 'var(--sp-primary)' }} />
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--sp-on-surface)' }}>
            Haftalık Plan Anketi & Zorluk Analizi
          </h3>
          <p className="text-xs" style={{ color: 'var(--sp-on-surface-variant)' }}>
            Plan sonu anketlerinden derlenen gerçek deneyim özeti
          </p>
        </div>
      </div>

      {reviewsChrono.length === 0 ? (
        <div
          className="rounded-[14px] p-4 text-xs leading-relaxed"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 50%, var(--sp-surface))',
            color: 'var(--sp-on-surface-variant)',
          }}
        >
          Henüz plan sonu anketi tamamlanmadı. Haftalık Plan sekmesinden &ldquo;Planı Bitir&rdquo;
          dediğinde görev zorluk ve neden analizlerin burada görünecek.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 tabular-nums">
            <div
              className="rounded-[14px] p-3"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 45%, var(--sp-surface))',
              }}
            >
              <div className="text-[11px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Ort. Uyum Puanı
              </div>
              <div className="text-xl font-bold font-display mt-0.5" style={{ color: 'var(--sp-primary)' }}>
                {avgEmotionalRating !== null ? `${avgEmotionalRating.toFixed(1)} / 5` : '—'}
              </div>
            </div>
            <div
              className="rounded-[14px] p-3"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 45%, var(--sp-surface))',
              }}
            >
              <div className="text-[11px]" style={{ color: 'var(--sp-on-surface-variant)' }}>
                Tamamlanan Anket
              </div>
              <div className="text-xl font-bold font-display mt-0.5" style={{ color: 'var(--sp-on-surface)' }}>
                {reviewsChrono.length}
              </div>
            </div>
          </div>

          {totalMarked > 0 && (
            <div className="space-y-1.5 tabular-nums">
              <div className="flex justify-between text-xs font-semibold">
                <span style={{ color: SCORE_LOW }}>Rahattı: {totalEasyMarked} görev</span>
                <span style={{ color: SCORE_HIGH }}>Zorladı: {totalHardMarked} görev</span>
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden flex gap-0.5"
                style={{ backgroundColor: 'var(--sp-surface-variant)' }}
              >
                {totalEasyMarked > 0 && (
                  <div
                    style={{
                      width: `${(totalEasyMarked / totalMarked) * 100}%`,
                      backgroundColor: SCORE_LOW,
                    }}
                  />
                )}
                {totalHardMarked > 0 && (
                  <div
                    style={{
                      width: `${(totalHardMarked / totalMarked) * 100}%`,
                      backgroundColor: SCORE_HIGH,
                    }}
                  />
                )}
              </div>
            </div>
          )}

          {selectedReview && (
            <div
              className="rounded-xl px-3.5 py-2 flex items-center justify-between gap-2 text-xs tabular-nums"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--sp-surface-variant) 55%, var(--sp-surface))',
              }}
            >
              <div>
                <div className="font-semibold" style={{ color: 'var(--sp-on-surface)' }}>
                  {formatFullDate(selectedReview.createdAt)}
                </div>
                <div style={{ color: 'var(--sp-on-surface-variant)' }}>
                  {selectedReview.socialChangeLabel}
                </div>
              </div>
              <span className="text-base font-bold font-display" style={{ color: 'var(--sp-primary)' }}>
                {selectedReview.emotionalRating} / 5
              </span>
            </div>
          )}

          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 overflow-visible">
            {[1, 3, 5].map((lvl) => {
              const y = topPad + chartH * (1 - (lvl - 1) / 4);
              return (
                <g key={lvl}>
                  <line
                    x1={leftPad}
                    y1={y}
                    x2={leftPad + chartW}
                    y2={y}
                    stroke="var(--sp-outline)"
                    strokeDasharray="4 4"
                  />
                  <text x={leftPad - 6} y={y + 3} textAnchor="end" fontSize="10" fill="var(--sp-on-surface-variant)">
                    {lvl}
                  </text>
                </g>
              );
            })}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke="var(--sp-primary)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            )}
            {points.map((pt, i) => {
              const isSel = i === safeIdx;
              return (
                <g key={pt.rev.id} className="cursor-pointer" onClick={() => setSelectedIdx(i)}>
                  <circle cx={pt.x} cy={pt.y} r="12" fill="transparent" />
                  {isSel && (
                    <circle cx={pt.x} cy={pt.y} r="9" fill="var(--sp-primary)" fillOpacity="0.22" />
                  )}
                  <circle cx={pt.x} cy={pt.y} r={isSel ? 5.5 : 4} fill="var(--sp-surface)" />
                  <circle cx={pt.x} cy={pt.y} r={isSel ? 4 : 2.8} fill="var(--sp-primary)" />
                  <text
                    x={pt.x}
                    y={height - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--sp-on-surface-variant)"
                  >
                    {formatShortDate(pt.rev.createdAt)}
                  </text>
                </g>
              );
            })}
          </svg>

          {difficultyBreakdown.length > 0 && (
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--sp-outline)' }}>
              <h4 className="text-xs font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                Genel Zorluk Dağılımı
              </h4>
              {difficultyBreakdown.map((item) => (
                <div key={item.label} className="space-y-1 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--sp-on-surface)' }}>{item.label}</span>
                    <span className="font-semibold" style={{ color: 'var(--sp-primary)' }}>
                      {item.count} plan (%{Math.round(item.fraction * 100)})
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--sp-surface-variant)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${item.fraction * 100}%`, backgroundColor: 'var(--sp-primary)' }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {challengeReasonCounts.length > 0 && (
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--sp-outline)' }}>
              <h4 className="text-xs font-bold" style={{ color: 'var(--sp-on-surface)' }}>
                En Sık Belirtilen Zorlanma Nedenleri
              </h4>
              {challengeReasonCounts.map((reason) => (
                <div key={reason.label} className="space-y-1 text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span style={{ color: 'var(--sp-on-surface)' }}>{reason.label}</span>
                    <span className="font-semibold" style={{ color: SCORE_HIGH }}>
                      {reason.count} kez
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--sp-surface-variant)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${reason.fraction * 100}%`, backgroundColor: SCORE_HIGH }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
