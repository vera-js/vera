/**
 * **<vera-image-cropper>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's four number fields, in percent of the upright picture, are the value, the way in by keyboard and the way with no
 * script. The frame is another way to set them: it is out of the accessibility tree, since the fields say the same.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { partsIn, read, SIDES } from './image-cropper/parts.js';
import type { Fields } from './image-cropper/parts.js';
import { drag, fit } from './image-cropper/rect.js';
import type { Crop, Limits } from './image-cropper/rect.js';
import { LOOK, SHEET } from './image-cropper/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-image-cropper', ownsChildren: true } as const;

const MARK = 'data-vera-image-cropper';
const HANDLES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const;
const SETS = [...SIDES, 'ratio'] as const;
const FREE: Limits = { aspect: null, width: 1, height: 1 };

/** Two decimals: a hundredth of a percent is half a pixel of a picture 5000 wide. */
const two = (value: number): number => Number(value.toFixed(2));

const serve = (host: HTMLElement, picture: HTMLElement, image: HTMLImageElement, fields: Fields): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const frame = doc.createElement('div');
  frame.setAttribute('data-vera-part', 'frame');
  frame.setAttribute('aria-hidden', 'true');
  for (const name of HANDLES) frame.appendChild(doc.createElement('i')).setAttribute('data-handle', name);

  /** Before the picture has loaded it has no size, so nothing but the edges limits the crop, and no typed value is changed. */
  const limits = (): Limits => {
    const { naturalWidth: across, naturalHeight: down } = image;
    if (!(across > 0 && down > 0)) return FREE;
    const ratio = parseFloat(host.getAttribute('ratio') ?? '');
    const least = parseFloat(host.getAttribute('min-width') ?? '');
    return { aspect: ratio > 0 ? (ratio * down) / across : null, width: least > 0 ? Math.max(1, (100 * least) / across) : 1, height: 1 };
  };
  const draw = (crop: Crop): void => {
    for (const side of SIDES) host.style.setProperty(`--vera-crop-${side}`, String(crop[side]));
    const { naturalWidth: across, naturalHeight: down } = image;
    host.style.setProperty('--vera-crop-ratio', across > 0 && down > 0 ? String((crop.width * across) / (crop.height * down)) : 'auto');
    frame.toggleAttribute('data-whole', two(crop.width) === 100 && two(crop.height) === 100);
  };
  /** By the prototype's setter: React keeps one of its own on the input, and ignores an `input` event after a write through it. */
  const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!;
  /** As the engine's own: `input` leaves a shadow root, `change` does not. */
  const tell = (field: HTMLInputElement, type: 'input' | 'change'): void => {
    field.dispatchEvent(new win.Event(type, { bubbles: true, composed: type === 'input' }));
  };
  /** Writes the fields whose number differs ("50.0" is 50) and says so as a typed change does. */
  const write = (crop: Crop, type: 'input' | 'change'): void => {
    const changed: HTMLInputElement[] = [];
    for (const side of SIDES) {
      const value = two(crop[side]);
      if (fields[side].valueAsNumber === value) continue;
      setter.call(fields[side], String(value));
      changed.push(fields[side]);
    }
    /** All four are written before anyone hears of one. */
    for (const field of changed) tell(field, type);
  };

  let writing = false;
  const onInput = (event: Event): void => {
    const by = SIDES.find((side) => fields[side] === event.target);
    if (by === undefined || writing) return;
    const crop = fit(read(fields), by, limits());
    draw(crop);
    /** While it is typed the fields are left alone: "5" is on the way to "50". */
    if (event.type !== 'change') return;
    writing = true;
    write(crop, 'input');
    writing = false;
  };

  let held: { pointer: number; handle: string; x: number; y: number; from: Crop; values: string[]; box: DOMRect } | null = null;
  const onDown = (event: PointerEvent): void => {
    if (held !== null || event.button !== 0 || !event.isPrimary || SIDES.some((side) => fields[side].matches(':disabled') || fields[side].readOnly)) return;
    const handle = (event.target as Element).getAttribute('data-handle') ?? '';
    if (handle === '' && frame.hasAttribute('data-whole')) return;
    /** No text selection and no drag of the picture. Focus stays where it is. */
    event.preventDefault();
    held = {
      pointer: event.pointerId,
      handle,
      x: event.clientX,
      y: event.clientY,
      from: fit(read(fields), '', limits()),
      values: SIDES.map((side) => fields[side].value),
      box: picture.getBoundingClientRect(),
    };
    try {
      frame.setPointerCapture(event.pointerId);
    } catch {
      /* The pointer is gone already: the drag ends at the up. */
    }
    doc.addEventListener('keydown', onKey, true);
  };
  const onMove = (event: PointerEvent): void => {
    if (held === null || event.pointerId !== held.pointer) return;
    const { handle, x, y, from, box } = held;
    const crop = drag(from, handle, (100 * (event.clientX - x)) / box.width, (100 * (event.clientY - y)) / box.height, limits());
    draw(crop);
    writing = true;
    write(crop, 'input');
    writing = false;
  };
  const done = (back: boolean): void => {
    if (held === null) return;
    const { pointer, values } = held;
    held = null;
    doc.removeEventListener('keydown', onKey, true);
    if (frame.hasPointerCapture(pointer)) frame.releasePointerCapture(pointer);
    const changed = SIDES.filter((side, i) => fields[side].value !== values[i]);
    writing = true;
    if (back) SIDES.forEach((side, i) => setter.call(fields[side], values[i]));
    for (const side of changed) tell(fields[side], back ? 'input' : 'change');
    writing = false;
    draw(fit(read(fields), '', limits()));
  };
  const onUp = (event: PointerEvent): void => {
    if (event.pointerId === held?.pointer) done(event.type === 'pointercancel');
  };
  /** Escape puts the crop back, and is not also a dialog's. */
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    done(true);
  };

  /** What is sent is what the frame shows: with a `ratio` or a `min-width` the served numbers may not be a crop it allows. */
  const redraw = (): void => {
    if (held !== null) return;
    const crop = fit(read(fields), '', limits());
    draw(crop);
    if (image.naturalWidth === 0) return;
    writing = true;
    write(crop, 'input');
    writing = false;
  };
  const root = host.getRootNode();
  /** The fields have their first values a moment after the event. */
  let timer = 0;
  const onReset = (event: Event): void => {
    if (event.target !== fields.left.form) return;
    win.clearTimeout(timer);
    timer = win.setTimeout(redraw, 0);
  };
  const styles = SETS.map((name) => [`--vera-crop-${name}`, host.style.getPropertyValue(`--vera-crop-${name}`)] as const);
  const observer = new win.MutationObserver(redraw);
  observer.observe(host, { attributes: true, attributeFilter: ['ratio', 'min-width'] });
  picture.append(frame);
  redraw();
  image.addEventListener('load', redraw);
  host.addEventListener('input', onInput);
  host.addEventListener('change', onInput);
  root.addEventListener('reset', onReset);
  frame.addEventListener('pointerdown', onDown);
  frame.addEventListener('pointermove', onMove);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) frame.addEventListener(type, onUp);
  return () => {
    held = null;
    win.clearTimeout(timer);
    doc.removeEventListener('keydown', onKey, true);
    observer.disconnect();
    frame.remove();
    image.removeEventListener('load', redraw);
    host.removeEventListener('input', onInput);
    host.removeEventListener('change', onInput);
    root.removeEventListener('reset', onReset);
    for (const [name, was] of styles) {
      if (was === '') host.style.removeProperty(name);
      else host.style.setProperty(name, was);
    }
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the rules and serves the parts. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, LOOK);
      host.setAttribute(MARK, '');
      let now: readonly unknown[] = [];
      let release: (() => void) | null = null;
      /** A renderer may append the parts after the host, or swap one. */
      const track = (): void => {
        const { picture, image, fields, missing } = partsIn(host);
        const found = [picture, image, ...SIDES.map((side) => fields[side])];
        if (found.every((node, i) => node === now[i]) && now.length > 0) return;
        release?.();
        now = found;
        release = missing === '' ? serve(host, picture as HTMLElement, image as HTMLImageElement, fields) : null;
      };
      track();
      const observer = new win.MutationObserver(track);
      observer.observe(host, { childList: true, subtree: true });
      let timer = 0;
      /** Development: a task later, so a framework that appends the parts after the host has run. */
      if (__DEV__)
        timer = win.setTimeout(() => {
          const { missing } = partsIn(host);
          if (missing !== '') console.warn(diagnostic('image-cropper', `<${host.localName}>`, 'image-cropper-parts', __DEV__ && PROSE['image-cropper-parts'](missing)));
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
