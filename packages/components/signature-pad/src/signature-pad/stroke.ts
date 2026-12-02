/** One reading of the pointer, in the pad's own units, with the event's time in ms and its pressure. */
export type Point = { readonly x: number; readonly y: number; readonly t: number; readonly p: number };

/** The pad's units: every signature is drawn in this box, whatever size the pad has on a screen. */
export const WIDTH = 1000;
export const HEIGHT = 400;

/** What a value may hold: path letters of `outline` and numbers. Anything else, from a script or a restored form, is no signature. */
const SAFE = /^[MLQAZ\d .-]*$/;

/** The strokes of a value, each a path's data; none when it holds anything a stroke is not made of. */
export const strokesIn = (value: unknown): string[] => (typeof value === 'string' && SAFE.test(value) ? value.split(/(?=M)/).map((each) => each.trim()).filter((each) => each !== '') : []);

const n = (value: number): string => String(Math.round(value * 10) / 10);

/** Half the width at each point: by pressure where the pen gives any, else by speed (slow is wide), eased so it never jumps. */
const radii = (points: readonly Point[], half: number, thinning: number): number[] => {
  let low = Infinity;
  let high = -Infinity;
  for (const { p } of points) {
    low = Math.min(low, p);
    high = Math.max(high, p);
  }
  /** A mouse says 0.5 at every point. */
  const pressed = high - low > 0.02;
  let eased = pressed ? points[0].p : 0.5;
  return points.map((point, i) => {
    const before = points[Math.max(0, i - 1)];
    const speed = Math.hypot(point.x - before.x, point.y - before.y) / Math.max(1, point.t - before.t);
    eased += ((pressed ? point.p : i === 0 ? 0.5 : 1 / (1 + speed)) - eased) * 0.3;
    return Math.max(0.1, half * (1 + thinning * (1.2 * eased - 0.6)));
  });
};

/**
 * One stroke as the data of one filled path: along one side of the points, round the end, back along the other. `width` is the
 * pen's, and `thinning` how much pressure or speed changes it. A single point is a dot.
 */
export const outline = (points: readonly Point[], width: number, thinning: number): string => {
  if (points.length === 0) return '';
  const wide = radii(points, width / 2, thinning);
  const last = points.length - 1;
  const [{ x, y }] = points;
  const r = wide[0];
  if (points.every((point) => point.x === x && point.y === y)) return `M${n(x - r)} ${n(y)}A${n(r)} ${n(r)} 0 1 0 ${n(x + r)} ${n(y)}A${n(r)} ${n(r)} 0 1 0 ${n(x - r)} ${n(y)}Z`;
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  let [nx, ny] = [0, 0];
  points.forEach((point, i) => {
    const before = points[Math.max(0, i - 1)];
    const after = points[Math.min(last, i + 1)];
    const [dx, dy] = [after.x - before.x, after.y - before.y];
    const length = Math.hypot(dx, dy);
    /** Turned straight back: the direction it had. */
    if (length > 0) [nx, ny] = [-dy / length, dx / length];
    left.push([point.x + nx * wide[i], point.y + ny * wide[i]]);
    right.push([point.x - nx * wide[i], point.y - ny * wide[i]]);
  });
  /** A curve through the middles, each point its control: smooth, with no point left out. */
  const side = (at: readonly [number, number][]): string => {
    let out = '';
    for (let i = 1; i < at.length - 1; i++) out += `Q${n(at[i][0])} ${n(at[i][1])} ${n((at[i][0] + at[i + 1][0]) / 2)} ${n((at[i][1] + at[i + 1][1]) / 2)}`;
    return `${out}L${n(at[at.length - 1][0])} ${n(at[at.length - 1][1])}`;
  };
  const cap = (radius: number, to: readonly [number, number]): string => `A${n(radius)} ${n(radius)} 0 0 0 ${n(to[0])} ${n(to[1])}`;
  return `M${n(left[0][0])} ${n(left[0][1])}${side(left)}${cap(wide[last], right[last])}${side([...right].reverse())}${cap(r, left[0])}Z`;
};
