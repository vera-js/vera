/**
 * Scrolls `box` by `by` on one axis, and never short of it. WebKit truncates a fractional scroll position and Chromium
 * rounds it to a pixel of the display, so a scroll by the exact gap that would bring a row to the edge leaves it cut by up
 * to a pixel. The position is read back, and one more pixel taken where it fell short: rounding the gap up instead still
 * cuts rows where the display's scale is 125, 150, 175 or 250% (Chromium 159, Windows). A shortfall of a pixel or more is
 * no rounding (the box is at its end, or a page's smooth scroll has not started), and is left alone.
 */
export const scrollWhole = (box: Element, axis: 'scrollTop' | 'scrollLeft', by: number): void => {
  if (by === 0) return;
  const to = box[axis] + by;
  box[axis] = to;
  const short = (to - box[axis]) * Math.sign(by);
  if (short > 0.02 && short < 1) box[axis] += Math.sign(by);
};
