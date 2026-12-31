/**
 * **<vera-image-cropper>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's four number fields, in percent of the upright image, are the value, the way in by keyboard and the way with no
 * script. The frame is another way to set them: it is out of the accessibility tree, since the fields say the same. A fifth field, where the
 * author writes one, holds the turn, and the four are then of the image as it is turned.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, borrowStyle, dragOn, onReset, serveFound, tellField, wheelPixels, writeField, writeText } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { NUMBERS, partsIn, quartersOf, read, SIDES } from './image-cropper/parts.js';
import { drag, fit, pinched, quarter, turnedCrop, zoomOf, zoomTo } from './image-cropper/rect.js';
import { ACROSS, RULES, SHEET, UPRIGHT } from './image-cropper/sheet.js';
import type { Crop, Limits, Point } from './types.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-image-cropper', ownsChildren: true } as const;

const MARK = 'data-vera-image-cropper';
const HANDLES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const;
/** What a finger does once it is down. */
const FINGER = ['pointermove', 'pointerup', 'pointercancel'] as const;
const FREE: Limits = { aspect: null, width: 1, height: 1 };

/** Two decimals: a hundredth of a percent is half a pixel of an image 5000 wide. */
const two = (value: number): number => Number(value.toFixed(2));

type Parts = ReturnType<typeof partsIn>;

const serve = (host: HTMLElement, area: HTMLElement, image: HTMLImageElement, { fields, zoom, turn, turnLeft, turnRight, status }: Parts): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const frame = doc.createElement('div');
  frame.setAttribute('data-vera-part', 'frame');
  frame.setAttribute('aria-hidden', 'true');
  for (const name of HANDLES) frame.appendChild(doc.createElement('i')).setAttribute('data-handle', name);

  /** How many quarters the image is turned, clockwise. */
  let quarters = quartersOf(turn);
  /** The image's width and height as they are seen. */
  const size = (): [number, number] => {
    const { naturalWidth: across, naturalHeight: down } = image;
    return quarters % 2 === 1 ? [down, across] : [across, down];
  };
  /** Before the image has loaded it has no size, so nothing but the edges limits the crop, and no typed value is changed. */
  const limits = (): Limits => {
    const [across, down] = size();
    if (!(across > 0 && down > 0)) return FREE;
    const ratio = parseFloat(host.getAttribute('ratio') ?? '');
    const least = parseFloat(host.getAttribute('min-width') ?? '');
    return { aspect: ratio > 0 ? (ratio * down) / across : null, width: least > 0 ? Math.max(1, (100 * least) / across) : 1, height: 1 };
  };
  const styles = borrowStyle(host);
  const draw = (crop: Crop): void => {
    for (const side of SIDES) styles.write(NUMBERS[side], String(crop[side]));
    const [across, down] = size();
    styles.write(NUMBERS.ratio, across > 0 && down > 0 ? String((crop.width * across) / (crop.height * down)) : 'auto');
    frame.toggleAttribute('data-whole', two(crop.width) === 100 && two(crop.height) === 100);
    /** The range follows the crop, except while it is the one moving it. */
    if (zoom !== null && !sliding) {
      const near = String(two(zoomOf(crop)));
      if (zoom.value !== near) zoom.value = near;
    }
  };
  /** The turn, for the sheet: apart from `draw`, which runs at every move of a drag. */
  const pose = (): void => {
    if (turn === null) return;
    const [across, down] = size();
    const known = across > 0 && down > 0;
    styles.write(NUMBERS.turn, String(quarters * 90));
    if (known) {
      styles.write(UPRIGHT, String(image.naturalWidth / image.naturalHeight));
      styles.write(ACROSS, `${across}px`);
    }
    host.setAttribute(MARK, known && quarters > 0 ? String(quarters * 90) : '');
  };
  let writing = false;
  /** Says a change of ours as a typed one is said. */
  const tell = (field: HTMLInputElement, type: 'input' | 'change'): void => {
    writing = true;
    tellField(field, type);
    writing = false;
  };
  /** Shows a crop, and writes the fields whose number differs ("50.0" is 50). */
  const put = (crop: Crop): void => {
    draw(crop);
    const changed: HTMLInputElement[] = [];
    for (const side of SIDES) {
      const value = two(crop[side]);
      if (fields[side].valueAsNumber === value) continue;
      writeField(fields[side], String(value));
      changed.push(fields[side]);
    }
    /** All four are written before anyone hears of one. */
    for (const field of changed) tell(field, 'input');
  };

  /** The range is being moved by the user. */
  let sliding = false;
  /** Two fingers on the image: where they came down, how far apart, and what they found. */
  let pinch: { from: Crop; at: Point & { far: number }; values: string[] } | null = null;
  /** The fields as a zoom or a turn found them: at its end each one it changed tells `change`, as after a drag. */
  let zoomFrom: string[] | null = null;
  const fixed = (field: HTMLInputElement): boolean => field.matches(':disabled') || field.readOnly;
  const off = (): boolean => SIDES.some((side) => fixed(fields[side]));
  const values = (): string[] => SIDES.map((side) => fields[side].value);
  const zoomed = (to: number): void => {
    if (held !== null || pinch !== null || off()) return;
    zoomFrom ??= values();
    put(zoomTo(fit(read(fields), '', limits()), to, limits()));
  };
  const zoomEnd = (): void => {
    if (zoomFrom === null) return;
    const was = zoomFrom;
    zoomFrom = null;
    SIDES.forEach((side, i) => {
      if (fields[side].value !== was[i]) tell(fields[side], 'change');
    });
  };
  /** A gesture is over: its fields as they are, or as it found them. */
  const finish = (was: string[], back: boolean): void => {
    const changed = SIDES.filter((side, i) => fields[side].value !== was[i]);
    if (back) SIDES.forEach((side, i) => writeField(fields[side], was[i] as string));
    for (const side of changed) tell(fields[side], back ? 'input' : 'change');
    draw(fit(read(fields), '', limits()));
  };
  const pinchEnd = (back: boolean): void => {
    if (pinch === null) return;
    const was = pinch.values;
    pinch = null;
    finish(was, back);
  };
  /** The same part of the image, in numbers of the image as it now lies. A drag or a pinch under way ends where it is. */
  const turnTo = (to: number): void => {
    if (to === quarters) return;
    const was = limits();
    const from = fit(read(fields), '', was);
    zoomFrom ??= (held ?? pinch)?.values ?? values();
    held = pinch = null;
    const by = to - quarters;
    quarters = to;
    pose();
    put(turnedCrop(from, by, was, limits()));
  };
  const onTurn = (event: Event): void => {
    if (event.defaultPrevented || turn === null) return;
    /** A button with no `type` would submit. */
    event.preventDefault();
    if (off() || fixed(turn)) return;
    const to = quarter(quarters + (event.currentTarget === turnLeft ? 3 : 1));
    /** Before the four, which are heard at once and are of the image as it is turned. */
    writeField(turn, String(to * 90));
    turnTo(to);
    tell(turn, 'input');
    zoomEnd();
    tell(turn, 'change');
    if (status !== null) writeText(status, (host.getAttribute('turned-text') ?? 'Turned to {degrees} degrees').replace('{degrees}', String(to * 90)));
  };
  const onInput = (event: Event): void => {
    if (turn !== null && event.target === turn) {
      if (writing) return;
      turnTo(quartersOf(turn));
      if (event.type !== 'change') return;
      /** Done typing: a quarter, whatever was typed. */
      const now = String(quarters * 90);
      if (turn.value !== now) {
        writeField(turn, now);
        tell(turn, 'input');
      }
      return zoomEnd();
    }
    if (zoom !== null && event.target === zoom) {
      sliding = event.type === 'input';
      if (sliding) return zoomed(zoom.valueAsNumber);
      zoomEnd();
      return draw(fit(read(fields), '', limits()));
    }
    const by = SIDES.find((side) => fields[side] === event.target);
    if (by === undefined || writing) return;
    const crop = fit(read(fields), by, limits());
    /** While it is typed the fields are left alone: "5" is on the way to "50". */
    if (event.type === 'change') put(crop);
    else draw(crop);
  };

  let held: { handle: string; x: number; y: number; from: Crop; values: string[] } | null = null;
  /** Focus stays where it is, no text is selected and the image is not dragged. */
  const dropDrag = dragOn(frame, {
    start: (event) => {
      const handle = (event.target as Element).getAttribute('data-handle') ?? '';
      if (off() || (handle === '' && frame.hasAttribute('data-whole'))) return false;
      const box = area.getBoundingClientRect();
      held = { handle, x: event.clientX - box.left, y: event.clientY - box.top, from: fit(read(fields), '', limits()), values: values() };
      return true;
    },
    move: (event) => {
      /** A second finger came: this one goes on in the pinch, and stays captured. */
      if (held === null) return pinch !== null;
      const { handle, x, y, from } = held;
      /** Read at each move, before anything is written: a scroll moves the image under the pointer. */
      const box = area.getBoundingClientRect();
      put(drag(from, handle, (100 * (event.clientX - box.left - x)) / box.width, (100 * (event.clientY - box.top - y)) / box.height, limits()));
      return true;
    },
    end: (back) => {
      if (held === null) return pinchEnd(back);
      const { values: was } = held;
      held = null;
      finish(was, back);
    },
  });

  /**
   * A pinch, from pointer events alone. A finger's are sent to what it came down on, so all of them pass the image on their way up. Nothing is heard
   * of a finger but its coming until one is down. Where one of two lifts, the pinch is over, and the other does nothing until a second comes again: no jump.
   */
  const fingers = new Map<number, PointerEvent>();
  const hand = (): Point & { far: number } => {
    const [a, b] = [...fingers.values()] as [PointerEvent, PointerEvent];
    /** Read at each move, as in a drag. */
    const box = area.getBoundingClientRect();
    return {
      x: (100 * ((a.clientX + b.clientX) / 2 - box.left)) / box.width,
      y: (100 * ((a.clientY + b.clientY) / 2 - box.top)) / box.height,
      far: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    };
  };
  const onFinger = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || fingers.size > 1) return;
    fingers.set(event.pointerId, event);
    if (fingers.size === 1) {
      for (const type of FINGER) area.addEventListener(type, onFingers);
      return;
    }
    if (off()) return;
    zoomEnd();
    pinch = { from: fit(read(fields), '', limits()), at: hand(), values: held?.values ?? values() };
    held = null;
  };
  const onFingers = (event: PointerEvent): void => {
    if (!fingers.has(event.pointerId)) return;
    if (event.type === 'pointermove') {
      fingers.set(event.pointerId, event);
      if (pinch === null) return;
      /** Turned off meanwhile: what was written stays, and nothing more is. */
      if (off()) return pinchEnd(false);
      const { from, at } = pinch;
      const to = hand();
      return put(/*@__NOINLINE__*/ pinched(from, (zoomOf(from) * to.far) / at.far, at, to, limits()));
    }
    fingers.delete(event.pointerId);
    if (fingers.size === 0) for (const type of FINGER) area.removeEventListener(type, onFingers);
    pinchEnd(event.type === 'pointercancel');
  };

  /** What is sent is what the frame shows: with a `ratio` or a `min-width` the served numbers may not be a crop it allows. */
  const redraw = (): void => {
    if (held !== null || pinch !== null) return;
    /** A turn that was served, reset or restored came with its own four numbers: they are of that turn already. */
    quarters = quartersOf(turn);
    pose();
    const crop = fit(read(fields), '', limits());
    if (image.naturalWidth === 0) draw(crop);
    else put(crop);
  };
  /**
   * Ctrl with the wheel over the image zooms, which is also what a trackpad's pinch sends in Chromium and Firefox (Safari's is a
   * gesture event, not heard here); the wheel alone is the page's scroll. A line or a page of a wheel counts as the pixels it scrolls.
   * The gesture ends when the wheel has been still a while. The listener cannot be passive, so an engine waits for the page before it
   * scrolls under the image: chosen, as it is over the image alone, and only while the cropper is served.
   */
  let still = 0;
  const onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey || held !== null || pinch !== null || off()) return;
    event.preventDefault();
    zoomed(zoomOf(fit(read(fields), '', limits())) * Math.exp(-wheelPixels(event) / 250));
    win.clearTimeout(still);
    still = win.setTimeout(zoomEnd, 300);
  };
  const dropReset = onReset(host, () => fields.left.form, redraw);
  const observer = new win.MutationObserver(redraw);
  observer.observe(host, { attributes: true, attributeFilter: ['ratio', 'min-width'] });
  /** Written hidden, since with no script they do nothing. */
  const marks = turn === null ? null : /*@__NOINLINE__*/ borrow();
  const spoken = status?.textContent ?? '';
  for (const button of [turnLeft, turnRight]) {
    if (button === null) continue;
    marks?.write(button, 'hidden', null);
    button.addEventListener('click', onTurn);
  }
  area.append(frame);
  redraw();
  image.addEventListener('load', redraw);
  host.addEventListener('input', onInput);
  host.addEventListener('change', onInput);
  area.addEventListener('wheel', onWheel, { passive: false });
  area.addEventListener('pointerdown', onFinger);
  return () => {
    held = pinch = null;
    win.clearTimeout(still);
    area.removeEventListener('pointerdown', onFinger);
    for (const type of FINGER) area.removeEventListener(type, onFingers);
    for (const button of [turnLeft, turnRight]) button?.removeEventListener('click', onTurn);
    marks?.giveBack();
    if (status !== null && status.textContent !== spoken) writeText(status, spoken);
    if (turn !== null) host.setAttribute(MARK, '');
    area.removeEventListener('wheel', onWheel);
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
      adoptOwnSheet(host, SHEET, RULES);
      host.setAttribute(MARK, '');
      const release = serveFound(
        host,
        () => {
          const { fields, ...parts } = partsIn(host);
          return { ...parts, ...fields };
        },
        () => {
          const parts = partsIn(host);
          return parts.missing === '' ? serve(host, parts.area as HTMLElement, parts.image as HTMLImageElement, parts) : null;
        },
        () => {
          if (!__DEV__) return;
          const { missing, turn } = partsIn(host);
          if (__DEV__ && host.querySelector('[data-vera-part="picture"]') !== null) warnOnce('image-cropper', `<${host.localName}>`, 'image-cropper-old-part', __DEV__ && PROSE['image-cropper-old-part']());
          else if (missing !== '') console.warn(diagnostic('image-cropper', `<${host.localName}>`, 'image-cropper-parts', __DEV__ && PROSE['image-cropper-parts'](missing)));
          if (turn === null && host.querySelector('[data-vera-part="turn-left"],[data-vera-part="turn-right"]') !== null)
            console.warn(diagnostic('image-cropper', `<${host.localName}>`, 'image-cropper-no-turn', __DEV__ && PROSE['image-cropper-no-turn']()));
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
