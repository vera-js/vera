/**
 * **`tilt` — the device's tilt as pointer sources, its own module** (`@verajs/motion/tilt`; Brian, 2026-12-20: "tilt can
 * be it's own thing outside of kinetics - it's unique enough"). Wired beside the CSS pointer driver,
 * `wireDirectives([motionHost, pointer, tilt])`, in any order, it contributes the kernel seam `'motion-pointer-source'`:
 * the tokens `tilt-x` and `tilt-y`, whether the page has them, and the drive of each element that takes one.
 *
 * The reading is `../tilt.ts`'s: the screen's frame (`screen.orientation.angle`), the neutral pose taken at the first
 * reading and again when the page comes back or the screen turns, a reading with no angles skipped. Each element settles
 * toward its target by the pointer driver's time constant and writes `--vm-p` as that driver does. A window's listeners
 * are attached with its first element and removed with its last, and while the visitor asks for less motion.
 */
import { readTilt, tilt as reading, tiltValue, type Tilt } from '../tilt.js';
import type { MotionKernelSeams, MotionPointerSource } from '../types.js';
import { whileAllowed } from './allowed.js';
import { needsKernel } from './kernel.js';

/** One element: its token, its settle's time constant (seconds; 0 = none) and where it is now. */
type Member = { readonly token: string; readonly tau: number; p: number };

/** Per window: one reading, its elements and its listeners (page-wide state, as the pointer driver's scopes). */
type View = { readonly members: Map<HTMLElement, Member>; readonly end: () => void };
const views = new Map<Window, View>();

const open = (view: Window): View => {
  let frame = 0;
  let last = 0;
  const device: Tilt = reading();
  const members = new Map<HTMLElement, Member>();
  /** One frame: each element settles toward its tilt by the time since the last frame; more only while one settles. */
  const paint = (now: number): void => {
    const dt = last ? (now - last) / 1000 : 1 / 60;
    frame = 0;
    let settling = false;
    for (const [element, m] of members) {
      const target = tiltValue(device, m.token);
      m.p = !m.tau || Math.abs(target - m.p) < 1e-3 ? target : m.p + (target - m.p) * (1 - Math.exp(-dt / m.tau));
      if (m.p !== target) settling = true;
      element.style.setProperty('--vm-p', String(m.p));
    }
    last = settling ? now : 0;
    if (settling) frame = requestAnimationFrame(paint);
  };
  const turn = (event: DeviceOrientationEvent): void => {
    /** A call, not pasted here: terser would paste its one caller's body as a function made per reading. */
    if (/*@__NOINLINE__*/ readTilt(device, event, view)) frame ||= requestAnimationFrame(paint);
  };
  /** The neutral pose is taken again when the page comes back or the screen turns. */
  const retake = (): void => void (device.set = false);
  const entry: View = {
    members,
    end: whileAllowed(view, () => {
      view.addEventListener('deviceorientation', turn as EventListener);
      view.document.addEventListener('visibilitychange', retake);
      view.screen.orientation?.addEventListener('change', retake);
    }, () => {
      view.removeEventListener('deviceorientation', turn as EventListener);
      view.document.removeEventListener('visibilitychange', retake);
      view.screen.orientation?.removeEventListener('change', retake);
      cancelAnimationFrame(frame);
      frame = last = 0;
      /** The device may be held another way by the time motion is allowed again. */
      retake();
      for (const [element, m] of members) element.style.setProperty('--vm-p', String((m.p = 0.5)));
    }),
  };
  views.set(view, entry);
  return entry;
};

/**
 * Safari sends tilt readings only after the page asks in a tap; no motion module asks. Said once per document: the flag
 * sits on the realm's own document under a `Symbol.for` key, so a second copy of this module on the page shares it and
 * an iframe running its own copy counts apart. A realm with no document (a server import, a worker) says nothing.
 */
const named = (problem: (code: string, args: readonly string[]) => void): void => {
  if (typeof globalThis.document !== 'object'
    || typeof (globalThis.DeviceOrientationEvent as { requestPermission?: unknown } | undefined)?.requestPermission !== 'function') return;
  const said = globalThis.document as unknown as Record<symbol, true | undefined>;
  const key = Symbol.for('vera.motion.tilt-permission');
  if (said[key]) return;
  said[key] = true;
  problem('motion-tilt-permission', []);
};

const source: MotionPointerSource = {
  tokens: ['tilt-x', 'tilt-y'],
  /** The event type exists and no fine hovering pointer does (a desktop has the type and no sensor). */
  available: (view, fine) => !fine && 'DeviceOrientationEvent' in view,
  start(element, token, tau) {
    const view = element.ownerDocument.defaultView!;
    (views.get(view) ?? open(view)).members.set(element, { token, tau, p: 0.5 });
  },
  stop(element) {
    for (const [view, entry] of views) {
      if (!entry.members.delete(element) || entry.members.size) continue;
      entry.end();
      views.delete(view);
    }
  },
  named: __DEV__ ? named : undefined,
};

/** **`tilt` — wire it with the host and the CSS pointer driver, in any order.** */
export const tilt = (seams: MotionKernelSeams): void => {
  if (__DEV__) needsKernel(seams);
  seams.contribute('motion-pointer-source', source);
};
