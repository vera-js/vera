/**
 * **Device tilt as a pointer source** (`tilt-x`, `tilt-y`; Brian, 2026-12-20: "all with device tilt"), shared by the CSS
 * pointer driver and classic's: one `deviceorientation` reading becomes a 0–1 per axis, over ±45° around the pose the
 * device was in at the first reading.
 *
 * - **In the screen's frame**: `gamma` (left–right) and `beta` (front–back) are the device's axes, and a turned phone
 *   swaps them and their signs, so the screen's rotation (`screen.orientation.angle`) maps them back to the screen's
 *   x and y. Without it, `tilt-x` would move a card vertically on a phone held landscape.
 * - **Relative to the first reading**: a phone held to read sits near `beta` 40–70°, not 0, so absolute angles would pin
 *   `tilt-y` at 1. The first reading is the neutral pose, and it is taken again when the page becomes visible or the
 *   screen turns. The cost: a first reading taken mid-motion starts the card off its center until the next re-take.
 * - **A reading with no angles** (desktop Chromium fires one with `null`s) is not a reading: nothing is written.
 * - **Available** where the page has `DeviceOrientationEvent` and no fine hovering pointer: with a mouse, the chain's
 *   pointer sources win (a desktop has the event type but no sensor). Safari fires readings only after the page asked
 *   `DeviceOrientationEvent.requestPermission()` in a tap; the drivers never ask, so until a page does, a tilt source
 *   rests at its center.
 */

/** The device's last reading in the screen's frame, its neutral pose, and whether that pose is taken. */
export type Tilt = { x: number; y: number; bx: number; by: number; set: boolean };

export const tilt = (): Tilt => ({ x: 0, y: 0, bx: 0, by: 0, set: false });

/** The two tokens, as the source chain names them; each rests at its center. */
export const isTilt = (source: string): boolean => source === 'tilt-x' || source === 'tilt-y';

/** Whether a tilt source is this page's: the event type exists and no fine hovering pointer does. */
export const tiltAvailable = (view: Window, fine: boolean): boolean => !fine && 'DeviceOrientationEvent' in view;

/** One reading into `t`, in the screen's frame; false (nothing written) for a reading with no angles. */
export const readTilt = (t: Tilt, event: DeviceOrientationEvent, view: Window): boolean => {
  const b = event.beta;
  const g = event.gamma;
  if (b === null || g === null) return false;
  const a = view.screen.orientation?.angle ?? 0;
  const x = a === 90 ? b : a === 180 ? -g : a === 270 ? -b : g;
  const y = a === 90 ? -g : a === 180 ? -b : a === 270 ? g : b;
  if (!t.set) {
    t.set = true;
    t.bx = x;
    t.by = y;
  }
  t.x = x - t.bx;
  t.y = y - t.by;
  return true;
};

/** A tilt source's progress: ±45° from the neutral pose over 0–1, clamped. */
export const tiltValue = (t: Tilt, source: string): number => {
  const v = ((source === 'tilt-x' ? t.x : t.y) + 45) / 90;
  return v < 0 ? 0 : v > 1 ? 1 : v;
};
