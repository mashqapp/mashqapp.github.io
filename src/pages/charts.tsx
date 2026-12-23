// The few chart pieces Mashq needs. One series each, drawn in the student's ink; text always says the number too.
import { useEffect, useRef, useState } from 'preact/hooks';
import type { GroupScore, HistoryPoint } from '../lib/stats';
import { percent } from '../lib/stats';
import { t } from '../strings';
import { fmtDate, go } from '../ui';

/** One row per subject or topic: name, score, bar. */
export function ScoreBars({ groups, unnamed, note }: { groups: GroupScore[]; unnamed: string; note?: (g: GroupScore) => string | null }) {
  return (
    <ul class="bars">
      {groups.map((g, i) => {
        const pct = percent(g.correct, g.total);
        const extra = note?.(g);
        return (
          <li key={i}>
            <div class="bar-head">
              <span dir="auto">{g.name ?? unnamed}</span>
              <span class="bar-value">{t.insights.score(g.correct, g.total, pct)}</span>
            </div>
            <div class="bar" aria-hidden="true">
              <div style={{ width: pct + '%' }} />
            </div>
            {extra && <span class="muted small">{extra}</span>}
          </li>
        );
      })}
    </ul>
  );
}

const SHOWN = 15;
const H = 132;
const PAD = { left: 34, right: 44, top: 12, bottom: 10 };

/** Score per attempt. Each point opens that attempt; the list under it holds every value. */
export function Trend({ points, current }: { points: HistoryPoint[]; current: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [over, setOver] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current!;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const shown = points.slice(-SHOWN);
  const x = (i: number) => PAD.left + (i * (width - PAD.left - PAD.right)) / Math.max(1, shown.length - 1);
  const y = (pct: number) => PAD.top + ((100 - pct) * (H - PAD.top - PAD.bottom)) / 100;
  const last = shown[shown.length - 1];
  const tip = over === null ? null : shown[over];
  const step = shown.length > 1 ? x(1) - x(0) : 44;

  return (
    <div class="trend" ref={box}>
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label={t.insights.trendAria(shown.length)}>
          {[0, 50, 100].map(v => (
            <g key={v}>
              <line class="grid" x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} />
              <text class="tick" x={PAD.left - 8} y={y(v)} dy="0.35em" text-anchor="end">
                {v}
              </text>
            </g>
          ))}
          <polyline class="line" points={shown.map((p, i) => `${x(i)},${y(p.pct)}`).join(' ')} />
          {shown.map((p, i) => (
            <circle key={p.id} class={'dot' + (p.id === current ? ' now' : '')} cx={x(i)} cy={y(p.pct)} r={p.id === current ? 6 : 4} />
          ))}
          <text class="end" x={x(shown.length - 1) + 10} y={y(last.pct)} dy="0.35em">
            {last.pct}%
          </text>
          {shown.map((p, i) => (
            <rect
              key={p.id}
              class="hit"
              x={x(i) - Math.min(step, 44) / 2}
              y={0}
              width={Math.min(step, 44)}
              height={H}
              onPointerEnter={() => setOver(i)}
              onPointerLeave={() => setOver(null)}
              onClick={() => p.id !== current && go('result', p.id)}
            />
          ))}
        </svg>
      )}
      {tip && (
        <div class="tip" aria-hidden="true" style={{ left: Math.min(Math.max(x(over!), 80), width - 80) + 'px' }}>
          <b>{tip.pct}%</b> {t.insights.attempt(tip.attempt)} · {fmtDate(tip.when)}
        </div>
      )}
    </div>
  );
}
