/**
 * **A gradient's text, edited by token.** What the author typed is the truth: it is cut into spans, and an edit writes only the ones it is
 * about. So a hint, px, `var()`, `in oklch`, a corner, a comment and other layers come through as they were. Nothing here touches a page.
 */
type Span = { from: number; to: number };
/** A gradient's function, without `repeating-` and `-gradient`. */
export type Kind = 'linear' | 'radial' | 'conic';
/** One entry of a gradient's list: a color with its places, or a hint. */
export type Item = Span & {
  /** Null for a hint. */
  color: Span | null;
  /** None where the engine spaces it, two for a band. */
  places: Span[];
  /** A `var()` alone could be a color, a hint or the direction: nothing is written beside it. */
  locked: boolean;
};
/** A gradient's text, read: where each part stands in it. */
export type Gradient = { text: string; kind: Kind; repeating: boolean; name: Span; line: Span | null; items: Item[] };
/** A part of the first argument, by the word it starts with; '' is an angle, a shape or a size. */
type Clause = '' | 'to' | 'from' | 'at' | 'in';
/** The text after a stop was moved or added, and the stop's place in the list. */
export type Moved = { text: string; index: number };

const NUMBER = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%|[a-z]*)$/i;
const MATH = /^(?:calc|min|max|clamp|round|mod|rem|abs|sign)\(/i;
const LINE = /^(?:in|to|at|from|circle|ellipse|(?:closest|farthest)-(?:side|corner))$/i;
const NAME = /^(repeating-)?(linear|radial|conic)-gradient\(/i;
const TURN: Record<string, number> = { deg: 360, grad: 400, rad: 2 * Math.PI, turn: 1 };

/** The pieces between commas, or between spaces and comments, that are in no parentheses. Null where the text does not close what it opens. */
const pieces = (text: string, from: number, to: number, commas: boolean): Span[] | null => {
  const out: Span[] = [];
  let depth = 0;
  let start = -1;
  let end = from;
  const cut = (): void => {
    if (commas || start >= 0) out.push(start < 0 ? { from: end, to: end } : { from: start, to: end });
    start = -1;
  };
  for (let at = from; at < to; ) {
    const char = text[at] as string;
    let next = at + 1;
    if (char === '/' && text[next] === '*') {
      next = text.indexOf('*/', next + 1) + 2;
      if (next < 2 || next > to) return null;
      if (depth === 0 && !commas) cut();
      at = next;
      continue;
    }
    if (depth === 0 && (commas ? char === ',' : /\s/.test(char))) {
      cut();
      end = at = next;
      continue;
    }
    if (char === '\\') next++;
    else if (char === '"' || char === "'") {
      while (next < to && text[next] !== char) next += text[next] === '\\' ? 2 : 1;
      if (next++ >= to) return null;
    } else if (char === '(') depth++;
    else if (char === ')' && --depth < 0) return null;
    if (!/\s/.test(char)) {
      if (start < 0) start = at;
      end = next;
    }
    at = next;
  }
  if (depth !== 0) return null;
  cut();
  return out;
};

/** Whether it can take one token's place: "10%, blue" would be more than was asked for. */
export const isToken = (text: string): boolean => [true, false].every((commas) => pieces(text, 0, text.length, commas)?.length === 1) && text.trim() !== '';

export const slice = ({ text }: Gradient, { from, to }: Span): string => text.slice(from, to);
const isPlace = (word: string): boolean => NUMBER.test(word) || MATH.test(word);

/** The first gradient in the text, on any layer. Null where there is none, or it is not one that can be read. */
export const read = (text: string): Gradient | null => {
  for (const layer of pieces(text, 0, text.length, true) ?? [])
    for (const word of pieces(text, layer.from, layer.to, false) ?? []) {
      const found = NAME.exec(text.slice(word.from, word.to));
      if (found === null || text[word.to - 1] !== ')') continue;
      const open = word.from + found[0].length;
      const args = pieces(text, open, word.to - 1, true);
      if (args === null) return null;
      let line: Span | null = null;
      const items: Item[] = [];
      for (const arg of args) {
        const words = pieces(text, arg.from, arg.to, false) as Span[];
        const texts = words.map(({ from, to }) => text.slice(from, to));
        if (words.length === 0) return null;
        /** No color in it: a hint cannot be first. */
        if (arg === args[0] && (texts.some((each) => LINE.test(each)) || texts.every(isPlace))) {
          line = arg;
          continue;
        }
        const colors = words.filter((_, i) => !isPlace(texts[i] as string));
        const places = words.filter((_, i) => isPlace(texts[i] as string));
        if (colors.length > 1 || places.length > 2 || (colors.length === 0 && places.length !== 1)) return null;
        items.push({ ...arg, color: colors[0] ?? null, places, locked: places.length === 0 && /^var\(/i.test(texts[0] as string) });
      }
      const stops = items.filter(({ color }) => color !== null);
      if (stops.length < 2 || items.some(({ color }, i) => color === null && (!items[i - 1]?.color || !items[i + 1]?.color))) return null;
      return { text, kind: (found[2] as string).toLowerCase() as Kind, repeating: found[1] !== undefined, name: { from: word.from, to: open - 1 }, line, items };
    }
  return null;
};

/** The text with each span replaced; a span of no length is written into. */
const write = (text: string, edits: [Span, string][]): string =>
  [...edits].sort(([a], [b]) => b.from - a.from || b.to - a.to).reduce((now, [{ from, to }, by]) => now.slice(0, from) + by + now.slice(to), text);
const after = ({ to }: Span): Span => ({ from: to, to });
/** Our own texts are read again between two edits. They are gradients. */
const again = (text: string): Gradient => read(text) as Gradient;

/** Where a token lies along the line, 0 to 1. Null for what only the engine can tell: a length, a `calc()`. */
const fraction = (kind: Kind, token: string): number | null => {
  const [, number, unit] = NUMBER.exec(token) ?? [];
  if (number === undefined) return null;
  const value = Number(number);
  if (unit === '%') return value / 100;
  if (unit === '') return value === 0 ? 0 : null;
  const turn = kind === 'conic' ? TURN[(unit as string).toLowerCase()] : undefined;
  return turn === undefined ? null : value / turn;
};
/** At most `digits` after the point, and never an exponent or "-0". */
const short = (value: number, digits: number): string => String(Number(value.toFixed(digits)) + 0);
const percent = (value: number): string => `${short(value * 100, 1)}%`;
/** The fraction as a token, in the unit the old one had. */
const token = (kind: Kind, value: number, was: string): string => {
  const unit = NUMBER.exec(was)?.[2] ?? '';
  const turn = kind === 'conic' ? TURN[unit.toLowerCase()] : undefined;
  return turn === undefined ? percent(value) : `${short(value * turn, turn > 10 ? 1 : 3)}${unit}`;
};

/** Where each item lies as it is painted, 0 to 1: the missing ones spaced, and none before the one that comes first. Two for a band, null where it cannot be told. */
export const positions = (g: Gradient): (number | null)[][] => {
  const out: (number | null | undefined)[][] = g.items.map(({ places, locked }) =>
    places.length > 0 ? places.map((place) => fraction(g.kind, slice(g, place))) : [locked ? null : undefined],
  );
  const first = out[0] as (number | null | undefined)[];
  const last = out.at(-1) as (number | null | undefined)[];
  if (first[0] === undefined) first[0] = 0;
  if (last[0] === undefined) last[0] = 1;
  let most = -Infinity;
  for (const each of out)
    each.forEach((value, k) => {
      if (typeof value === 'number') each[k] = most = Math.max(most, value);
    });
  for (let i = 1; i < out.length; i++) {
    if ((out[i] as unknown[])[0] !== undefined) continue;
    let to = i;
    while ((out[to] as unknown[])[0] === undefined) to++;
    const a = (out[i - 1] as (number | null)[]).at(-1) as number | null;
    const b = (out[to] as (number | null)[])[0] as number | null;
    for (let k = i; k < to; k++) (out[k] as unknown[])[0] = a === null || b === null ? null : a + ((b - a) * (k - i + 1)) / (to - i + 1);
  }
  return out as (number | null)[][];
};

/** A new token for an item's place `k`, or its first. Null where nothing may be written there. */
export const setPlace = (g: Gradient, index: number, k: number, value: string): string | null => {
  const { places, color, locked } = g.items[index] as Item;
  if (locked) return null;
  return write(g.text, [places[k] === undefined ? [after(color as Span), ` ${value}`] : [places[k], value]]);
};
export const setColor = (g: Gradient, index: number, value: string): string => write(g.text, [[(g.items[index] as Item).color as Span, value]]);

/** The places that are missing between the ends, written, so one that comes or goes moves none of them. */
const spaced = (g: Gradient, ends: boolean): Gradient => {
  const at = positions(g);
  const edits: [Span, string][] = [];
  g.items.forEach(({ places, color, locked }, i) => {
    const value = (at[i] as (number | null)[])[0];
    if (places.length === 0 && !locked && typeof value === 'number' && (ends || (i > 0 && i < g.items.length - 1))) edits.push([after(color as Span), ` ${percent(value)}`]);
  });
  return edits.length === 0 ? g : again(write(g.text, edits));
};

/**
 * An item's place moved to `to`, 0 to 1. A stop that passes another changes places with it in the text, or the engine would push it along.
 * Hints stay where they are between the stops.
 */
export const move = (was: Gradient, index: number, k: number, to: number): Moved | null => {
  const { places, color, locked } = was.items[index] as Item;
  if (locked || (places[k] !== undefined && fraction(was.kind, slice(was, places[k])) === null)) return null;
  const one = (g: Gradient): string => setPlace(g, index, k, token(g.kind, to, places[k] === undefined ? '' : slice(was, places[k]))) as string;
  const stops = was.items.flatMap((item, i) => (item.color === null ? [] : [i]));
  const at = positions(was);
  if (color === null || places.length > 1 || stops.some((i) => (at[i] as (number | null)[]).includes(null))) return { text: one(was), index };
  const others = stops.filter((i) => i !== index);
  const own = stops.indexOf(index);
  let slot = own;
  while (slot > 0 && ((at[others[slot - 1] as number] as number[]).at(-1) as number) > to) slot--;
  while (slot < others.length && ((at[others[slot] as number] as number[])[0] as number) < to) slot++;
  if (slot === own) return { text: one(was), index };
  const g = again(one(spaced(was, true)));
  others.splice(slot, 0, index);
  return { text: write(g.text, stops.map((i, n) => [g.items[i] as Item, slice(g, g.items[others[n] as number] as Item)])), index: stops[slot] as number };
};

/** Null at the last two stops. A hint that is left with no stop on a side goes too. */
export const remove = (was: Gradient, index: number): string | null => {
  const stop = (was.items[index] as Item).color !== null;
  if (stop && was.items.filter(({ color }) => color !== null).length < 3) return null;
  /** A hint too: the engine counts it where it spaces the stops. */
  const g = spaced(was, false);
  const kept = g.items.flatMap((_, i) => (i === index ? [] : [i]));
  const isHint = (i: number | undefined): boolean => i === undefined || (g.items[i] as Item).color === null;
  const stay = kept.filter((i, n) => !isHint(i) || (!isHint(kept[n - 1]) && !isHint(kept[n + 1])));
  const edits = g.items.flatMap((item, i): [Span, string][] => {
    /** One edit for those that go together. */
    if (stay.includes(i) || (i > 0 && !stay.includes(i - 1))) return [];
    const next = stay.find((each) => each > i) ?? g.items.length;
    const before = g.items[i - 1] ?? g.line;
    return [[before === null ? { from: item.from, to: (g.items[next] as Item).from } : { from: before.to, to: (g.items[next - 1] as Item).to }, '']];
  });
  return write(g.text, edits);
};

/** A stop of `color` at `to`, 0 to 1. */
export const insert = (was: Gradient, to: number, color: string): Moved => {
  /** In the middle of a band it parts it: before or after it an edge of the band would move. */
  const band = positions(was).findIndex(([a, b]) => typeof a === 'number' && typeof b === 'number' && a < to && to < b);
  if (band >= 0) {
    const item = was.items[band] as Item;
    const [own, a, b] = [item.color as Span, ...item.places].map((each) => slice(was, each));
    return { text: write(was.text, [[item, `${own} ${a}, ${color} ${percent(to)}, ${own} ${b}`]]), index: band + 1 };
  }
  /** The last that lies at or before it. */
  const place = (g: Gradient): number => positions(g).reduce((found, each, i) => (typeof each.at(-1) === 'number' && (each.at(-1) as number) <= to ? i : found), -1);
  const g = spaced(was, place(was) === was.items.length - 1);
  const index = place(g);
  const text = `${color} ${percent(to)}`;
  if (index >= 0) return { text: write(g.text, [[after(g.items[index] as Item), `, ${text}`]]), index: index + 1 };
  const { from } = g.items[0] as Item;
  return { text: write(g.text, [[{ from, to: from }, `${text}, `]]), index: 0 };
};

/** The two colors around `to`, and how far it is from the first to the second, 0 to 1. */
export const around = (g: Gradient, to: number): [string, string, number] => {
  const at = positions(g);
  let left: [string, number] | null = null;
  for (const [i, item] of g.items.entries()) {
    if (item.color === null) continue;
    const color = slice(g, item.color);
    for (const value of at[i] as (number | null)[]) {
      if (value === null) continue;
      if (value > to) return left === null ? [color, color, 0] : [left[0], color, (to - left[1]) / (value - left[1])];
      left = [color, value];
    }
  }
  const only = left?.[0] ?? slice(g, (g.items[0] as Item).color as Span);
  return [only, only, 0];
};
/** The middle of the widest stretch between two stops. */
export const widest = (g: Gradient): number => {
  const all = positions(g).flatMap((each, i) => (g.items[i]?.color === null ? [] : each.filter((value) => value !== null)));
  let best = 0.5;
  let width = 0;
  all.forEach((value, i) => {
    const before = all[i - 1];
    if (before === undefined || value - before <= width) return;
    width = value - before;
    best = (before + value) / 2;
  });
  return best;
};

const clauses = (g: Gradient): Map<Clause, Span> => {
  const out = new Map<Clause, Span>();
  if (g.line === null) return out;
  let key: Clause = '';
  const words = pieces(g.text, g.line.from, g.line.to, false) as Span[];
  const names = words.map((word) => slice(g, word).toLowerCase());
  /** Where an `in` ends: its space, and "longer hue" or the like. An angle or a shape can come after it. */
  let end = -1;
  words.forEach((word, i) => {
    const name = names[i] as string;
    if (name === 'to' || name === 'from' || name === 'at' || name === 'in') key = name;
    else if (i === end) key = '';
    if (name === 'in') end = i + (names[i + 3] === 'hue' ? 4 : 2);
    out.set(key, { from: out.get(key)?.from ?? word.from, to: word.to });
  });
  return out;
};
export const clause = (g: Gradient, key: Clause): string | null => {
  const span = clauses(g).get(key);
  return span === undefined ? null : slice(g, span);
};
/** The clause as given, its own word in it; '' takes it off. An angle takes the place of a `to`. */
export const setClause = (g: Gradient, key: Clause, value: string): string => {
  const all = clauses(g);
  const span = all.get(key) ?? (key === '' ? all.get('to') : undefined);
  const { from } = g.items[0] as Item;
  if (g.line === null) return value === '' ? g.text : write(g.text, [[{ from, to: from }, `${value}, `]]);
  if (value === '' && span !== undefined && all.size === 1) return write(g.text, [[{ from: g.line.from, to: from }, '']]);
  if (span !== undefined) {
    if (value !== '') return write(g.text, [[span, value]]);
    /** With the space on one side of it. */
    const last = span.to === g.line.to;
    const rest = g.text.slice(last ? g.line.from : span.to, last ? span.from : g.line.to);
    const space = (last ? /\s*$/ : /^\s*/).exec(rest)?.[0].length ?? 0;
    return write(g.text, [[last ? { from: span.from - space, to: span.to } : { from: span.from, to: span.to + space }, '']]);
  }
  if (value === '') return g.text;
  /** `at` comes after the shape or `from`, `in` at the end, the others first. */
  const before = key === 'in' ? g.line : key === 'at' ? (all.get('from') ?? all.get('')) : undefined;
  return write(g.text, [before === undefined ? [{ from: g.line.from, to: g.line.from }, `${value} `] : [after(before), ` ${value}`]]);
};

/** Another function of the same stops. What the new one has no word for is left out; angles of a conic become percent. */
export const setKind = (was: Gradient, kind: Kind, repeating: boolean): string => {
  let g = was;
  if (kind !== g.kind) {
    for (const key of ['', 'to', 'from', 'at'] as const) if (key !== 'at' || kind === 'linear') g = again(setClause(g, key, ''));
    const edits = g.items.flatMap(({ places }) =>
      places.flatMap((place): [Span, string][] => {
        const value = fraction(g.kind, slice(g, place));
        return value === null || /[%0]$/.test(slice(g, place)) ? [] : [[place, percent(value)]];
      }),
    );
    g = again(write(g.text, edits));
  }
  return write(g.text, [[g.name, `${repeating ? 'repeating-' : ''}${kind}-gradient`]]);
};

/** The stops along a straight bar, as the engine paints them, whatever the gradient's kind. */
export const along = (g: Gradient): string => {
  const items = g.items.map((item) => {
    const edits = item.places.flatMap((place): [Span, string][] => {
      const value = fraction(g.kind, slice(g, place));
      return value === null ? [] : [[{ from: place.from - item.from, to: place.to - item.from }, `${value * 100}%`]];
    });
    return write(slice(g, item), edits);
  });
  return `${g.repeating ? 'repeating-' : ''}linear-gradient(${['to right', clause(g, 'in') ?? ''].join(' ').trim()}, ${items.join(', ')})`;
};

const DRAWN =
  /^(?:(?:repeating-)?(?:linear|radial|conic)-gradient|rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark|device-cmyk|calc|min|max|clamp|round|mod|rem|abs|sign|)$/i;
/**
 * Whether the text may be drawn: gradients and colors alone. A `url()` would fetch from the reader's browser, and a `var()` can hold one, so a
 * function that is not known is not drawn, and neither is a text with an escape, which can spell one.
 */
export const drawable = (text: string): boolean => !text.includes('\\') && [...text.matchAll(/([^\s(),/*+]*)\(/g)].every(([, name]) => DRAWN.test(name as string));
