/**
 * **<vera-signature-pad>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The way to sign is the author's own text field for a typed name: it works with no script, and for who cannot draw. The pad
 * beside it is added by the script. Its value is the data of SVG paths in a box of 1000 by 400, so a resize, a zoom or a print
 * loses nothing, and what a form sends holds path letters and numbers only.
 */
import { effect, isServer, untrack } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, borrow, reflectName, serveFound } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './signature-pad/sheet.js';
import { HEIGHT, outline, strokesIn, WIDTH } from './signature-pad/stroke.js';
import type { Point } from './signature-pad/stroke.js';

/** What outlives a setup, which runs again at every reconnect: `attachInternals` may be called once per element. */
export type Kept = { form?: ElementInternals; disabled: boolean; touched: boolean; draw?: () => void; forget?: () => void };
/** A `_$…$` name the minifier leaves alone. */
const KEPT = '_$veraSignaturePad$';
/** The element, with what it keeps while it is out of the page. */
export type SignatureHost = HTMLElement & { value: string; name: string | null; [KEPT]?: Kept };
const kept = (host: SignatureHost): Kept => (host[KEPT] ??= { disabled: false, touched: false });

/** The tag and the element's options, handed to core's `define` by `register.ts`. Attributes but `value` and `name` are read at use. */
export const options = {
  tag: 'vera-signature-pad',
  props: { value: '' },
  attributes: ['value', 'name'],
  /** The drawing is sent under its `name`; the typed name is the field's own. */
  formAssociated: true,
  ownsChildren: true,
  methods: {
    formResetCallback(this: SignatureHost) {
      const own = kept(this);
      own.touched = false;
      own.forget?.();
      this.value = this.getAttribute('value') ?? '';
      own.draw?.();
    },
    formStateRestoreCallback(this: SignatureHost, state: unknown) {
      if (typeof state !== 'string') return;
      const own = kept(this);
      own.forget?.();
      this.value = state;
      /** An equal value draws nothing by itself, and the redo button is to say it has none. */
      own.draw?.();
    },
    /** Its own `disabled` and a `<fieldset disabled>` around it both arrive here. */
    formDisabledCallback(this: SignatureHost, disabled: boolean) {
      const own = kept(this);
      own.disabled = disabled;
      own.draw?.();
    },
  },
} as const;

const MARK = 'data-vera-signature-pad';
const SVG = 'http://www.w3.org/2000/svg';
/** The pen's width in the pad's units, where `pen-width` gives none. */
const PEN = 8;
/** Nearer than this to the point before it, in the pad's units, a reading adds nothing. */
const NEAR = 1;

const partsOf = (host: HTMLElement) => ({
  field: [...host.querySelectorAll('input')].find(({ type }) => type === 'text') ?? null,
  undo: host.querySelector<HTMLButtonElement>('[data-vera-part="undo"]'),
  redo: host.querySelector<HTMLButtonElement>('[data-vera-part="redo"]'),
  clear: host.querySelector<HTMLButtonElement>('[data-vera-part="clear"]'),
});
type Parts = ReturnType<typeof partsOf>;

const serve = (host: SignatureHost, { field, undo, redo, clear }: Parts): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const own = kept(host);
  const form = (own.form ??= host.attachInternals?.());
  const buttons = [undo, redo, clear].filter((button) => button !== null);
  const marks = borrow();
  const word = (name: string, words: string): string => host.getAttribute(name) ?? words;
  const number = (name: string, or: number): number => {
    const given = parseFloat(host.getAttribute(name) ?? '');
    return given >= 0 ? given : or;
  };
  const strokes = (): string[] => strokesIn(untrack(() => host.value));

  const pad = doc.createElement('div');
  pad.setAttribute('data-vera-part', 'pad');
  pad.setAttribute('role', 'img');
  const svg = pad.appendChild(doc.createElementNS(SVG, 'svg'));
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute('aria-hidden', 'true');
  host.insertBefore(pad, buttons.find((button) => button.parentNode === host) ?? null);

  /** The strokes undone, the last one undone last, and the value they were taken from: any other value, and they are no longer what comes next. */
  let undone: string[] = [];
  let left = '';
  let points: Point[] = [];
  let pointer: number | null = null;
  let live: SVGPathElement | null = null;
  let frame = 0;
  /** The `tabindex` is ours: an invalid form control must be able to take focus, and this one hands it on. */
  let ours = false;

  const path = (before: SVGPathElement | null): SVGPathElement => svg.insertBefore(doc.createElementNS(SVG, 'path'), before);
  /** Said by the element, never on the field: its message is the page's. */
  const ask = (required: boolean, none: boolean): void => {
    if (required && !host.hasAttribute('tabindex')) {
      host.setAttribute('tabindex', '-1');
      ours = true;
    } else if (!required && ours) {
      host.removeAttribute('tabindex');
      ours = false;
    }
    if (required && none) form?.setValidity?.({ valueMissing: true }, word('required-label', 'Draw your signature'), field ?? pad);
    else form?.setValidity?.({});
  };
  /** The stroke under the pen goes, and the pointer is nobody's. */
  const drop = (): void => {
    pointer = null;
    win.cancelAnimationFrame(frame);
    frame = 0;
    points = [];
    live?.remove();
    live = null;
  };

  /** What the value says, drawn, and given to the form; a path already right is left alone, and so is the one under the pen. */
  const draw = (): void => {
    if (own.disabled) drop();
    const all = strokes();
    const drawn = [...svg.children].filter((node) => node !== live);
    all.forEach((data, i) => {
      const node = drawn[i] ?? path(live);
      if (node.getAttribute('d') !== data) node.setAttribute('d', data);
    });
    for (const extra of drawn.slice(all.length)) extra.remove();
    const none = all.length === 0;
    /** A pad cleared again sends an empty value, one never drawn on sends none. */
    own.touched ||= !none;
    const value = all.join(' ');
    if (value !== left) undone = [];
    form?.setFormValue?.(own.touched ? value : null, value);
    ask(host.hasAttribute('required-drawing'), none);
    pad.setAttribute('aria-label', `${word('pad-label', 'Signature')}, ${none ? word('empty-label', 'empty') : word('drawn-label', 'drawn')}`);
    /** `aria-disabled`, not `disabled`: the button that cleared the pad keeps focus. */
    for (const button of buttons) marks.write(button, 'aria-disabled', own.disabled || (button === redo ? undone.length === 0 : none) ? 'true' : null);
  };

  /**
   * The field is where a blocked submit leaves the user: the pad cannot be used from a keyboard. Not while a stroke is drawn: a press
   * focuses the nearest box that can be, which is the host then, and on a phone the field would open its keyboard.
   */
  const onFocus = (event: FocusEvent): void => {
    if (event.target === host && pointer === null) field?.focus();
  };

  /** A change of the user's: drawn and in the form before the page hears of it. */
  const commit = (next: readonly string[]): void => {
    host.value = next.join(' ');
    draw();
    for (const type of ['input', 'change']) host.dispatchEvent(new win.Event(type, { bubbles: true }));
  };

  /** A reading's place in the pad's units. The box is measured as drawn, so a scale or a zoom around it is in it; a turn is not. */
  const add = (event: PointerEvent): void => {
    const box = svg.getBoundingClientRect();
    const scale = Math.min(box.width / WIDTH, box.height / HEIGHT) || 1;
    /** Every reading since the last event, where the engine gives them: not on plain http. */
    const all = event.getCoalescedEvents?.() ?? [];
    for (const { clientX, clientY, timeStamp, pressure } of all.length > 0 ? all : [event]) {
      const x = (clientX - box.left - (box.width - WIDTH * scale) / 2) / scale;
      const y = (clientY - box.top - (box.height - HEIGHT * scale) / 2) / scale;
      const last = points[points.length - 1];
      if (last === undefined || Math.hypot(x - last.x, y - last.y) >= NEAR) points.push({ x, y, t: timeStamp, p: pressure });
    }
  };
  const data = (): string => outline(points, number('pen-width', PEN), number('thinning', 1));
  const show = (): void => {
    frame = 0;
    live?.setAttribute('d', data());
  };

  const onDown = (event: PointerEvent): void => {
    if (pointer !== null || event.button !== 0 || !event.isPrimary || event.defaultPrevented || own.disabled) return;
    /** No text selected, nothing dragged. */
    event.preventDefault();
    pointer = event.pointerId;
    try {
      pad.setPointerCapture(pointer);
    } catch {
      /* The pointer is gone already: the stroke ends at the up. */
    }
    live = path(null);
    add(event);
    show();
  };
  /** Focus moves at the mousedown, where an engine sends one after a canceled pointerdown. */
  const onMouse = (event: Event): void => {
    if (pointer !== null) event.preventDefault();
  };
  const onMove = (event: PointerEvent): void => {
    if (event.pointerId !== pointer) {
      /** The first press after a native drag is a `pointermove` in WebKit and in Safari: button 0, and no other held (the browser ledger). */
      if (event.button === 0 && event.buttons === 1) onDown(event);
      return;
    }
    add(event);
    if (frame === 0) frame = win.requestAnimationFrame(show);
  };
  /** A cancel keeps what was drawn: a stroke is not lost because the system took the pointer. */
  const onEnd = (event: PointerEvent): void => {
    if (event.pointerId !== pointer) return;
    const drawn = data();
    drop();
    commit([...strokes(), drawn]);
  };

  const run = (button: HTMLButtonElement): void => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    const all = strokes();
    const next = button === clear ? [] : button === undo ? all.slice(0, -1) : [...all, ...undone.slice(-1)];
    if (button !== clear) {
      undone = button === undo ? [...undone, ...all.slice(-1)] : undone.slice(0, -1);
      left = next.join(' ');
    }
    commit(next);
    announce(host, button === clear ? word('cleared-label', 'Signature cleared') : button === undo ? word('undone-label', 'Last stroke removed') : word('redone-label', 'Stroke put back'), { key: MARK });
  };
  const onButton = (event: Event): void => {
    if (!event.defaultPrevented) run(event.currentTarget as HTMLButtonElement);
  };
  /** On the buttons only: in the field the keys are the field's own undo and redo. */
  const onKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    const button = key === 'z' ? (event.shiftKey ? redo : undo) : key === 'y' && !event.shiftKey ? redo : null;
    if (button === null) return;
    event.preventDefault();
    run(button);
  };

  const ends = ['pointerup', 'pointercancel', 'lostpointercapture'] as const;
  /** Served hidden, since they do nothing with no script. Once: a button the page hides later stays hidden. */
  for (const button of buttons) marks.write(button, 'hidden', null);
  pad.addEventListener('pointerdown', onDown);
  pad.addEventListener('mousedown', onMouse);
  pad.addEventListener('pointermove', onMove);
  for (const type of ends) pad.addEventListener(type, onEnd);
  for (const button of buttons) {
    button.addEventListener('click', onButton);
    button.addEventListener('keydown', onKey);
  }
  const changes = new win.MutationObserver(draw);
  host.addEventListener('focus', onFocus);
  changes.observe(host, { attributeFilter: ['required-drawing', 'required-label', 'pad-label', 'empty-label', 'drawn-label'] });
  own.draw = draw;
  /** For a reset and a restore, which may leave the value as it is: a stroke undone before is then no longer anybody's to put back. */
  own.forget = () => {
    undone = [];
  };
  draw();
  return () => {
    own.draw = own.forget = undefined;
    changes.disconnect();
    win.cancelAnimationFrame(frame);
    for (const button of buttons) {
      button.removeEventListener('click', onButton);
      button.removeEventListener('keydown', onKey);
    }
    marks.giveBack();
    host.removeEventListener('focus', onFocus);
    ask(false, false);
    pad.remove();
  };
};

/** The setup: no render (the children are the author's). One effect serves them, before paint; the other draws a script's value and follows its name. */
export const setup = (element: HTMLElement) => {
  const host = element as SignatureHost;
  if (isServer()) {
    reflectName(host);
    return undefined;
  }
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, RULES);
      host.setAttribute(MARK, '');
      const release = serveFound(
        host,
        () => partsOf(host),
        (found) => serve(host, found),
        ({ field }) => {
          if (!__DEV__) return;
          const subject = `<${host.localName}>`;
          if (field === null) console.warn(diagnostic('signature-pad', subject, 'signature-pad-no-field', __DEV__ && PROSE['signature-pad-no-field']()));
          if (host.hasAttribute('required-drawing')) console.warn(diagnostic('signature-pad', subject, 'signature-pad-required-drawing', __DEV__ && PROSE['signature-pad-required-drawing']()));
        },
      );
      return () => {
        release();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  effect(
    () => {
      reflectName(host);
      /** Read here, so a write to it is drawn: by a condition, since production drops a read that nothing uses. Before `draw` is asked for: it may not be there yet. */
      if (host.value !== null) host[KEPT]?.draw?.();
    },
    { timing: 'layout' },
  );
  return undefined;
};
