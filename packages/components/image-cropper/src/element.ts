/**
 * **<vera-image-cropper>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's four number fields, in percent of the upright picture, are the value, the way in by keyboard and the way with no
 * script. The frame is another way to set them: it is out of the accessibility tree, since the fields say the same.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrowStyle, dragOn, onReset, serveFound, tellField, writeField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { NUMBERS, partsIn, read, SIDES } from './image-cropper/parts.js';
import type { Fields } from './image-cropper/parts.js';
import { drag, fit, zoomOf, zoomTo } from './image-cropper/rect.js';
import type { Crop, Limits } from './image-cropper/rect.js';
import { LOOK, SHEET } from './image-cropper/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-image-cropper', ownsChildren: true } as const;

const MARK = 'data-vera-image-cropper';
const HANDLES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const;
const FREE: Limits = { aspect: null, width: 1, height: 1 };

/** Two decimals: a hundredth of a percent is half a pixel of a picture 5000 wide. */
const two = (value: number): number => Number(value.toFixed(2));

const serve = (host: HTMLElement, picture: HTMLElement, image: HTMLImageElement, fields: Fields, zoom: HTMLInputElement | null): (() => void) => {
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
  const styles = borrowStyle(host);
  const draw = (crop: Crop): void => {
    for (const side of SIDES) styles.write(NUMBERS[side], String(crop[side]));
    const { naturalWidth: across, naturalHeight: down } = image;
    styles.write(NUMBERS.ratio, across > 0 && down > 0 ? String((crop.width * across) / (crop.height * down)) : 'auto');
    frame.toggleAttribute('data-whole', two(crop.width) === 100 && two(crop.height) === 100);
    /** The range follows the crop, except while it is the one moving it. */
    if (zoom !== null && !sliding) {
      const near = String(two(zoomOf(crop)));
      if (zoom.value !== near) zoom.value = near;
    }
  };
  /** Writes the fields whose number differs ("50.0" is 50) and says so as a typed change does. */
  const write = (crop: Crop, type: 'input' | 'change'): void => {
    const changed: HTMLInputElement[] = [];
    for (const side of SIDES) {
      const value = two(crop[side]);
      if (fields[side].valueAsNumber === value) continue;
      writeField(fields[side], String(value));
      changed.push(fields[side]);
    }
    /** All four are written before anyone hears of one. */
    for (const field of changed) tellField(field, type);
  };

  let writing = false;
  /** The range is being moved by the user. */
  let sliding = false;
  /** The fields as a zoom found them: at its end each one it changed tells `change`, as after a drag. */
  let zoomFrom: string[] | null = null;
  const off = (): boolean => SIDES.some((side) => fields[side].matches(':disabled') || fields[side].readOnly);
  const zoomed = (to: number): void => {
    if (held !== null || off()) return;
    zoomFrom ??= SIDES.map((side) => fields[side].value);
    const crop = zoomTo(fit(read(fields), '', limits()), to, limits());
    draw(crop);
    writing = true;
    write(crop, 'input');
    writing = false;
  };
  const zoomEnd = (): void => {
    if (zoomFrom === null) return;
    const was = zoomFrom;
    zoomFrom = null;
    writing = true;
    SIDES.forEach((side, i) => {
      if (fields[side].value !== was[i]) tellField(fields[side], 'change');
    });
    writing = false;
  };
  const onInput = (event: Event): void => {
    if (zoom !== null && event.target === zoom) {
      sliding = event.type === 'input';
      if (sliding) return zoomed(zoom.valueAsNumber);
      zoomEnd();
      return draw(fit(read(fields), '', limits()));
    }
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

  let held: { handle: string; x: number; y: number; from: Crop; values: string[] } | null = null;
  /** Focus stays where it is, no text is selected and the picture is not dragged. */
  const dropDrag = dragOn(frame, {
    start: (event) => {
      const handle = (event.target as Element).getAttribute('data-handle') ?? '';
      if (SIDES.some((side) => fields[side].matches(':disabled') || fields[side].readOnly) || (handle === '' && frame.hasAttribute('data-whole'))) return false;
      const box = picture.getBoundingClientRect();
      held = { handle, x: event.clientX - box.left, y: event.clientY - box.top, from: fit(read(fields), '', limits()), values: SIDES.map((side) => fields[side].value) };
      return true;
    },
    move: (event) => {
      if (held === null) return false;
      const { handle, x, y, from } = held;
      /** Read at each move, before anything is written: a scroll moves the picture under the pointer. */
      const box = picture.getBoundingClientRect();
      const crop = drag(from, handle, (100 * (event.clientX - box.left - x)) / box.width, (100 * (event.clientY - box.top - y)) / box.height, limits());
      draw(crop);
      writing = true;
      write(crop, 'input');
      writing = false;
      return true;
    },
    end: (back) => {
      if (held === null) return;
      const { values } = held;
      held = null;
      const changed = SIDES.filter((side, i) => fields[side].value !== values[i]);
      writing = true;
      if (back) SIDES.forEach((side, i) => writeField(fields[side], values[i] as string));
      for (const side of changed) tellField(fields[side], back ? 'input' : 'change');
      writing = false;
      draw(fit(read(fields), '', limits()));
    },
  });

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
  /**
   * Ctrl with the wheel over the picture zooms, which is also what a trackpad's pinch sends in Chromium and Firefox (Safari's is a
   * gesture event, not heard here); the wheel alone is the page's scroll. A line or a page of a wheel counts as the pixels it scrolls.
   * The gesture ends when the wheel has been still a while. The listener cannot be passive, so an engine waits for the page before it
   * scrolls under the picture: chosen, as it is over the picture alone, and only while the cropper is served.
   */
  let still = 0;
  const onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey || held !== null || off()) return;
    event.preventDefault();
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 400 : 1);
    zoomed(zoomOf(fit(read(fields), '', limits())) * Math.exp(-pixels / 250));
    win.clearTimeout(still);
    still = win.setTimeout(zoomEnd, 300);
  };
  const dropReset = onReset(host, () => fields.left.form, redraw);
  const observer = new win.MutationObserver(redraw);
  observer.observe(host, { attributes: true, attributeFilter: ['ratio', 'min-width'] });
  picture.append(frame);
  redraw();
  image.addEventListener('load', redraw);
  host.addEventListener('input', onInput);
  host.addEventListener('change', onInput);
  picture.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    held = null;
    win.clearTimeout(still);
    picture.removeEventListener('wheel', onWheel);
    dropReset();
    dropDrag();
    observer.disconnect();
    frame.remove();
    image.removeEventListener('load', redraw);
    host.removeEventListener('input', onInput);
    host.removeEventListener('change', onInput);
    styles.giveBack();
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
      const release = serveFound(
        host,
        () => {
          const { picture, image, fields, zoom } = partsIn(host);
          return { picture, image, zoom, ...fields };
        },
        () => {
          const { picture, image, fields, zoom, missing } = partsIn(host);
          return missing === '' ? serve(host, picture as HTMLElement, image as HTMLImageElement, fields, zoom) : null;
        },
        () => {
          if (!__DEV__) return;
          const { missing } = partsIn(host);
          if (missing !== '') console.warn(diagnostic('image-cropper', `<${host.localName}>`, 'image-cropper-parts', __DEV__ && PROSE['image-cropper-parts'](missing)));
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
