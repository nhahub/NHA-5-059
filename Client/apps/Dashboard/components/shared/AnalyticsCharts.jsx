'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import './AnalyticsCharts.css';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function resampleSeries(points, targetLen) {
  if (!Array.isArray(points) || points.length === 0) return [];
  if (points.length === targetLen) return points;
  if (targetLen <= 1) return [points[0]];
  return Array.from({ length: targetLen }, (_, idx) => {
    const pos = (idx / (targetLen - 1)) * (points.length - 1);
    const low = Math.floor(pos);
    const high = Math.min(points.length - 1, Math.ceil(pos));
    const t = pos - low;
    const a = points[low];
    const b = points[high];
    const out = { ...b };
    for (const k of Object.keys(b)) {
      if (typeof a[k] === 'number' && typeof b[k] === 'number') {
        out[k] = a[k] + (b[k] - a[k]) * t;
      }
    }
    return out;
  });
}

function useAnimatedSeries(points, keys, duration = 520) {
  const safePoints = useMemo(() => (Array.isArray(points) ? points : []), [points]);
  const [rendered, setRendered] = useState(safePoints);
  const currentRef = useRef(safePoints);

  useEffect(() => {
    if (!safePoints.length) {
      currentRef.current = [];
      setRendered([]);
      return undefined;
    }
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !currentRef.current.length) {
      currentRef.current = safePoints;
      setRendered(safePoints);
      return undefined;
    }
    const fromPts = resampleSeries(currentRef.current, safePoints.length);
    const start = performance.now();
    let frame = 0;

    const tick = (now) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const next = safePoints.map((target, idx) => {
        const prev = fromPts[idx] ?? target;
        const merged = { ...target };
        for (const key of keys) {
          const a = Number(prev[key] ?? 0);
          const b = Number(target[key] ?? 0);
          merged[key] = a + (b - a) * eased;
        }
        return merged;
      });
      currentRef.current = next;
      setRendered(next);
      if (elapsed < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        currentRef.current = safePoints;
        setRendered(safePoints);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [safePoints, keys, duration]);

  return rendered;
}

function useAnimatedNumbers(values, duration = 480) {
  const safeValues = useMemo(() => values.map((v) => Number(v) || 0), [values]);
  const [rendered, setRendered] = useState(safeValues);
  const currentRef = useRef(safeValues);

  useEffect(() => {
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || currentRef.current.length !== safeValues.length) {
      currentRef.current = safeValues;
      setRendered(safeValues);
      return undefined;
    }
    const from = currentRef.current.slice();
    const start = performance.now();
    let frame = 0;

    const tick = (now) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      const next = safeValues.map((target, idx) => from[idx] + (target - from[idx]) * eased);
      currentRef.current = next;
      setRendered(next);
      if (elapsed < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        currentRef.current = safeValues;
        setRendered(safeValues);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [safeValues, duration]);

  return rendered;
}

function smoothPath(coords) {
  if (!coords.length) return '';
  if (coords.length === 1) return `M${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  const count = coords.length;
  const dx = [];
  const slope = [];
  for (let i = 0; i < count - 1; i += 1) {
    const deltaX = Math.max(0.01, coords[i + 1].x - coords[i].x);
    dx.push(deltaX);
    slope.push((coords[i + 1].y - coords[i].y) / deltaX);
  }
  const tangent = new Array(count).fill(0);
  tangent[0] = slope[0];
  tangent[count - 1] = slope[count - 2];
  for (let i = 1; i < count - 1; i += 1) {
    tangent[i] = slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2;
  }
  for (let i = 0; i < count - 1; i += 1) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const sq = a * a + b * b;
    if (sq > 9) {
      const f = 3 / Math.sqrt(sq);
      tangent[i] = f * a * slope[i];
      tangent[i + 1] = f * b * slope[i];
    }
  }
  let path = `M${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < count - 1; i += 1) {
    const step = dx[i] / 3;
    const c1x = (coords[i].x + step).toFixed(2);
    const c1y = (coords[i].y + tangent[i] * step).toFixed(2);
    const c2x = (coords[i + 1].x - step).toFixed(2);
    const c2y = (coords[i + 1].y - tangent[i + 1] * step).toFixed(2);
    path += ` C${c1x} ${c1y} ${c2x} ${c2y} ${coords[i + 1].x.toFixed(2)} ${coords[i + 1].y.toFixed(2)}`;
  }
  return path;
}

function niceScale(maxVal, { integers = false, count = 4 } = {}) {
  if (!(maxVal > 0)) return { step: 1, top: count };
  const raw = maxVal / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const frac = raw / power;
  let nice = 10;
  if (frac <= 1) nice = 1;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 5) nice = 5;
  const step = integers ? Math.max(1, Math.ceil(nice * power)) : nice * power;
  return { step, top: step * count };
}

function formatAxisDate(point, range, locale) {
  const raw = range === '12m' ? point.at : (point.end ?? point.at);
  if (!raw) return '';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return '';
  if (range === '12m') return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(dt);
  if (range === '7d') return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(dt);
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(dt);
}

export function RangePills({ value, onChange, options, ariaLabel = 'Period' }) {
  return (
    <div className="bk-rangeGroup" role="group" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.key}
          type="button"
          className="bk-rangeBtn"
          aria-pressed={value === opt.key}
          onClick={() => onChange(opt.key)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function OutcomeSplineChart({
  title,
  subtitle,
  points = [],
  seriesConfig = [],
  range = '30d',
  language = 'en',
  emptyText = 'No activity in this period yet.',
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const countFmt = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }), [locale]);
  const [hoverIdx, setHoverIdx] = useState(null);
  const wrapRef = useRef(null);

  const keys = useMemo(() => seriesConfig.map((s) => s.key), [seriesConfig]);
  const animatedPoints = useAnimatedSeries(points, keys);
  const totals = useAnimatedNumbers(seriesConfig.map((s) => Number(s.total ?? 0)));

  const W = 660;
  const H = 224;
  const PAD = { top: 14, right: 16, bottom: 28, left: 38 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const model = useMemo(() => {
    const count = animatedPoints.length;
    const rawMax = Math.max(
      0,
      ...seriesConfig.flatMap((s) => animatedPoints.map((pt) => Number(pt[s.key] ?? 0))),
    );
    const scale = niceScale(rawMax, { integers: true, count: 4 });
    const xAt = (idx) => PAD.left + (count <= 1 ? innerW / 2 : (idx / (count - 1)) * innerW);
    const yAt = (val) => PAD.top + innerH - (clamp(val, 0, scale.top) / scale.top) * innerH;
    const paths = seriesConfig.map((s) => {
      const coords = animatedPoints.map((pt, i) => ({
        x: xAt(i),
        y: yAt(Number(pt[s.key] ?? 0)),
      }));
      const line = smoothPath(coords);
      const area = coords.length >= 2
        ? `${line} L${coords[coords.length - 1].x.toFixed(2)},${PAD.top + innerH} L${coords[0].x.toFixed(2)},${PAD.top + innerH} Z`
        : '';
      return { ...s, coords, line, area };
    });
    return { count, scale, xAt, yAt, paths, hasData: rawMax > 0 };
  }, [animatedPoints, seriesConfig, innerW, innerH, PAD.left, PAD.top]);

  const labelStep = Math.max(1, Math.ceil(model.count / 9));

  const onPointerMove = (event) => {
    if (!wrapRef.current || !model.count) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / Math.max(1, rect.width)) * W;
    let best = 0;
    for (let i = 1; i < model.count; i += 1) {
      if (Math.abs(model.xAt(i) - relX) < Math.abs(model.xAt(best) - relX)) best = i;
    }
    setHoverIdx(best);
  };

  const activePoint = hoverIdx != null && points[hoverIdx] ? points[hoverIdx] : null;
  const tipPct = hoverIdx != null ? clamp((model.xAt(hoverIdx) / W) * 100, 14, 86) : 50;

  return (
    <section className="bk-card" aria-label={title}>
      <div className="bk-cardHead">
        <div>
          <h3 className="bk-cardTitle">{title}</h3>
          {subtitle && <p className="bk-cardSub">{subtitle}</p>}
        </div>
      </div>

      {!points.length ? (
        <p className="bk-emptyChart">{emptyText}</p>
      ) : (
        <>
          <div
            ref={wrapRef}
            dir="ltr"
            className="bk-plotWrap"
            tabIndex={0}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHoverIdx(null)}
            onBlur={() => setHoverIdx(null)}
          >
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
              <defs>
                {model.paths.map((s) => (
                  <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity="0.24" />
                    <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
                  </linearGradient>
                ))}
              </defs>

              {[0, 1, 2, 3, 4].map((tick) => {
                const value = model.scale.step * tick;
                const y = model.yAt(value);
                return (
                  <g key={tick}>
                    <line className="bk-gridLine" x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} />
                    <text className="bk-axisText" x={PAD.left - 8} y={y + 4} textAnchor="end">
                      {countFmt.format(Math.round(value))}
                    </text>
                  </g>
                );
              })}

              {points.map((pt, idx) =>
                idx % labelStep === 0 || idx === points.length - 1 ? (
                  <text key={pt.at ?? idx} className="bk-axisText" x={model.xAt(idx)} y={H - 6} textAnchor="middle">
                    {formatAxisDate(pt, range, locale)}
                  </text>
                ) : null,
              )}

              {model.paths.map((s) => (
                <g key={s.key}>
                  {s.area && <path d={s.area} fill={`url(#${uid}-${s.key})`} />}
                  <path d={s.line} fill="none" stroke={s.color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </g>
              ))}

              {hoverIdx != null && (
                <g>
                  <line className="bk-crosshair" x1={model.xAt(hoverIdx)} x2={model.xAt(hoverIdx)} y1={PAD.top} y2={PAD.top + innerH} />
                  {model.paths.map((s) => (
                    s.coords[hoverIdx] ? (
                      <circle key={s.key} cx={s.coords[hoverIdx].x} cy={s.coords[hoverIdx].y} r="4.5" fill="var(--chart-card)" stroke={s.color} strokeWidth="2.2" />
                    ) : null
                  ))}
                </g>
              )}
            </svg>

            {activePoint && (
              <div className="bk-tooltip" style={{ left: `${tipPct}%` }}>
                <strong>{formatAxisDate(activePoint, range, locale)}</strong>
                {seriesConfig.map((s) => (
                  <span key={s.key} className="bk-tipRow">
                    <i style={{ background: s.color }} aria-hidden="true" />
                    <span>{s.label}</span>
                    <b>{countFmt.format(Number(activePoint[s.key] ?? 0))}</b>
                  </span>
                ))}
              </div>
            )}
          </div>

          <ul className="bk-dotLegend">
            {seriesConfig.map((s, idx) => (
              <li key={s.key}>
                <i style={{ background: s.color }} aria-hidden="true" />
                <span>{s.label}</span>
                <b>{countFmt.format(Math.round(totals[idx] ?? 0))}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export function SegmentedDonutCard({
  title,
  subtitle,
  centerLabel,
  segments = [],
  language = 'en',
  emptyText = 'No records in this period.',
}) {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const countFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const [hovered, setHovered] = useState(null);

  const animatedValues = useAnimatedNumbers(segments.map((s) => Number(s.value ?? 0)));
  const total = animatedValues.reduce((sum, v) => sum + Math.max(0, v), 0);
  const rawTotal = segments.reduce((sum, s) => sum + Number(s.value ?? 0), 0);

  const size = 176;
  const cx = size / 2;
  const r = 64;
  const circ = 2 * Math.PI * r;
  const positiveCount = animatedValues.filter((v) => v > 0.05).length;
  const gapPx = positiveCount > 1 ? 10 : 0;
  const usable = Math.max(0, circ - positiveCount * gapPx);

  let cursor = 0;
  const arcs = segments.map((seg, idx) => {
    const val = Math.max(0, animatedValues[idx] ?? 0);
    const len = total > 0 && val > 0.05 ? Math.max(2, (val / total) * usable) : 0;
    const item = { ...seg, len, offset: -cursor };
    if (len > 0) cursor += len + gapPx;
    return item;
  });

  return (
    <section className="bk-card" aria-label={title}>
      <div className="bk-cardHead">
        <div>
          <h3 className="bk-cardTitle">{title}</h3>
          {subtitle && <p className="bk-cardSub">{subtitle}</p>}
        </div>
      </div>

      {rawTotal === 0 ? (
        <p className="bk-emptyChart">{emptyText}</p>
      ) : (
        <div className="bk-donutWrap">
          <svg className="bk-donutSvg" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={title}>
            <circle cx={cx} cy={cx} r={r} fill="none" stroke="var(--chart-track)" strokeWidth="15" />
            <g transform={`rotate(-90 ${cx} ${cx})`}>
              {arcs.map((arc) =>
                arc.len > 0 ? (
                  <circle
                    key={arc.key}
                    cx={cx}
                    cy={cx}
                    r={r}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={hovered === arc.key ? 18 : 15}
                    strokeLinecap="round"
                    strokeDasharray={`${arc.len} ${circ}`}
                    strokeDashoffset={arc.offset}
                    opacity={hovered && hovered !== arc.key ? 0.38 : 1}
                    style={{ transition: 'stroke-width 0.16s ease, opacity 0.16s ease' }}
                    onPointerEnter={() => setHovered(arc.key)}
                    onPointerLeave={() => setHovered(null)}
                  />
                ) : null,
              )}
            </g>
            <text x={cx} y={cx - 4} textAnchor="middle" className="bk-donutVal">
              {countFmt.format(Math.round(total))}
            </text>
            <text x={cx} y={cx + 15} textAnchor="middle" className="bk-donutSub">
              {centerLabel}
            </text>
          </svg>

          <ul className="bk-mixGrid">
            {segments.map((seg) => {
              const val = Number(seg.value ?? 0);
              const pct = rawTotal > 0 ? Math.round((val / rawTotal) * 100) : 0;
              return (
                <li
                  key={seg.key}
                  style={{ opacity: hovered && hovered !== seg.key ? 0.45 : 1 }}
                  onPointerEnter={() => setHovered(seg.key)}
                  onPointerLeave={() => setHovered(null)}
                >
                  <i style={{ background: seg.color }} aria-hidden="true" />
                  <span>{seg.label}</span>
                  <b>{pct}%</b>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

export function ComboRevenueChart({
  title,
  subtitle,
  points = [],
  barKey = 'commission',
  lineKey = 'topUpEgp',
  barLabel = 'Revenue',
  lineLabel = 'Top-ups',
  range = '30d',
  language = 'en',
  unitLabel = 'EGP',
  emptyText = 'No financial activity in this period.',
}) {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const compactFmt = useMemo(() => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }), [locale]);
  const moneyFmt = useMemo(() => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }), [locale]);
  const [hoverIdx, setHoverIdx] = useState(null);
  const wrapRef = useRef(null);

  const keys = useMemo(() => [barKey, lineKey], [barKey, lineKey]);
  const animated = useAnimatedSeries(points, keys);

  const W = 660;
  const H = 220;
  const PAD = { top: 14, right: 16, bottom: 28, left: 44 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const model = useMemo(() => {
    const count = animated.length;
    const rawMax = Math.max(0, ...animated.flatMap((p) => [Number(p[barKey] ?? 0), Number(p[lineKey] ?? 0)]));
    const scale = niceScale(rawMax, { integers: false, count: 4 });
    const slotW = count > 0 ? innerW / count : innerW;
    const barW = clamp(slotW * 0.48, 8, 28);
    const xAt = (idx) => PAD.left + slotW * (idx + 0.5);
    const yAt = (val) => PAD.top + innerH - (clamp(val, 0, scale.top) / scale.top) * innerH;
    const bars = animated.map((p, i) => {
      const val = Math.max(0, Number(p[barKey] ?? 0));
      const y = yAt(val);
      return { x: xAt(i) - barW / 2, y, w: barW, h: Math.max(0, PAD.top + innerH - y), cx: xAt(i) };
    });
    const lineCoords = animated.map((p, i) => ({ x: xAt(i), y: yAt(Math.max(0, Number(p[lineKey] ?? 0))) }));
    return { count, scale, xAt, yAt, bars, line: smoothPath(lineCoords), lineCoords };
  }, [animated, barKey, lineKey, innerW, innerH, PAD.left, PAD.top]);

  const labelStep = Math.max(1, Math.ceil(model.count / 9));

  const onPointerMove = (event) => {
    if (!wrapRef.current || !model.count) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const relX = ((event.clientX - rect.left) / Math.max(1, rect.width)) * W;
    let best = 0;
    for (let i = 1; i < model.count; i += 1) {
      if (Math.abs(model.xAt(i) - relX) < Math.abs(model.xAt(best) - relX)) best = i;
    }
    setHoverIdx(best);
  };

  const activePoint = hoverIdx != null && points[hoverIdx] ? points[hoverIdx] : null;
  const tipPct = hoverIdx != null ? clamp((model.xAt(hoverIdx) / W) * 100, 14, 86) : 50;

  return (
    <section className="bk-card" aria-label={title}>
      <div className="bk-cardHead">
        <div>
          <h3 className="bk-cardTitle">{title}</h3>
          {subtitle && <p className="bk-cardSub">{subtitle}</p>}
        </div>
      </div>

      {!points.length ? (
        <p className="bk-emptyChart">{emptyText}</p>
      ) : (
        <>
          <div
            ref={wrapRef}
            dir="ltr"
            className="bk-plotWrap"
            tabIndex={0}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHoverIdx(null)}
            onBlur={() => setHoverIdx(null)}
          >
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
              {[0, 1, 2, 3, 4].map((tick) => {
                const value = model.scale.step * tick;
                const y = model.yAt(value);
                return (
                  <g key={tick}>
                    <line className="bk-gridLine" x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} />
                    <text className="bk-axisText" x={PAD.left - 8} y={y + 4} textAnchor="end">
                      {compactFmt.format(Math.round(value))}
                    </text>
                  </g>
                );
              })}

              {points.map((pt, idx) =>
                idx % labelStep === 0 || idx === points.length - 1 ? (
                  <text key={pt.at ?? idx} className="bk-axisText" x={model.xAt(idx)} y={H - 6} textAnchor="middle">
                    {formatAxisDate(pt, range, locale)}
                  </text>
                ) : null,
              )}

              {model.bars.map((b, i) =>
                b.h > 0.5 ? (
                  <rect
                    key={i}
                    x={b.x}
                    y={b.y}
                    width={b.w}
                    height={b.h}
                    rx="5"
                    fill="var(--chart-1)"
                    opacity={hoverIdx != null && hoverIdx !== i ? 0.45 : 0.92}
                  />
                ) : null,
              )}

              {model.line && (
                <path
                  d={model.line}
                  fill="none"
                  stroke="var(--chart-2)"
                  strokeWidth="2.2"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                />
              )}

              {hoverIdx != null && model.lineCoords[hoverIdx] && (
                <circle cx={model.lineCoords[hoverIdx].x} cy={model.lineCoords[hoverIdx].y} r="4.5" fill="var(--chart-card)" stroke="var(--chart-2)" strokeWidth="2.2" />
              )}
            </svg>

            {activePoint && (
              <div className="bk-tooltip" style={{ left: `${tipPct}%` }}>
                <strong>{formatAxisDate(activePoint, range, locale)}</strong>
                <span className="bk-tipRow">
                  <i style={{ background: 'var(--chart-1)' }} aria-hidden="true" />
                  <span>{barLabel}</span>
                  <b>{moneyFmt.format(Number(activePoint[barKey] ?? 0))} {unitLabel}</b>
                </span>
                <span className="bk-tipRow">
                  <i style={{ background: 'var(--chart-2)' }} aria-hidden="true" />
                  <span>{lineLabel}</span>
                  <b>{moneyFmt.format(Number(activePoint[lineKey] ?? 0))} {unitLabel}</b>
                </span>
              </div>
            )}
          </div>

          <ul className="bk-dotLegend">
            <li>
              <i style={{ background: 'var(--chart-1)' }} aria-hidden="true" />
              <span>{barLabel}</span>
            </li>
            <li>
              <i style={{ background: 'var(--chart-2)' }} aria-hidden="true" />
              <span>{lineLabel}</span>
            </li>
          </ul>
        </>
      )}
    </section>
  );
}

export function RankedProgressCard({
  title,
  subtitle,
  tabs = [],
  activeTab,
  onTabChange,
  items = [],
  language = 'en',
  unitLabel = 'EGP',
  emptyText = 'No activity in this period.',
}) {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const countFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const moneyFmt = useMemo(() => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), [locale]);
  const maxVal = Math.max(1, ...items.map((it) => Number(it.count ?? 0)));

  return (
    <section className="bk-card" aria-label={title}>
      <div className="bk-cardHead">
        <div>
          <h3 className="bk-cardTitle">{title}</h3>
          {subtitle && <p className="bk-cardSub">{subtitle}</p>}
        </div>
        {tabs.length > 0 && (
          <RangePills value={activeTab} onChange={onTabChange} options={tabs} ariaLabel={title} />
        )}
      </div>

      {!items.length ? (
        <p className="bk-emptyChart">{emptyText}</p>
      ) : (
        <ol className="bk-rankedList">
          {items.map((item, idx) => {
            const pct = Math.max(6, Math.round((Number(item.count ?? 0) / maxVal) * 100));
            return (
              <li key={item.id ?? idx} className="bk-rankedItem">
                <div className="bk-rankedTop">
                  <span className="bk-rankNum">{idx + 1}</span>
                  <span className="bk-rankedTitle">{item.title}</span>
                  <span className="bk-rankedCount">{countFmt.format(item.count)}</span>
                </div>
                <span className="bk-track">
                  <span className="bk-trackFill" style={{ width: `${pct}%`, background: 'var(--chart-1)' }} />
                </span>
                <span className="bk-rankedMeta">
                  {moneyFmt.format(Number(item.amount ?? 0))} {unitLabel}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function VerificationGaugeCard({
  title,
  subtitle,
  verified = 0,
  waiting = 0,
  rejected = 0,
  labels = { verified: 'Verified', waiting: 'Waiting', rejected: 'Rejected', suffix: 'verified' },
  language = 'en',
}) {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const countFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const total = verified + waiting + rejected;
  const targetPct = total > 0 ? Math.round((verified / total) * 100) : 0;
  const animated = useAnimatedNumbers([targetPct, verified, waiting, rejected], 560);

  const cx = 105;
  const cy = 102;
  const r = 74;
  const halfCirc = Math.PI * r;
  const animSum = animated[1] + animated[2] + animated[3];
  const segs = [
    { key: 'verified', val: animated[1], raw: verified, label: labels.verified, color: 'var(--chart-1)' },
    { key: 'waiting', val: animated[2], raw: waiting, label: labels.waiting, color: 'var(--chart-2)' },
    { key: 'rejected', val: animated[3], raw: rejected, label: labels.rejected, color: 'var(--chart-3)' },
  ];
  const nonZero = segs.filter((s) => s.val > 0.05).length;
  const gap = nonZero > 1 ? 8 : 0;
  const usable = Math.max(0, halfCirc - (nonZero - 1) * gap);
  let cursor = 0;

  return (
    <section className="bk-card" aria-label={title}>
      <div className="bk-cardHead">
        <div>
          <h3 className="bk-cardTitle">{title}</h3>
          {subtitle && <p className="bk-cardSub">{subtitle}</p>}
        </div>
      </div>

      <div className="bk-gaugeWrap">
        <svg className="bk-gaugeSvg" viewBox="0 0 210 126" role="img" aria-label={title}>
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="var(--chart-track)"
            strokeWidth="16"
            strokeLinecap="round"
          />
          {animSum > 0 &&
            segs.map((s) => {
              if (s.val <= 0.05) return null;
              const len = Math.max(2, (s.val / animSum) * usable);
              const el = (
                <path
                  key={s.key}
                  d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="16"
                  strokeLinecap="round"
                  strokeDasharray={`${len} ${halfCirc * 2}`}
                  strokeDashoffset={-cursor}
                />
              );
              cursor += len + gap;
              return el;
            })}
          <text x={cx} y={cy - 18} textAnchor="middle" className="bk-donutVal">
            {Math.round(animated[0])}%
          </text>
          <text x={cx} y={cy + 2} textAnchor="middle" className="bk-donutSub">
            {labels.suffix}
          </text>
        </svg>

        <ul className="bk-mixGrid">
          {segs.map((s) => (
            <li key={s.key}>
              <i style={{ background: s.color }} aria-hidden="true" />
              <span>{s.label}</span>
              <b>{countFmt.format(s.raw)}</b>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function VerticalStageBarsCard({ title, subtitle, items = [], language = 'en' }) {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const countFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const values = useAnimatedNumbers(items.map((it) => Number(it.value ?? 0)), 520);
  const maxVal = Math.max(1, ...items.map((it) => Number(it.value ?? 0)));

  const W = 340;
  const H = 150;
  const PAD = { top: 20, bottom: 24, side: 14 };
  const innerH = H - PAD.top - PAD.bottom;
  const innerW = W - PAD.side * 2;
  const slot = innerW / Math.max(1, items.length);
  const barW = clamp(slot * 0.62, 26, 48);

  return (
    <section className="bk-card" aria-label={title}>
      <div className="bk-cardHead">
        <div>
          <h3 className="bk-cardTitle">{title}</h3>
          {subtitle && <p className="bk-cardSub">{subtitle}</p>}
        </div>
      </div>

      <div dir="ltr" className="bk-vBarsWrap">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
          {items.map((item, idx) => {
            const val = Math.max(0, values[idx] ?? 0);
            const h = item.value > 0 ? Math.max(8, (val / maxVal) * innerH) : 3;
            const cx = PAD.side + slot * (idx + 0.5);
            const y = PAD.top + innerH - h;
            return (
              <g key={item.key}>
                <text className="bk-axisText" x={cx} y={y - 7} textAnchor="middle" fontWeight="700">
                  {countFmt.format(item.value)}
                </text>
                <rect x={cx - barW / 2} y={y} width={barW} height={h} rx="7" fill={item.color} />
                <text className="bk-axisText" x={cx} y={H - 6} textAnchor="middle">
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

export function PipelineProgressCard({ title, subtitle, rows = [], language = 'en' }) {
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const countFmt = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const maxVal = Math.max(1, ...rows.map((r) => Number(r.value ?? 0)));

  return (
    <section className="bk-card" aria-label={title}>
      <div className="bk-cardHead">
        <div>
          <h3 className="bk-cardTitle">{title}</h3>
          {subtitle && <p className="bk-cardSub">{subtitle}</p>}
        </div>
      </div>

      <ul className="bk-pipeList">
        {rows.map((row) => {
          const val = Number(row.value ?? 0);
          const pct = val > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0;
          return (
            <li key={row.key} className="bk-pipeRow">
              <div className="bk-pipeTop">
                <span>{row.label}</span>
                <b>{countFmt.format(val)}</b>
              </div>
              <span className="bk-track">
                <span className="bk-trackFill" style={{ width: `${pct}%`, background: row.color || 'var(--chart-1)' }} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
