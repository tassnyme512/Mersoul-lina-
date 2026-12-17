'use client';

import { useState, type ReactNode } from 'react';
import styles from './dashboard.module.css';

/*
 * Dashboard charts, drawn by hand (SVG and CSS) in the design system colors.
 * Rules followed everywhere: a single scale, thin bars with rounded ends,
 * a tooltip on hover, and a legend or labels so color is never the only cue.
 */

const SHORT_DAY = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** "5 déc." from a YYYY-MM-DD date. */
export function shortDay(day: string) {
  return SHORT_DAY.format(new Date(`${day}T12:00:00Z`));
}

/** "Round" scale step above the maximum: 4, 8, 12, 20, 40… */
function niceCeiling(maximum: number) {
  if (maximum <= 4) return 4;
  const pas =
    [1, 2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((p) => maximum / p <= 4) ?? 1000;
  return Math.ceil(maximum / pas) * pas;
}

/* ── Curve of the last 14 days ("Pending mail" card) ───────────── */

export function Curve({ points }: { points: { day: string; pending: number }[] }) {
  const [hovered, setHovered] = useState<number | null>(null);
  if (points.length < 2) return null;
  const max = Math.max(...points.map((p) => p.pending), 1);
  const min = Math.min(...points.map((p) => p.pending));
  const range = Math.max(max - min, 1);
  // Coordinates in percent: the curve keeps its shape whatever the card width.
  const coords = points.map((p, i) => ({
    x: (i / (points.length - 1)) * 100,
    y: 8 + (1 - (p.pending - min) / range) * 84,
  }));
  const path = coords.map((c, i) => `${i ? 'L' : 'M'}${c.x},${c.y}`).join(' ');
  const active = hovered ?? points.length - 1;

  return (
    <div className={styles.curve} onMouseLeave={() => setHovered(null)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path
          d={path}
          fill="none"
          stroke="#ffffff"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <line
          x1={coords[active].x}
          x2={coords[active].x}
          y1={coords[active].y}
          y2="100"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        className={styles.curveDot}
        style={{ left: `${coords[active].x}%`, top: `${coords[active].y}%` }}
      />
      <span
        className={styles.curveBubble}
        style={{
          left: `${Math.min(Math.max(coords[active].x, 12), 88)}%`,
          top: `${coords[active].y}%`,
        }}
      >
        {shortDay(points[active].day)} · <b>{points[active].pending}</b>
      </span>
      {/* Hover areas, wider than the dots. */}
      <div className={styles.curveZones}>
        {points.map((p, i) => (
          <span key={p.day} onMouseEnter={() => setHovered(i)} />
        ))}
      </div>
    </div>
  );
}

/* ── Percentage ring ("picked up within 48 h") ───────────────────────────── */

export function Ring({ percentage }: { percentage: number }) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" role="img" aria-label={`${percentage} %`}>
      <circle
        cx="28"
        cy="28"
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.25)"
        strokeWidth="5"
      />
      <circle
        cx="28"
        cy="28"
        r={radius}
        fill="none"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={`${(percentage / 100) * circumference} ${circumference}`}
        transform="rotate(-90 28 28)"
      />
      <text x="28" y="32" textAnchor="middle" fontSize="12" fontWeight="700" fill="#ffffff">
        {percentage}%
      </text>
    </svg>
  );
}

/* ── Segmented ring ("Mail by status") ──────────────────────────────── */

export interface Part {
  key: string;
  label: string;
  value: number;
  color: string;
}

export function Donut({
  parts,
  center,
  centerSub,
}: {
  parts: Part[];
  center: ReactNode;
  centerSub: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const total = parts.reduce((s, p) => s + p.value, 0);
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  // 2 px gap between two parts, unless there is only one.
  const gap = parts.filter((p) => p.value > 0).length > 1 ? 3 : 0;
  let offset = 0;
  const inProgress = parts.find((p) => p.key === hovered);

  return (
    <div className={styles.donut}>
      <div className={styles.donutChart}>
        <svg
          viewBox="0 0 168 168"
          role="img"
          aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}
        >
          <circle
            cx="84"
            cy="84"
            r={radius}
            fill="none"
            stroke="var(--ml-hairline)"
            strokeWidth="16"
          />
          {total > 0 &&
            parts.map((p) => {
              const length = (p.value / total) * circumference;
              const segment = (
                <circle
                  key={p.key}
                  cx="84"
                  cy="84"
                  r={radius}
                  fill="none"
                  stroke={p.color}
                  strokeWidth={hovered === p.key ? 20 : 16}
                  strokeDasharray={`${Math.max(length - gap, 0)} ${circumference}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 84 84)"
                  onMouseEnter={() => setHovered(p.key)}
                  onMouseLeave={() => setHovered(null)}
                  style={{ transition: 'stroke-width 120ms ease' }}
                />
              );
              offset += length;
              return p.value > 0 ? segment : null;
            })}
        </svg>
        <div className={styles.donutCenter}>
          <b>{inProgress ? inProgress.value : center}</b>
          <span>{inProgress ? inProgress.label : centerSub}</span>
        </div>
      </div>
      <ul className={styles.legend}>
        {parts.map((p) => (
          <li
            key={p.key}
            onMouseEnter={() => setHovered(p.key)}
            onMouseLeave={() => setHovered(null)}
            data-active={hovered === p.key || undefined}
          >
            <i style={{ background: p.color }} />
            <span>{p.label}</span>
            <b>{p.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── Breakdown bar (pickup time, sites) ──────────────────────────── */

export function Breakdown({ parts }: { parts: Part[] }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return <div className={styles.breakdownEmpty} />;
  return (
    <div
      className={styles.breakdown}
      role="img"
      aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}
    >
      {parts
        .filter((p) => p.value > 0)
        .map((p) => (
          <span
            key={p.key}
            title={`${p.label} : ${p.value}`}
            style={{ flexGrow: p.value, background: p.color }}
          />
        ))}
    </div>
  );
}

/* ── Histogram (volume received per day, one or several series) ─────────────── */

export interface Series {
  key: string;
  label: string;
  color: string;
  /** Color of the bars that are not highlighted (single series). */
  softColor?: string;
}

export function Histogram({
  days,
  series,
  value,
  highlight = false,
}: {
  days: string[];
  series: Series[];
  value: (day: number, series: string) => number;
  /** Single series: the peak and today are colored and labeled, the other days stay discreet. */
  highlight?: boolean;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const totals = days.map((_, i) => series.reduce((s, series) => s + value(i, series.key), 0));
  const maxBar = Math.max(...days.flatMap((_, i) => series.map((s) => value(i, s.key))), 0);
  const top = niceCeiling(maxBar);
  const ticks = [0, top / 4, top / 2, (top * 3) / 4, top];
  const indexPic = totals.indexOf(Math.max(...totals));
  const highlighted = new Set(highlight && maxBar > 0 ? [indexPic, days.length - 1] : []);
  // A date under the axis every ~7 days, plus the last one.
  const labelStep = Math.ceil(days.length / 5);

  return (
    <div className={styles.histogram} onMouseLeave={() => setHovered(null)}>
      <div className={styles.histoArea}>
        {ticks.map((g) => (
          <div key={g} className={styles.histoTick} style={{ bottom: `${(g / top) * 100}%` }}>
            <span>{g}</span>
          </div>
        ))}
        <div className={styles.histoColumns}>
          {days.map((day, i) => (
            <div
              key={day}
              className={styles.histoColumn}
              data-hover={hovered === i || undefined}
              onMouseEnter={() => setHovered(i)}
            >
              {series.map((s) => {
                const v = value(i, s.key);
                const color =
                  highlight && !highlighted.has(i) && hovered !== i
                    ? (s.softColor ?? s.color)
                    : s.color;
                return (
                  <div key={s.key} className={styles.histoStack}>
                    {highlighted.has(i) && v > 0 && <span className={styles.histoLabel}>{v}</span>}
                    <span
                      className={styles.histoBar}
                      data-empty={v === 0 || undefined}
                      style={{
                        height: v ? `${(v / top) * 100}%` : undefined,
                        background: v ? color : undefined,
                      }}
                    />
                  </div>
                );
              })}
              {hovered === i && (
                <div className={styles.bubble} data-side={i > days.length / 2 ? 'left' : 'right'}>
                  <b>{shortDay(day)}</b>
                  {series.length > 1 ? (
                    <>
                      {series.map((s) => (
                        <span key={s.key}>
                          <i style={{ background: s.color }} /> {s.label} <b>{value(i, s.key)}</b>
                        </span>
                      ))}
                      <span>
                        Total <b>{totals[i]}</b>
                      </span>
                    </>
                  ) : (
                    <span>
                      <b>{totals[i]}</b> courrier{totals[i] > 1 ? 's' : ''} reçu
                      {totals[i] > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className={styles.histoAxis}>
        {days.map((day, i) => (
          <span key={day}>
            {i === days.length - 1 || (i % labelStep === 0 && days.length - 1 - i >= labelStep / 2)
              ? shortDay(day)
              : ''}
          </span>
        ))}
      </div>
      {/* Table view: the same figures, readable without the chart. */}
      <details className={styles.tableView}>
        <summary>Voir les chiffres</summary>
        <table>
          <thead>
            <tr>
              <th>Jour</th>
              {series.length > 1 && series.map((s) => <th key={s.key}>{s.label}</th>)}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day, i) => (
              <tr key={day}>
                <td>{shortDay(day)}</td>
                {series.length > 1 && series.map((s) => <td key={s.key}>{value(i, s.key)}</td>)}
                <td>{totals[i]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
