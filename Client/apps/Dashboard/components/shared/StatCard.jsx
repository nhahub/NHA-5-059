'use client';

import { useId } from 'react';

const DEFAULT_ICON = (
  <svg viewBox="0 0 24 24" width="18" height="18" strokeWidth="1.8" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12m0 1a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z" />
    <path d="M9 8m0 1a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z" />
    <path d="M15 4m0 1a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z" />
    <path d="M4 20l14 0" />
  </svg>
);

function buildLine(coords) {
  let linePath = `M${coords[0].x},${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const curr = coords[i];
    const next = coords[i + 1];
    const cx = Number(((curr.x + next.x) / 2).toFixed(2));
    linePath += ` C${cx},${curr.y} ${cx},${next.y} ${next.x},${next.y}`;
  }
  return linePath;
}

function buildSparkline(series) {
  const values = Array.isArray(series)
    ? series.map((item) => Number(item)).filter((item) => Number.isFinite(item))
    : [];

  if (values.length < 2) {
    return { linePath: '', areaPath: '', endX: 74, endY: 22, hasTrend: false };
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const hasTrend = span > 0;
  const coords = values.map((val, index) => {
    const x = 4 + (index / (values.length - 1)) * 70;
    const y = span === 0 ? 22 : 26 - ((val - min) / span) * 20;
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  });

  const last = coords[coords.length - 1];
  const linePath = hasTrend ? buildLine(coords) : `M${coords[0].x},22 L${last.x},22`;
  const areaPath = hasTrend ? `${linePath} L${last.x},30 L${coords[0].x},30 Z` : '';
  return { linePath, areaPath, endX: last.x, endY: last.y, hasTrend };
}

export default function StatCard({
  title,
  label,
  subtitle,
  scope,
  icon,
  value,
  primaryValue,
  primaryDelta,
  primaryTone = 'positive',
  secondaryDelta,
  series,
  tone = 'amber',
  available = true,
  unavailableText = '—',
  active = false,
  onClick,
  ariaLabel,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const heading = title ?? label ?? '';
  const mainValue = available ? (primaryValue ?? value ?? '—') : unavailableText;
  const deltaText = available ? (primaryDelta ?? secondaryDelta ?? null) : null;
  const { linePath, areaPath, endX, endY, hasTrend } = buildSparkline(available ? series : []);

  return (
    <button type="button" data-tone={tone} className={`bikia-stat-card${active ? ' bikia-stat-card-active' : ''}`} onClick={onClick} aria-expanded={onClick ? active : undefined} aria-label={ariaLabel ?? (heading ? String(heading) : undefined)}>
      <div className="bikia-stat-inner">
        <div className="bikia-stat-head">
          <div className="bikia-stat-headMain">
            <div className="bikia-stat-iconBox" aria-hidden="true">{icon ?? DEFAULT_ICON}</div>
            <p className="bikia-stat-title">{heading}</p>
          </div>
          {scope && <span className="bikia-stat-badge">{scope}</span>}
        </div>

        <div className="bikia-stat-mainRow">
          <p className="bikia-stat-metricValue">{mainValue}</p>
          <div className="bikia-stat-miniSpark" aria-hidden="true">
            <svg viewBox="0 0 80 32" preserveAspectRatio="xMidYMid meet">
              <defs>
                <linearGradient id={`spg-${uid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--stat-accent)" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="var(--stat-accent)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {areaPath && <path d={areaPath} fill={`url(#spg-${uid})`} />}
              {linePath && <path id={`sp-${uid}`} d={linePath} fill="none" stroke="var(--stat-accent)" strokeWidth="2" strokeLinecap="round" strokeOpacity={hasTrend ? 1 : 0.4} strokeDasharray={hasTrend ? undefined : '3 3'} />}
              {hasTrend && <circle cx={endX} cy={endY} r="3" fill="var(--stat-accent)" stroke="var(--card)" strokeWidth="1.5" />}
            </svg>
          </div>
        </div>

        <div className="bikia-stat-foot">
          {deltaText && <span className="bikia-stat-deltaPill" data-tone={primaryTone}>{deltaText}</span>}
          {subtitle && <span className="bikia-stat-sub">{subtitle}</span>}
        </div>
      </div>
    </button>
  );
}
