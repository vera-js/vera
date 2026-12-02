/**
 * **<vera-color-picker>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's text field is the value and works with no script. The panel beside it writes one CSS color into it. Every control in
 * the panel is a native range, so keys, screen readers and `disabled` are the engine's; the area is drawn over two of them.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, tellField, writeField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { toHsva, toText } from './color-picker/color.js';
import type { Format, Hsva } from './color-picker/color.js';
import { parse } from './color-picker/parse.js';
import { LOOK, SHEET } from './color-picker/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-color-picker', ownsChildren: true } as const;

const MARK = 'data-vera-color-picker';
const WORDS = { 'saturation-text': 'Saturation', 'brightness-text': 'Brightness', 'hue-text': 'Hue', 'alpha-text': 'Opacity', 'pick-text': 'Pick from the screen' } as const;
const SETS = ['--vera-color', '--vera-color-opaque', '--vera-color-hue', '--vera-color-x', '--vera-color-y'] as const;
type Channel = keyof Hsva;
/** What each range counts to: the hue in degrees, the others in percent. */
const FULL: Record<Channel, number> = { s: 100, v: 100, h: 360, a: 100 };

/** Chromium's, and in no type of the DOM library yet. */
type EyeDropperLike = new () => { open: () => Promise<{ sRGBHex: string }> };

const fieldIn = (host: Element): HTMLInputElement | null =>
  [...host.querySelectorAll('input')].find((input) => input.type === 'text' && input.closest('[data-vera-part="panel"]') === null) ?? null;

const serve = (host: HTMLElement, field: HTMLInputElement): (() => void) => {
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

  const format = (): Format => {
    const given = host.getAttribute('format');
    return given === 'rgb' || given === 'oklch' ? given : 'hex';
  };
  const draw = (): void => {
    const opaque = toText({ ...color, a: 1 }, 'hex');
    const values = [toText(color, 'hex'), opaque, String(color.h), `${color.s * 100}%`, `${(1 - color.v) * 100}%`];
    SETS.forEach((name, i) => host.style.setProperty(name, values[i] as string));
    for (const [channel, input] of ranges) {
      const value = String(Math.round(color[channel] * (channel === 'h' ? 1 : 100)));
      if (input.value !== value) input.value = value;
      /** The number with its unit, and the color it makes. */
      input.setAttribute('aria-valuetext', `${value}${channel === 'h' ? '°' : '%'}, ${values[0]}`);
      input.disabled = field.disabled || field.readOnly;
    }
    if (pick !== null) pick.disabled = field.disabled || field.readOnly;
  };
  /** The field's text, where it is a color and not the one we already stand for. */
  const read = (): boolean => {
    if (field.value === text) return true;
    const found = parse(doc, field.value);
    if (found === null) return false;
    color = toHsva(found, color);
    if (!host.hasAttribute('alpha')) color.a = 1;
    text = field.value;
    return true;
  };
  const write = (next: Hsva): void => {
    color = next;
    draw();
    const now = toText(color, format());
    text = now;
    if (field.value === now) return;
    writeField(field, now);
    tellField(field, 'input');
  };

  /** The field's value as of the last `change`: a drag that comes back to it has changed nothing. */
  let settled = field.value;
  const settle = (): void => {
    if (field.value === settled) return;
    settled = field.value;
    tellField(field, 'change');
  };

  const onField = (event: Event): void => {
    /** Our own writes are drawn already: the text is the one we stand for. */
    if (field.value !== text && read()) draw();
    if (event.type !== 'change') return;
    settled = field.value;
    if (field.value.trim() === '') return;
    /** Done typing: one form of text, or the last color where it was none. */
    const now = toText(color, format());
    if (field.value === now) return;
    text = now;
    writeField(field, now);
    settled = now;
    tellField(field, 'input');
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

  let held: { pointer: number; was: Hsva; value: string; box: DOMRect } | null = null;
  const place = ({ clientX, clientY }: PointerEvent): void => {
    if (held === null) return;
    const { left, top, width, height } = held.box;
    const part = (value: number): number => Math.min(Math.max(value, 0), 1);
    write({ ...color, s: part((clientX - left) / width), v: 1 - part((clientY - top) / height) });
  };
  const onDown = (event: PointerEvent): void => {
    if (held !== null || event.button !== 0 || !event.isPrimary || first.matches(':disabled')) return;
    /** The area has no focus of its own: the arrows go on from here by its first range. */
    event.preventDefault();
    first.focus({ preventScroll: true });
    held = { pointer: event.pointerId, was: color, value: field.value, box: area.getBoundingClientRect() };
    try {
      area.setPointerCapture(event.pointerId);
    } catch {
      /* The pointer is gone already: the drag ends at the up. */
    }
    doc.addEventListener('keydown', onKey, true);
    place(event);
  };
  /** The press would take the focus away again. */
  const onMouse = (event: MouseEvent): void => event.preventDefault();
  const onMove = (event: PointerEvent): void => {
    if (event.pointerId === held?.pointer) place(event);
  };
  const done = (back: boolean): void => {
    if (held === null) return;
    const { pointer, was, value } = held;
    held = null;
    doc.removeEventListener('keydown', onKey, true);
    if (area.hasPointerCapture(pointer)) area.releasePointerCapture(pointer);
    if (!back) return settle();
    color = was;
    text = value;
    draw();
    if (field.value === value) return;
    writeField(field, value);
    tellField(field, 'input');
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId === held?.pointer) done(event.type === 'pointercancel');
  };
  /** Escape puts the color back, and is not also a dialog's. */
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    done(true);
  };

  let live = true;
  const onPick = (): void => {
    if (Dropper === undefined) return;
    new Dropper().open().then(
      ({ sRGBHex }) => {
        const found = live ? parse(doc, sRGBHex) : null;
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
    read();
    draw();
  };
  let timer = 0;
  /** The field has its first value a moment after the event. */
  const onReset = (event: Event): void => {
    if (event.target !== field.form) return;
    win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      settled = field.value;
      sync();
    }, 0);
  };
  const root = host.getRootNode();
  const styles = SETS.map((name) => [name, host.style.getPropertyValue(name)] as const);
  const observer = new win.MutationObserver(sync);
  observer.observe(field, { attributes: true, attributeFilter: ['disabled', 'readonly', 'value'] });
  const ends = ['pointerup', 'pointercancel', 'lostpointercapture'] as const;
  host.append(panel);
  sync();
  for (const type of ['input', 'change'] as const) {
    field.addEventListener(type, onField);
    panel.addEventListener(type, onRange);
  }
  root.addEventListener('reset', onReset);
  area.addEventListener('pointerdown', onDown);
  area.addEventListener('mousedown', onMouse);
  area.addEventListener('pointermove', onMove);
  for (const type of ends) area.addEventListener(type, onUp);
  pick?.addEventListener('click', onPick);
  return () => {
    live = false;
    held = null;
    win.clearTimeout(timer);
    doc.removeEventListener('keydown', onKey, true);
    observer.disconnect();
    for (const type of ['input', 'change'] as const) field.removeEventListener(type, onField);
    root.removeEventListener('reset', onReset);
    panel.remove();
    for (const [name, was] of styles) {
      if (was === '') host.style.removeProperty(name);
      else host.style.setProperty(name, was);
    }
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
      let field: HTMLInputElement | null = null;
      let release: (() => void) | null = null;
      /** A renderer may append the field after the host, or swap it. */
      const track = (): void => {
        const found = fieldIn(host);
        if (found === field) return;
        release?.();
        field = found;
        release = field === null ? null : serve(host, field);
      };
      track();
      const observer = new win.MutationObserver(track);
      observer.observe(host, { childList: true, subtree: true });
      let timer = 0;
      /** Development: a task later, so a framework that appends the field after the host has run. */
      if (__DEV__)
        timer = win.setTimeout(() => {
          if (field === null) console.warn(diagnostic('color-picker', `<${host.localName}>`, 'color-picker-no-field', __DEV__ && PROSE['color-picker-no-field']()));
        }, 0);
      return () => {
        if (__DEV__) win.clearTimeout(timer);
        observer.disconnect();
        release?.();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
