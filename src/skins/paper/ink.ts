// The shapes the pen makes. Worked out from the question, so a reload draws exactly the same ink. Pure.

/** Radius of a printed bubble in its drawing, which is 32 units wide with its centre at 0,0. */
export const RING = 11;

/** Small repeatable random numbers (mulberry32). */
function random(seed: number) {
  let a = (seed * 0x9e3779b1) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const f = (n: number) => +n.toFixed(2);

/** A filled bubble: solid, a little uneven, and always covering the printed letter. */
export function inkPath(qi: number, i: number): string {
  const next = random(qi * 7 + i + 1);
  const n = 11;
  const turn = next() * Math.PI;
  const pts = Array.from({ length: n }, (_, k) => {
    const r = RING * (0.95 + next() * 0.17);
    const a = turn + (k / n) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const mid = (k: number) => [0, 1].map(d => f((pts[k % n][d] + pts[(k + 1) % n][d]) / 2)).join(' ');
  return `M${mid(n - 1)}` + pts.map((p, k) => `Q${f(p[0])} ${f(p[1])} ${mid(k)}`).join('') + 'Z';
}

/** The pen going round while the bubble is held: a spiral from the middle outwards. */
export const SPIRAL = (() => {
  const steps = 48;
  const at = (k: number) => {
    const a = (k / steps) * Math.PI * 2 * 3;
    const r = (k / steps) * (RING - 2);
    return `${f(Math.cos(a) * r)} ${f(Math.sin(a) * r)}`;
  };
  return 'M' + Array.from({ length: steps + 1 }, (_, k) => at(k)).join('L');
})();
