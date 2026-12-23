/**
 * **<vera-color-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's text field is the value and works with no script. The panel beside it writes one CSS color into it. Every control in
 * the panel is a native range, so keys, screen readers and `disabled` are the engine's; the area is drawn over two of them.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, borrowStyle, dragOn, labelName, onReset, serveFound, tellField, writeField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { toHsva, toText } from './color-picker/color.js';
import type { Format, Hsva, Rgba } from './color-picker/color.js';
import { parse } from './color-picker/parse.js';
import { LOOK, SHEET } from './color-picker/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-color-picker', ownsChildren: true } as const;

const MARK = 'data-vera-color-picker';
const WORDS = { 'saturation-text': 'Saturation', 'brightness-text': 'Brightness', 'hue-text': 'Hue', 'alpha-text': 'Opacity', 'pick-text': 'Pick from the screen' } as const;
const SETS = ['--vera-color-picker-color', '--_vera-color-picker-opaque', '--_vera-color-picker-hue', '--_vera-color-picker-x', '--_vera-color-picker-y'] as const;
type Channel = keyof Hsva;
/** What each range counts to: the hue in degrees, the others in percent. */
const FULL: Record<Channel, number> = { s: 100, v: 100, h: 360, a: 100 };

/** Chromium's, and in no type of the DOM library yet. */
type EyeDropperLike = new () => { open: () => Promise<{ sRGBHex: string }> };

/** Ours are ranges, so the first text field is the author's. */
const fieldIn = (host: Element): HTMLInputElement | null => [...host.querySelectorAll('input')].find((input) => input.type === 'text') ?? null;

/** The author's radio buttons, each with a color as its value. */
const swatchesIn = (host: Element): HTMLElement | null => host.querySelector('[data-vera-part="swatches"]');
const radiosIn = (swatches: Element): NodeListOf<HTMLInputElement> => swatches.querySelectorAll('input[type="radio"]');

const serve = (host: HTMLElement, field: HTMLInputElement, swatches: HTMLElement | null): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name: string, parent: Element): HTMLElementTagNameMap[K] => {
    const node = parent.appendChild(doc.createElement(tag));
    node.setAttribute('data-vera-part', name);
    return node;
  };
  const words = (name: keyof typeof WORDS): string => host.getAttribute(name) ?? WORDS[name];
  const panel = doc.createElement('div');
  panel.setAttribute('data-vera-part', 'panel');
  /** "Hue" alone does not say whose, with two on a page. Read before the panel is in: a label around everything would hold its words too. */
  panel.setAttribute('role', 'group');
  const name = (): void => {
    const named = labelName(field);
    if (named !== '') panel.setAttribute('aria-label', named);
  };
  name();
  const area = make('div', 'area', panel);
  /** White is on the left and the gradients are drawn so: a range would turn round in right-to-left text. */
  area.dir = 'ltr';
  const range = (channel: Channel, name: string, parent: Element): HTMLInputElement => {
    const input = make('input', name, parent);
    input.type = 'range';
    input.max = String(FULL[channel]);
    input.dir = 'ltr';
    input.setAttribute('aria-label', words(`${name}-text` as keyof typeof WORDS));
    return input;
  };
  const ranges: [Channel, HTMLInputElement][] = [
    ['s', range('s', 'saturation', area)],
    ['v', range('v', 'brightness', area)],
    ['h', range('h', 'hue', panel)],
  ];
  const [, first] = ranges[0] as [Channel, HTMLInputElement];
  make('div', 'thumb', area);
  if (host.hasAttribute('alpha')) ranges.push(['a', range('a', 'alpha', panel)]);
  make('div', 'swatch', panel);
  const Dropper = (win as unknown as { EyeDropper?: EyeDropperLike }).EyeDropper;
  const pick = Dropper === undefined ? null : make('button', 'pick', panel);
  if (pick !== null) {
    pick.type = 'button';
    pick.textContent = words('pick-text');
  }

  /** The working color, never read back from our own text: gray would lose its hue. */
  let color: Hsva = { h: 0, s: 0, v: 0, a: 1 };
  /** The text `color` stands for: ours, or the page's that was read last. */
  let text: string | null = null;
  /** Whether `color` is one that was given or picked, and not only where the sliders stand. */
  let known = false;
  const styles = borrowStyle(host);
  const off = (): boolean => field.matches(':disabled') || field.readOnly;

  const format = (): Format => {
    const given = host.getAttribute('format');
    return given === 'rgb' || given === 'oklch' ? given : 'hex';
  };
  /** What a swatch stands for, by its value: read once, since a color that is no hex is read from a canvas. */
  const palette = new Map<string, { rgba: Rgba; hex: string } | null>();
  const swatch = (value: string): { rgba: Rgba; hex: string } | null => {
    let one = palette.get(value);
    if (one === undefined) {
      const found = parse(doc, value);
      if (found !== null && !host.hasAttribute('alpha')) found.a = 1;
      one = found && { rgba: found, hex: toText(toHsva(found), 'hex') };
      palette.set(value, one);
    }
    return one;
  };
  const marks = swatches === null ? null : /*@__NOINLINE__*/ borrow();
  /** The radio of the color there is, or none: the engine says and shows which. They are asked for each time, so one that is added later is served. */
  const mark = (group: Element, now: string, still: boolean): void => {
    let one: HTMLInputElement | null = null;
    for (const radio of radiosIn(group)) {
      /** Of two of one color, the one that was chosen. */
      if (swatch(radio.value)?.hex === now && (one === null || radio.checked)) one = radio;
      else radio.checked = false;
      if (still) marks?.write(radio, 'disabled', '');
      else marks?.undo(radio, 'disabled');
    }
    if (one !== null) one.checked = true;
  };
  const draw = (): void => {
    const opaque = toText({ ...color, a: 1 }, 'hex');
    const now = toText(color, 'hex');
    /** The field's own two: a `<fieldset>` around it turns ours off itself, and nothing is heard when it is enabled again. */
    const still = field.disabled || field.readOnly;
    /** No color is none, not black: the checked ground alone. */
    const shown = known && field.value.trim() !== '' ? now : 'transparent';
    const values = [shown, opaque, String(color.h), `${color.s * 100}%`, `${(1 - color.v) * 100}%`];
    SETS.forEach((each, i) => styles.write(each, values[i] as string));
    for (const [channel, input] of ranges) {
      const value = String(Math.round(color[channel] * (channel === 'h' ? 1 : 100)));
      if (input.value !== value) input.value = value;
      /** The number with its unit, and the color it makes. */
      input.setAttribute('aria-valuetext', `${value}${channel === 'h' ? '°' : '%'}, ${now}`);
      input.disabled = still;
    }
    if (pick !== null) pick.disabled = still;
    if (swatches !== null) /*@__NOINLINE__*/ mark(swatches, shown, still);
  };
  /** The field's text, where it is a color and not the one we already stand for. */
  const read = (): boolean => {
    if (field.value === text) return true;
    const found = parse(doc, field.value);
    if (found === null) return false;
    color = toHsva(found, color);
    if (!host.hasAttribute('alpha')) color.a = 1;
    text = field.value;
    known = true;
    return true;
  };
  /** The field's value before the first write of a gesture: one that comes back to it has changed nothing. Null between gestures. */
  let began: string | null = null;
  const write = (next: Hsva): void => {
    color = next;
    known = true;
    const now = toText(color, format());
    text = now;
    began ??= field.value;
    const same = field.value === now;
    if (!same) writeField(field, now);
    draw();
    if (!same) tellField(field, 'input');
  };
  const settle = (): void => {
    const was = began;
    began = null;
    if (was !== null && field.value !== was) tellField(field, 'change');
  };

  /** No color any more: nonsense typed next does not bring the old one back, and the same text typed again is read again. */
  const forget = (): void => {
    known = false;
    text = null;
  };
  const onField = (event: Event): void => {
    /** Our own writes are drawn already: the text is the one we stand for. */
    if (field.value !== text && (read() || field.value.trim() === '')) draw();
    if (event.type !== 'change') return;
    began = null;
    if (field.value.trim() === '') return forget();
    /** Done typing: one form of text, or the last color where it was none, or nothing where there was no color yet. */
    const now = known ? toText(color, format()) : '';
    if (field.value === now) return;
    text = now;
    writeField(field, now);
    tellField(field, 'input');
  };
  /** A swatch chosen, by a press or by its group's arrow keys: written as a drag's color is. */
  const onSwatch = (event: Event): void => {
    const one = swatch((event.target as HTMLInputElement).value);
    /** No color, or none to be written: the mark goes back to the one there is. */
    if (one === null || off()) return draw();
    write(toHsva(one.rgba, color));
    settle();
  };
  /** A range's own events stay here: the page listens to its field. */
  const onRange = (event: Event): void => {
    event.stopPropagation();
    const found = ranges.find(([, input]) => input === event.target);
    if (found === undefined) return;
    const [channel, input] = found;
    if (event.type === 'change') return settle();
    write({ ...color, [channel]: input.valueAsNumber / (channel === 'h' ? 1 : 100) });
  };

  /**
   * The area is one pad: across and up are a slider each, from either of them, and focus goes to the one that moved, which is then read.
   * Both show one outline, so which has focus need not be seen.
   */
  const onPad = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey || !event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const [channel, input] = ranges[event.key === 'ArrowLeft' || event.key === 'ArrowRight' ? 0 : 1] as [Channel, HTMLInputElement];
    const by = (event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1) * (event.shiftKey ? 10 : 1);
    input.focus({ preventScroll: true });
    write({ ...color, [channel]: Math.min(Math.max(Math.round(color[channel] * 100) + by, 0), 100) / 100 });
    settle();
  };

  let held: { was: Hsva; knew: boolean; value: string } | null = null;
  const place = ({ clientX, clientY }: PointerEvent): void => {
    /** Read at each move, before anything is written: a scroll moves the area under the pointer. */
    const { left, top, width, height } = area.getBoundingClientRect();
    const part = (value: number): number => Math.min(Math.max(value, 0), 1);
    write({ ...color, s: part((clientX - left) / width), v: 1 - part((clientY - top) / height) });
  };
  const dropDrag = dragOn(area, {
    start: (event) => {
      if (off()) return false;
      /** The area has no focus of its own: the arrows go on from here by its first range. */
      first.focus({ preventScroll: true });
      held = { was: color, knew: known, value: field.value };
      place(event);
      return true;
    },
    move: (event) => {
      /** Turned off meanwhile: what was written stays, and nothing more is. */
      if (off()) return false;
      place(event);
      return true;
    },
    end: (back) => {
      if (held === null) return;
      const { was, knew, value } = held;
      held = null;
      if (!back) return settle();
      color = was;
      known = knew;
      text = value;
      began = null;
      const same = field.value === value;
      if (!same) writeField(field, value);
      draw();
      if (!same) tellField(field, 'input');
    },
  });
  /** In a label around everything a press on what is no control of its own would go on to the field. */
  const onClick = (event: MouseEvent): void => {
    if ((event.target as Element).closest('input,button') === null) event.preventDefault();
  };
  let live = true;
  const onPick = (): void => {
    if (Dropper === undefined) return;
    new Dropper().open().then(
      ({ sRGBHex }) => {
        const found = live && !off() ? parse(doc, sRGBHex) : null;
        if (found === null) return;
        /** A pixel of the screen has no alpha: the one that was set stays. */
        write({ ...toHsva(found, color), a: color.a });
        settle();
      },
      () => {
        /* Escape: nothing was picked. */
      },
    );
  };

  const sync = (): void => {
    if (field.value.trim() === '') forget();
    else read();
    draw();
  };
  const dropReset = onReset(
    host,
    () => field.form,
    () => {
      began = null;
      sync();
    },
  );
  const observer = new win.MutationObserver(sync);
  observer.observe(field, { attributes: true, attributeFilter: ['disabled', 'readonly', 'value'] });
  host.append(panel);
  /** A task later, so a `<vera-field>` around it has labeled the field. */
  const naming = win.setTimeout(() => {
    if (!panel.hasAttribute('aria-label')) name();
  }, 0);
  sync();
  for (const type of ['input', 'change'] as const) {
    field.addEventListener(type, onField);
    panel.addEventListener(type, onRange);
  }
  panel.addEventListener('click', onClick);
  swatches?.addEventListener('change', onSwatch);
  area.addEventListener('keydown', onPad);
  pick?.addEventListener('click', onPick);
  return () => {
    live = false;
    held = null;
    win.clearTimeout(naming);
    dropReset();
    dropDrag();
    observer.disconnect();
    for (const type of ['input', 'change'] as const) field.removeEventListener(type, onField);
    swatches?.removeEventListener('change', onSwatch);
    marks?.giveBack();
    panel.remove();
    styles.giveBack();
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the rules and serves the field. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, LOOK);
      host.setAttribute(MARK, '');
      const release = serveFound(
        host,
        () => ({ field: fieldIn(host), swatches: swatchesIn(host) }),
        ({ field, swatches }) => (field === null ? null : serve(host, field, swatches)),
        ({ field, swatches }) => {
          if (!__DEV__) return;
          if (field === null) console.warn(diagnostic('color-picker', `<${host.localName}>`, 'color-picker-no-field', __DEV__ && PROSE['color-picker-no-field']()));
          if (swatches === null) return;
          for (const radio of radiosIn(swatches)) {
            if (parse(host.ownerDocument, radio.value) === null) console.warn(diagnostic('color-picker', `<${host.localName}>`, 'color-picker-swatch-color', __DEV__ && PROSE['color-picker-swatch-color'](radio.value)));
            if (labelName(radio) === '') console.warn(diagnostic('color-picker', `<${host.localName}>`, 'color-picker-swatch-name', __DEV__ && PROSE['color-picker-swatch-name'](radio.value)));
          }
        },
      );
      return () => {
        release();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
