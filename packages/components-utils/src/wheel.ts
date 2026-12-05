/**
 * **A wheel's vertical turn in pixels, whatever unit the engine reported it in.** Firefox reports a mouse wheel in lines
 * (`deltaMode` 1, about 3 a notch) where Chromium and WebKit report about 100 pixels, so a zoom read from `deltaY` alone is
 * some thirty times slower there. A line counts as 16 pixels and a page as 400, as the engines that convert do.
 *
 * @param event The wheel event
 * @returns Its `deltaY` in pixels
 */
export const wheelPixels = ({ deltaY, deltaMode }: Pick<WheelEvent, 'deltaY' | 'deltaMode'>): number =>
  deltaY * (deltaMode === 1 ? 16 : deltaMode === 2 ? 400 : 1);
