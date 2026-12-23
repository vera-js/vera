/**
 * **The lean host's compiler: one `data-vd-motion` value to an element's two states.** Pure: it reads its arguments
 * and nothing else, and says what it refused through `problem`, so the host decides where a problem goes.
 *
 * The grammar is the ruled one (object semantics inside `{ }`, text values quoted, a bare word a preset name) cut to
 * what a play-once page carries: `keyframes`, `play`, `ease`, `run-once`, `will-change`, `when`, `perspective` and,
 * with their modules wired, presets, springs and stagger. Scroll and pointer input belongs to their drivers and is
 * refused by name rather than read as something else.
 *
 * **The vocabulary table stays and unknown keys pass through as real CSS.** No `CSS.supports` on this path: a server
 * renderer has no browser to ask, so a support check would make it disagree with the client about which properties
 * exist, and a declaration an engine cannot use is inert there anyway. What a pass-through key may NOT do is fetch:
 * `refusesUrl` runs on the authored value here and on the serialized value where the rule is written.
 */
import { refusesUrl } from '@verajs/shared-utils';
import type { MotionCompiled, MotionDeclaration, MotionDriver, MotionHostOptions, MotionKernelSeams, MotionLoop, MotionVocabulary } from '../types.js';

declare const __DEV__: boolean;

/** The easing of an element that names none: a firm ease-out, as the engine's own default. */
export const DEFAULT_EASE = 'cubic-bezier(0.33, 1, 0.68, 1)';

/** A refusal, as the host reports it: the code and the words that fill its sentence. */
type Problem = (code: string, args: readonly string[]) => void;

/**
 * `text` cut at top-level `by` (commas inside brackets or quotes are a value's own), or null when a bracket or quote
 * it opens does not close, in order. One scanner answers both questions: `cut(text, '')` cuts nothing and is the
 * balance check alone.
 */
const cut = (text: string, by: string): string[] | null => {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') {
      if (--depth < 0) return null;
    } else if (c === by && depth === 0) {
      out.push(text.slice(start, i));
      start = i + 1;
    }
  }
  out.push(text.slice(start));
  return depth || quote ? null : out;
};

/** `text` without one pair of matching outer quotes. */
export const unquote = (text: string): string => {
  const t = text.trim();
  return (t[0] === '"' || t[0] === "'") && t[t.length - 1] === t[0] ? t.slice(1, -1) : t;
};

/**
 * An object's keys to their raw values, or null when a key appears twice (which half was meant cannot be known) or
 * the body does not balance.
 * Null-prototype, so a key named `__proto__` or `constructor` is a key like any other and never reaches a prototype.
 */
export const object = (raw: string): Record<string, string> | null => {
  const pairs = cut(raw.trim().replace(/^\{/, '').replace(/\}$/, ''), ',');
  if (!pairs) return null;
  const out: Record<string, string> = Object.create(null);
  for (const pair of pairs) {
    const at = pair.indexOf(':');
    if (at < 0) continue;
    const key = unquote(pair.slice(0, at));
    if (key in out) return null;
    out[key] = pair.slice(at + 1).trim();
  }
  return out;
};

/** A CSS `<number>` and nothing else: `0.6` and `.6`, never `0.6s`, `0x1` or `Infinity`. */
const CSS_NUMBER = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const strictNumber = (text: string): number | null => {
  const t = text.trim();
  return CSS_NUMBER.test(t) ? +t : null;
};

/** The leading number of a value (`40px` → 40), for shaping a multi-stop curve. */
export const num = (text: string): number | null => {
  const m = /^\s*(-?[\d.]+)/.exec(text);
  return m ? +m[1]! : null;
};

/** One keyframe stop. */
type Stop = { at: number; value: string };

/**
 * A keyframe list's stops: all positioned (`'0% 0, 100% 1'`) or all bare (`'0, 1'`, spread evenly), at least two.
 * Null, with the reason, otherwise.
 */
const stops = (raw: string, key: string, problem: Problem): Stop[] | null => {
  const parts = (cut(unquote(raw), ',') ?? []).map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) {
    if (__DEV__) problem('motion-parse-failed', [`${key} needs a start and an end, as '0, 1'`]);
    return null;
  }
  const positioned = parts.map((p) => /^(-?[\d.]+)%\s+(.+)$/.exec(p));
  if (positioned.every(Boolean)) {
    const frames = positioned.map((m) => ({ at: +m![1]!, value: m![2]!.trim() })).sort((a, b) => a.at - b.at);
    /** Named as classic names them; the stops still play, in both builds alike (a position past 100% is clamped). */
    if (__DEV__) {
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i]!;
        if (f.at < 0 || f.at > 100) problem('motion-bad-position', [key, `${f.at}% ${f.value}`, '0', '100']);
        else if (i && f.at === frames[i - 1]!.at) problem('motion-duplicate-position', [key, `${f.at}%`]);
      }
    }
    return frames;
  }
  if (positioned.every((m) => !m)) {
    const last = parts.length - 1;
    return parts.map((value, i) => ({ at: (i * 100) / last, value }));
  }
  if (__DEV__) problem('motion-parse-failed', [`${key} mixes positioned stops with bare ones`]);
  return null;
};

/** The emission rounding shared with the server renderer: three decimals. */
const format = (value: number): string => String(Math.round(value * 1000) / 1000);

/**
 * **A multi-stop list as a `linear()` timing function** over the first and last values, so a transition, which
 * knows only two states, passes through every stop. Null when the ends are equal (no progress to map onto).
 */
const linearFor = (frames: readonly Stop[]): string | null => {
  const value = (f: Stop): number => /*@__NOINLINE__*/ num(f.value) ?? 0;
  const v0 = value(frames[0]!);
  const vN = value(frames[frames.length - 1]!);
  if (v0 === vN) return null;
  const points = frames.map((f) => `${format((value(f) - v0) / (vN - v0))} ${format(f.at)}%`);
  if (frames[0]!.at > 0) points.unshift('0 0%');
  if (frames[frames.length - 1]!.at < 100) points.push('1 100%');
  return `linear(${points.join(', ')})`;
};

/** A property the table names: the CSS property it writes, the function wrapping it, and the unit a bare number takes. */
type Def = { readonly css: string; readonly fn?: string; readonly unit?: string };

/**
 * **The vocabulary table**: the keys that are not CSS properties of their own. The order here is the order members
 * of one CSS property compose in (`transform: translateY(…) scale(…)`), so authored order never changes the result.
 * Built by rule (a transform function is the key in camel case; `translate` takes px, `rotate`/`skew` deg, `scale`
 * none), not listed: 41 B gz less on the play-once page than the literal table, the same 22 rows.
 */
const PROPS: Record<string, Def> = Object.create(null);
for (const k of ['translate-x', 'translate-y', 'translate-z', 'rotate', 'rotate-x', 'rotate-y', 'scale', 'scale-x', 'scale-y', 'skew-x', 'skew-y']) {
  PROPS[k] = { css: 'transform', fn: k.replace(/-(.)/, (_, x: string) => x.toUpperCase()), unit: k[0] === 't' ? 'px' : k[1] === 'c' ? '' : 'deg' };
}
for (const k of ['opacity', 'blur', 'brightness', 'contrast', 'saturate', 'grayscale']) PROPS[k] = { css: 'filter', fn: k, unit: k === 'blur' ? 'px' : '' };
for (const k of ['', '-top-left', '-top-right', '-bottom-left', '-bottom-right']) PROPS['radius' + k] = { css: `border${k}-radius`, unit: 'px' };
const ORDER = Object.keys(PROPS);

/** What may hold a bracket or a quote as text, whole: an escape, a string, a comment. */
const CLOSED = /\\[^]|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|\/\*[^]*?\*\//g;

/**
 * A `when` selector the host will embed in a rule, or null. Bounded, `:has()` refused (a selector that matches on
 * descendants re-evaluates on every DOM change), `:visited` refused (a browser lets it change colors alone, so the rest
 * of a motion would do nothing), and parsed by the platform, so a selector that would break the rule
 * it sits in never reaches a sheet. What it leaves open is asked where its rules are first written (`leavesOpen`).
 */
const validSelector = (raw: string): string | null => {
  const text = raw.trim();
  if (!text || text.length > 200 || /:(?:has\(|visited\b)/i.test(text)) return null;
  try {
    document.createDocumentFragment().querySelector(text);
    return text;
  } catch {
    return null;
  }
};

/**
 * **Whether a gate leaves open what it opens.** `querySelector` closes an open bracket, string, comment or escape at the
 * end of the text and takes it; inside a rule the same text swallows what follows, so `insertRule` throws (Chromium 159,
 * Firefox 159 and WebKit 27.2, 2026-12-23). Asked once a motion and sheet, before its first rule: asked of every element it
 * was 2% of a gated element's start. The name holds the gate, so a name whose rules are written has passed.
 */
export const leavesOpen = (when: string | null): boolean => {
  if (when === null) return false;
  const rest = when.replace(CLOSED, '');
  return /\\|\/\*/.test(rest) || !cut(rest, '');
};

/**
 * **The positioning keys, refused unless the page allows them** (Brian, 2026-11-30; named `allowPositioning` because
 * `width`, `height` and `margin` pass, and every key refused is a positioning one: `position`, its offsets, `z-index`).
 * A pass-through key is real CSS, so without this a motion value could take its element out of the flow and over the
 * page (`position: fixed` with an `inset` and a `z-index`). Refused by NAME on the authored key, so no stylesheet is
 * consulted; a property name is ASCII case-insensitive, so the test is too. `transform`, `translate` and `scale` stay:
 * they ARE the animation vocabulary, and they move what is painted, never the layout around it. **So this NARROWS the
 * overlay a page showing someone else's markup must not allow; it does not close it:** a large `scale` on an element
 * with a background still paints over the page, and a transform takes hit-testing with it. Markup the page does not
 * control belongs under `data-vd-untrusted` or strict mode, which is the protection; this refusal is not.
 */
const POSITIONING = /^(position|z-index|inset.*|top|right|bottom|left)$/i;

/**
 * **A keyframe this compiler cannot write, which kinetics plays**: a key that is no CSS property (paint's `shadow`,
 * path's `path`) or a value holding a band (`; [phone]: …`) or a `{ frames }` object. Passed through as CSS it would be
 * a declaration no engine reads (`shadow: …`, `translateY(40px; [phone]: …)`), so it is never written, in production
 * too: the element plays its other keys, and with kinetics wired the host hands the element to kinetics whole.
 */
export const kineticOnly = (key: string, value: string): boolean => key === 'shadow' || key === 'path' || /[[{;]/.test(value);

/** Two commas or more: a value that may hold three stops. */
const MANY = /,[^,]*,/;
const quiet = (): void => {};

/**
 * **The keys of a played value whose stops a transition cannot pass through**, which kinetics plays. A transition runs
 * from the first value to the last: a list that ends where it began (`'0, -20, 0'`), or whose values have no leading number
 * to shape a curve by (three colors), has nothing to run, and two keys that write one CSS property (`translate-y` and
 * `scale`) share one curve, so the second key's own would be lost. Read only with kinetics or `./keyframes` wired, and by
 * the development report.
 */
const shapesLost = (frameMap: Record<string, string>): string[] => {
  const lost: string[] = [];
  const curves = new Map<string, string | null>();
  for (const key in frameMap) {
    const value = frameMap[key]!;
    if (kineticOnly(key, value)) continue;
    const frames = MANY.test(value) ? stops(value, key, quiet) : null;
    const curve = frames && frames.length > 2 ? linearFor(frames) : null;
    const css = PROPS[key]?.css ?? key;
    if ((frames && frames.length > 2 && !curve) || (curves.has(css) && curves.get(css) !== curve)) lost.push(key);
    else curves.set(css, curve);
  }
  return lost;
};

/** What the CSS path makes of a value's keyframes: it plays them; a list a transition cannot pass through (`shapesLost`); one only kinetics plays (`kineticOnly`). */
export const PLAINLY = 0, AS_LIST = 1, KINETICALLY = 2;

/**
 * **Which of the three, from one read of the text**: kinetics and `./keyframes` ask it of every element of a page that wires
 * them, and the read is most of what the question costs. The lists are looked at only for a `play` and only where a value
 * has the commas for three stops, so a plain reveal makes nothing more.
 */
export const keyframesPlay = (parsed: Record<string, string>, played: boolean): 0 | 1 | 2 => {
  /** Kept a call: kinetics' bundle has no other, and pasted in it is a function made for every element. */
  const frameMap = /*@__NOINLINE__*/ object(parsed['keyframes'] ?? '{}');
  if (!frameMap) return PLAINLY;
  let many = false;
  for (const key in frameMap) {
    const value = frameMap[key]!;
    if (kineticOnly(key, value)) return KINETICALLY;
    if (played && MANY.test(value)) many = true;
  }
  return many && /*@__NOINLINE__*/ shapesLost(frameMap).length > 0 ? AS_LIST : PLAINLY;
};

/** Top-level keys this tier reads. Development only: anything else is named, never silently read as something. */
const CARRIED = new Set(['keyframes', 'play', 'ease', 'stagger', 'run-once', 'will-change', 'when', 'perspective', 'hold', 'loop']);

/**
 * **The scroll driver's own keys, by name** (2026-12-06): a key belonging to a driver that is not the element's own
 * is refused BY NAME, never reinterpreted: a string comparison, not a grammar. The names are the
 * retired motion pack's, ported unchanged; `bands` waits for the driver itself. Development only (a Set the
 * minifier may drop, read only under `__DEV__`, so production carries none of it). **When `@verajs/motion/kinetics`
 * lands, its driver's `keys` must equal this table**, and a test holds the two equal both ways; until then a test pins
 * these nine names. `pointer` is here because a scrub element carries it to its driver (the CSS pointer driver, or
 * classic's): without it, every pointer element would be told its own source key does not exist.
 */
const SCROLL_KEYS: ReadonlySet<string> = /*@__PURE__*/ new Set(['scroll', 'anchor', 'pin', 'inertia', 'inertia-ease', 'transform-inertia', 'filter-inertia', 'progress', 'pointer']);

/**
 * **Read one `data-vd-motion` value into its top-level keys**, a preset name resolved to its text first; null when it
 * cannot be read (and `problem` has said why). The first of three steps, read → pick → compile (2026-12-05): the
 * host reads `play` from what this answers to pick the driver, and only then compiles, so one value is parsed once and
 * a driver's own keys never reach a driver that does not carry them.
 */
export const read = (source: string, vocabulary: MotionVocabulary, problem: Problem): Record<string, string> | null => {
  const text = source.trim();
  let attr = text;
  if (text[0] !== '{') {
    const preset = vocabulary.presets?.[text];
    if (preset === undefined) {
      if (__DEV__) {
        if (vocabulary.presets) problem('motion-preset-unknown', ['', text]);
        else problem('motion-pack-unwired', ['', text, 'presets']);
      }
      return null;
    }
    attr = preset;
  }
  if (!cut(attr, '')) {
    if (__DEV__) problem('motion-parse-failed', [`it does not close everything it opens: ${attr.slice(0, 48)}`]);
    return null;
  }
  const parsed = object(attr);
  if (!parsed) {
    if (__DEV__) problem('motion-parse-failed', ['a key appears twice']);
    return null;
  }
  /** A bare preset name takes its line the way `{ preset: name }` does (withPreset): beside the text, not in it. */
  if (attr !== text) {
    const line = vocabulary.lines?.[text];
    if (line !== undefined && parsed['scroll'] === undefined) parsed['scroll'] = `'${line}%'`;
  }
  /**
   * `problem` reaches withPreset in development only: every report in read and withPreset is a `__DEV__` branch, so in
   * production the minifier drops the parameter and the callers' per-element arrow with it, as before the preset key
   * (passed unconditionally, the arrow was built for every element: Chromium n1000, 2026-12-07).
   */
  return parsed['preset'] === undefined ? parsed : withPreset(parsed, vocabulary, __DEV__ ? problem : undefined);
};

/**
 * **A `preset` key, under the value's own keys** (classic's `applyPreset`, ported): `{ preset: 'fade-up', keyframes:
 * { opacity: '0% 0.5, 100% 1' } }` is the preset with that one property replaced. The preset is laid down first and every
 * written key overwrites it, keyframes property by property, so "what is written wins" holds in any key order. A merged
 * value is then the same text as writing it out in full, so it compiles to the same rules under the same name. A name
 * that is no preset is refused and the rest of the value still reads, as classic does.
 */
const withPreset = (parsed: Record<string, string>, vocabulary: MotionVocabulary, problem: Problem | undefined): Record<string, string> | null => {
  const { preset: raw, ...own } = parsed;
  const name = unquote(raw!);
  const text = vocabulary.presets?.[name];
  if (text === undefined) {
    if (__DEV__) {
      if (vocabulary.presets) problem!('motion-preset-unknown', ['', name]);
      else problem!('motion-pack-unwired', ['', name, 'presets']);
    }
    return own;
  }
  const base = object(text)!;
  const merged: Record<string, string> = { ...base, ...own };
  /** The preset's line rides beside its text (presets.ts LINES); a `scroll` the element writes wins. A scrub takes no
   *  play line: it is where a played preset starts, and classic scrubs a preset over its own range. */
  const line = vocabulary.lines?.[name];
  if (line !== undefined && merged['scroll'] === undefined && unquote(merged['play'] ?? '') !== 'scroll') merged['scroll'] = `'${line}%'`;
  const written = own['keyframes'] === undefined ? null : object(own['keyframes']);
  /** Merged only when both read as objects: a written keyframes that does not is left as written, and refused by compile. */
  if (base['keyframes'] !== undefined && written) {
    const frames = { ...object(base['keyframes']), ...written };
    merged['keyframes'] = `{ ${Object.entries(frames).map(([property, value]) => `'${property}': ${value}`).join(', ')} }`;
  }
  return merged;
};

/**
 * **A parent's setting**: a value that carries `stagger` and no keyframes delays its motion children and animates
 * nothing itself (the stagger module's documented form), so it never waits for a driver and is never reported as one
 * that does. Read only where no driver is wired: with one, `compile` already leaves it unmarked without a refusal.
 */
export const isSetting = (parsed: Record<string, string>): boolean =>
  parsed['keyframes'] === undefined && parsed['stagger'] !== undefined;

/**
 * **Which driver a read value asks for**: `play: 'scroll'` asks the scroll driver, anything else the play driver. A string
 * comparison, not a grammar, by design: a value naming a driver that is not wired waits for it by name and is
 * never reinterpreted as the other kind.
 */
export const kindOf = (parsed: Record<string, string>): MotionDriver['kind'] =>
  parsed['play'] !== undefined && (unquote(parsed['play']) === 'scroll' || parsed['anchor'] !== undefined || (parsed['scroll'] !== undefined && lineOf(parsed) === null))
    ? parsed['pointer'] === undefined ? 'scroll' : 'pointer'
    : 'play';

/**
 * **A played element's trigger line, as classic writes it**: `scroll: '85%'` plays when the element's top crosses 85% of the
 * viewport going down (and reverses coming back past it), the one form of classic's `scroll` grammar a viewport
 * observer expresses exactly. 100 (the top entering the viewport, classic's default) when there is no `scroll`; null for
 * any other form (two halves, an alignment, an anchor), which `kindOf` hands to the classic runtime, whose grammar it is.
 */
export const lineOf = (parsed: Record<string, string>): number | null => {
  if (parsed['scroll'] === undefined) return 100;
  const match = /^(\d+(?:\.\d+)?)%$/.exec(unquote(parsed['scroll']).trim());
  return match && +match[1]! <= 100 ? +match[1]! : null;
};

/**
 * **Whether a played element rests at its START under reduced motion** (`hold: 'start'`), compiled INTO the object so
 * it joins the rule name: a held motion's one reduce rule writes its base. Measured 2026-12-14 on renderHostMotion's
 * 100-element steady render: a per-element `data-vm-hold-start` mark with a second reduce rule for EVERY motion cost
 * about 2% (every page paid for a setting few use); in the name, only a held motion differs. `'end'` (and `1`) is the
 * default. A transition has no keyframes to seek, so another progress is refused by name and the element keeps its
 * end, as is anything that is not a rest point.
 */
const holdsStart = (parsed: Record<string, string>, problem: Problem): boolean => {
  const raw = parsed['hold'];
  if (raw === undefined) return false;
  const word = unquote(raw).trim();
  if (word === 'start') return true;
  if (word === 'end') return false;
  const number = strictNumber(word);
  if (number === 0) return true;
  if (number === 1) return false;
  if (__DEV__) problem(number !== null && number > 0 && number < 1 ? 'motion-hold-transition-number' : 'motion-setting-hold', ['hold']);
  return false;
};

/**
 * Compile one read value (`read` above), or null when it cannot animate (and `problem` has said why).
 *
 * `step` is the element's stagger step from the stagger module, or null: whether an element is staggered is part of
 * its compiled SHAPE, so staggered and plain elements never share a rule and a page with no stagger carries no delay.
 */
export const compile = (
  parsed: Record<string, string>,
  settings: MotionHostOptions,
  vocabulary: MotionVocabulary,
  step: number | null,
  problem: Problem,
): MotionCompiled | null => {
  if (__DEV__) {
    const playing = kindOf(parsed) === 'play';
    for (const key of Object.keys(parsed)) {
      if (CARRIED.has(key)) continue;
      /** A scroll key on an element the play driver runs: named, with the module and the setting that would take it. */
      if (SCROLL_KEYS.has(key)) {
        /** A one-line `scroll` is the play driver's own trigger line (`lineOf`), not a scroll key. */
        if (key === 'scroll' && playing) continue;
        /** `inertia` beside a written `play` is classic's own refusal (both name the transition), said as classic says it. */
        const timed = key === 'inertia' && parsed['play'] !== undefined;
        if (playing) problem(timed ? 'motion-play-with-inertia' : 'motion-key-other-driver', timed ? [] : [key, 'scroll']);
        continue;
      }
      problem('motion-no-such-key', [key, '']);
    }
    if (parsed['stagger'] !== undefined && !vocabulary.stagger) problem('motion-pack-unwired', ['', 'stagger', 'stagger']);
  }
  const keyframes = parsed['keyframes'];
  if (keyframes === undefined) {
    /**
     * A value that carries `stagger` and no keyframes is a PARENT's setting (`<ul data-vd-motion="{ stagger: 10 }">`, the
     * stagger module's documented form): it delays its motion children and has nothing of its own to animate, so it is
     * left unmarked without a refusal. Only the development report changes; the element is held as before.
     */
    if (__DEV__ && parsed['stagger'] === undefined) problem('motion-no-keyframes', ['']);
    return null;
  }
  const rawPlay = parsed['play'];
  const authoredPlay = rawPlay !== undefined ? strictNumber(unquote(rawPlay)) : null;
  /**
   * **A scrub (`play: 'scroll'`) has no duration, and runs linear unless it names an ease**, as the full engine's scroll
   * always has: scroll position IS its time, so an ease-out would distort where the element is for where the page is.
   * Read from `play` itself, so an element with a numeric `play` stops at the first comparison.
   */
  const scrub = authoredPlay === null && rawPlay !== undefined && unquote(rawPlay) === 'scroll';
  /** Kinetics' own range for `play` (`schema.ts`). Outside it, or no number at all, it counts as not written: a negative
   *  duration is no CSS, so the browser drops it and the element jumps to its end. */
  const isUsable = authoredPlay !== null && authoredPlay >= 0 && authoredPlay <= 3600;
  const play = scrub ? 0 : isUsable ? authoredPlay : settings.play;
  if (__DEV__ && rawPlay !== undefined && !scrub && !isUsable) problem('motion-setting-number', ['play', ' from 0 to 3600']);
  if (play === undefined || play === null) {
    /** One mistake, one line: a refused `play` has been named. */
    if (__DEV__ && rawPlay === undefined) problem('motion-no-play', []);
    return null;
  }
  const once = parsed['run-once'] !== undefined && unquote(parsed['run-once']) === 'true';
  const promote = parsed['will-change'] !== undefined && unquote(parsed['will-change']) === 'true';
  const perspective = parsed['perspective'] !== undefined ? unquote(parsed['perspective']) : null;
  const authoredWhen = parsed['when'] !== undefined ? unquote(parsed['when']) : null;
  const when = authoredWhen === null ? null : validSelector(authoredWhen);
  if (authoredWhen !== null && when === null) {
    if (__DEV__) problem('motion-setting-selector', ['when']);
    return null;
  }
  const authoredEase = parsed['ease'] !== undefined ? unquote(parsed['ease']) : scrub ? 'linear' : DEFAULT_EASE;
  const resolved = vocabulary.ease?.(authoredEase) ?? null;
  if (__DEV__ && !resolved && !vocabulary.ease && authoredEase.startsWith('spring')) {
    problem('motion-pack-unwired', ['ease', 'spring', 'springs']);
  }
  const ease = resolved ? resolved.resolved : authoredEase;
  /** An ease the element writes that the engine cannot read falls to its default ease (not linear) without a word: named in development. */
  if (__DEV__ && parsed['ease'] !== undefined && !resolved && !authoredEase.startsWith('spring') && typeof CSS !== 'undefined' && !CSS.supports('animation-timing-function', ease)) {
    problem('motion-setting-easing', ['ease']);
  }

  const frameMap = object(keyframes);
  if (!frameMap) {
    if (__DEV__) problem('motion-parse-failed', ['a keyframes key appears twice']);
    return null;
  }
  if (__DEV__ && !scrub) for (const key of shapesLost(frameMap)) problem('motion-needs-keyframes', [`${key}: ${unquote(frameMap[key]!)}`]);
  /** Members per CSS property: several keys can compose one (`translate-y` and `scale` are both `transform`). */
  const slots = new Map<string, { at: number; base: string; on: string; timing: string | null }[]>();
  let depth = false;
  for (const key in frameMap) {
    if (kineticOnly(key, frameMap[key]!)) {
      if (__DEV__) problem('motion-needs-kinetics', [/[[;]/.test(frameMap[key]!) ? 'bands' : frameMap[key]!.includes('{') ? `${key}: { frames }` : key]);
      continue;
    }
    const frames = stops(frameMap[key]!, key, problem);
    if (!frames) continue;
    const first = frames[0]!.value;
    const last = frames[frames.length - 1]!.value;
    if (!settings.allowUrls && (refusesUrl(first) || refusesUrl(last))) {
      if (__DEV__) problem('motion-url-refused', [key]);
      continue;
    }
    if (!settings.allowPositioning && POSITIONING.test(key)) {
      if (__DEV__) problem('motion-positioning-refused', [key]);
      continue;
    }
    const def = PROPS[key];
    const css = def ? def.css : key;
    const wrap = (v: string): string => {
      const united = def?.unit && /^-?[\d.]+$/.test(v.trim()) ? v.trim() + def.unit : v;
      return def?.fn ? `${def.fn}(${united})` : united;
    };
    /** A value the engine cannot read is dropped from the rule without a word, so development asks it. The rule is written either way. */
    if (__DEV__ && typeof CSS !== 'undefined') {
      for (const f of frames) if (!CSS.supports(css, wrap(f.value))) problem('motion-invalid-css', [key, f.value]);
    }
    const shaped = frames.length > 2 ? linearFor(frames) : null;
    if (frames.length > 2 && !shaped) continue;
    if (key === 'translate-z' || key === 'rotate-x' || key === 'rotate-y') depth = true;
    const into = slots.get(css) ?? [];
    into.push({ at: def ? ORDER.indexOf(key) : -1, base: wrap(first), on: wrap(last), timing: shaped });
    slots.set(css, into);
  }
  /** A 3D member gets the page's perspective in front of the transform, through a variable a page can override. */
  const lead = perspective !== null && depth ? `perspective(var(--vera-perspective, ${perspective})) ` : '';
  const base: MotionDeclaration[] = [];
  const on: MotionDeclaration[] = [];
  const timings: string[] = [];
  for (const [css, members] of slots) {
    members.sort((a, b) => a.at - b.at);
    const prefix = css === 'transform' ? lead : '';
    base.push([css, prefix + members.map((m) => m.base).join(' ')]);
    on.push([css, prefix + members.map((m) => m.on).join(' ')]);
    timings.push(members.find((m) => m.timing)?.timing ?? ease);
  }
  if (!base.length) return null;
  const compiled: Omit<MotionCompiled, 'held'> & { held?: true } = {
    base,
    on,
    play,
    ease: timings.join(', '),
    fallback: resolved ? resolved.fallback : null,
    staggered: step !== null,
    once,
    promote,
    when,
  };
  /**
   * Only a held motion carries the field, so every other one compiles to the object it did before holding existed
   * (and its name hashes no `held`). Measured 2026-12-14 on renderHostMotion's 100-element steady render: `held: false` on every
   * compiled object cost about 2% against a copy of the same build without the field.
   * The call stays a call: with one caller here, the minifier pastes holdsStart into compile as an immediately-invoked
   * arrow, built again on every compile, and compile runs at activation. Measured 2026-12-16, headed Chromium, 40 elements
   * activated on load: pasted read 4.59% slower than the build before this field changed, kept as a call 4.46% faster.
   */
  /** A scrub's `hold` is its driver's to read (`MotionDriver.compiles`): a scrub may rest between its ends, where a played
   *  motion refuses that, so the played rule never sees it. */
  if (!scrub && /*@__NOINLINE__*/ holdsStart(parsed, problem)) compiled.held = true;
  return compiled;
};

/* ── for `./keyframes`: exports a page without that module does not carry ──── */

/** One stop of a list: its place in percent, and its value as written. */
export type MotionStop = Stop;

/** A keyframe's stops and the CSS property it writes, or null when it is no list (and `problem` has said why). */
export const stopsOf = (key: string, raw: string, problem: Problem): { readonly css: string; readonly list: readonly MotionStop[] } | null => {
  const list = stops(raw, key, problem);
  return list && { css: PROPS[key]?.css ?? key, list };
};

/** `loop`'s one form: a whole number or `infinite`, then `alternate`, then `gap` and its seconds. */
const LOOP = /^(infinite|[1-9]\d*)(\s+alternate)?(?:\s+gap\s+(\d+(?:\.\d+)?|\.\d+))?$/;

/** A `loop` value read, or null when it is not one. */
export const loopOf = (raw: string): MotionLoop | null => {
  const found = LOOP.exec(unquote(raw).trim());
  return found && { count: found[1]!, alternate: found[2] !== undefined, gap: +(found[3] ?? 0) };
};

/** Development only: say why an element plays without its `loop`: `./keyframes` is not wired, or did not take it. */
export const loopLeftOut = (parsed: Record<string, string>, kind: MotionDriver['kind'], seams: MotionKernelSeams, problem: Problem): void => {
  if (seams.seam('motion-keyframes')) problem('motion-loop-with', [besideLoop(parsed, kind)]);
  else problem('motion-pack-unwired', ['', 'loop', 'keyframes']);
};
const besideLoop = (parsed: Record<string, string>, kind: MotionDriver['kind']): string =>
  (kind !== 'play' ? "play: 'scroll'" : ['function', 'progress', 'pointer', 'pin', 'inertia', 'inertia-ease', 'transform-inertia', 'filter-inertia'].find((key) => parsed[key] !== undefined)) ??
  'a keyframe only kinetics plays';
