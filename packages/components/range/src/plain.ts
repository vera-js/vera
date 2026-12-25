/**
 * **The `./plain` entry: your own `<input type="range" data-vera-range>` with a fill, ticks and a value text, with no element of ours around it and no core.** Two of them in a box
 * of yours with `data-vera-range-pair` are one slider with two thumbs. The look is `range.css`, which the page links. Importing this serves the document (its one side effect);
 * `adopt(root)` a shadow root. One that is added later is heard by the start of an animation of nothing, a frame after it is in the page; one that is moved before that, at once.
 */
import { adoptRules, listenAbove, listenIn, ownNodes } from '@verajs/components-utils';
import { watchRanges } from './range/checks.js';
import { BOX, END, partOf, RANGE, VALUE_IN } from './range/mark.js';
import { clear, EVENTS, mover, none, show, ticks, writes } from './range/value.js';
import type { Served } from './types.js';

/** On a root: it is listened to. On an input, and on the box around two: what serves it. Either by whichever copy of this file came first. */
const KEY = '_$veraRangePlain$';
const HEARD = 'vera-range-heard';
const PREFIX = 'data-vera-';
const FOLLOWED = ['type', 'value', 'min', 'max', 'step', 'list', 'lang', 'data-vera-range', 'data-vera-range-pair', `${PREFIX}unit`, `${PREFIX}origin`, `${PREFIX}look`, VALUE_IN];
interface Kept extends Element { [KEY]?: readonly [Element, Served] }

const speaksOf = (control: HTMLInputElement | null, unit: boolean): boolean => unit && control !== null && !control.hasAttribute('aria-valuetext');
const drawn = (control: Element): boolean => control.getAttribute('data-vera-look') !== 'none';

/** Reads `host`, an input or the box around two, anew. */
const refresh = (host: Kept, served: Served): void => {
  const box = !host.matches(RANGE);
  /** With its mark taken off it is the page's own again. Of a box, each slider that is marked is then one of its own. */
  const [control = null, high = null] = !box ? [host as HTMLInputElement] : host.matches(BOX) ? ownNodes<HTMLInputElement>(host, RANGE) : [];
  const before = [served.control, served.high];
  served.release?.();
  if (served.control !== control && served.control !== null) clear(served.control, served.speaks);
  if (served.high !== high && served.high !== null) clear(served.high, served.speaksHigh);
  const unit = !!host.getAttribute(`${PREFIX}unit`);
  /** Ours is taken off first, so what is there is the page's. */
  if (served.speaks) served.control?.removeAttribute('aria-valuetext');
  if (served.speaksHigh) served.high?.removeAttribute('aria-valuetext');
  served.control = control;
  served.high = high;
  served.value = partOf(host);
  served.speaks = speaksOf(control, unit);
  served.speaksHigh = speaksOf(high, unit);
  /** One track is ours to draw, so a slider without our look keeps its own, and the two stay one after the other. */
  const ends = control !== null && high !== null && drawn(control) && drawn(high) ? [writes(control, END, 'low'), writes(high, END, 'high')] : [];
  served.release = () => ends.forEach((release) => release());
  for (const input of [control, high] as (Kept | null)[]) if (input !== null) input[KEY] = [host, served];
  if (control === null) {
    for (const input of before) if (input !== null && host.contains(input)) find(input);
    return;
  }
  const list = control.list ?? high?.list ?? null;
  ticks(control, list);
  if (high !== null) ticks(high, list);
  show(host, served);
};

/** What serves `target`, from now on: its box, where it has one. */
const find = (target: EventTarget | null): readonly [Element, Served] | undefined => {
  const input = target as Kept & { matches?: Element['matches'] };
  if (!input?.matches?.(RANGE) || input.closest('vera-range') !== null) return undefined;
  const host: Kept = input.closest(BOX) ?? input;
  if (input[KEY]?.[0] === host) return input[KEY];
  if (host[KEY]?.[0] === host) refresh(host, host[KEY][1]);
  else {
    const served = none(PREFIX);
    host[KEY] = [host, served];
    const observer = new MutationObserver(() => refresh(host, served));
    observer.observe(host, { attributeFilter: FOLLOWED, childList: host !== input, subtree: host !== input });
    refresh(host, served);
  }
  /** A third in a box is nobody's. */
  return input[KEY]?.[0] === host ? input[KEY] : undefined;
};

const reread = (input: EventTarget): void => {
  const found = find(input);
  if (found !== undefined) show(...found);
};
const rereadAll = (root: Document | ShadowRoot): void => root.querySelectorAll(RANGE).forEach(reread);

/** Serves `root` (a document or a shadow root); asked again, what was added since. `range.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  const win = (root.ownerDocument ?? (root as Document)).defaultView;
  if (win === null) return;
  const { onEvent } = mover(win, find);
  const on = (event: Event): void => {
    if (event.type === 'reset') {
      /** It writes the values after its event. */
      const controls = [...(event.target as HTMLFormElement).elements];
      win.setTimeout(() => controls.forEach(reread), 0);
    } else if (event.type !== 'animationstart') onEvent(event);
    else if ((event as AnimationEvent).animationName === HEARD) find(event.target);
  };
  if (!listenIn(root, KEY, ['animationstart', 'reset', ...EVENTS], on)) return rereadAll(root);
  adoptRules(root, `:where(${RANGE}){animation:${HEARD} 1ms}@keyframes ${HEARD}{}`);
  rereadAll(root);
  /** Every `pageshow`, not only one from the back/forward cache: a reload puts form values back after this ran. */
  listenAbove(root, 'pageshow', rereadAll);
  if (__DEV__) watchRanges(root);
};

if (typeof document !== 'undefined') adopt(document);
