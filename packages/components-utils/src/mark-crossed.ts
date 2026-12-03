/**
 * **A popup that runs the other way than the page, placed by its sheet alone**: a right-to-left part of a left-to-right page, or the reverse.
 *
 * Firefox 159 (Windows) misplaces every form of `position-area` there, by up to the window's width. `markCrossed` marks such a popup before it
 * shows, and `crossedRules` places the marked one by `anchor()` insets, from its own start. No hook, and nothing runs while it shows. Read on plain
 * popups, four sides, near both sides of the window and in its middle, 80 and 400 px high: 0 of 72 misplaced on each side, on Chromium, Firefox and WebKit.
 */

/** The mark. A node keeps it after it closed, so one that fades out stays where it is; a component that is released takes it off. */
export const CROSSED = 'data-vera-crossed';

/** Before the popup shows. One the page places, by a `position-area` of its own or by none at all, is not marked. */
export const markCrossed = (popup: HTMLElement): void => {
  const view = popup.ownerDocument.defaultView as Window & typeof globalThis;
  popup.removeAttribute(CROSSED);
  const style = view.getComputedStyle(popup);
  const area = () => style.getPropertyValue('position-area');
  /** '' is an engine without it. */
  if (style.direction === view.getComputedStyle(popup.ownerDocument.documentElement).direction || area() === '' || area() === 'none') return;
  popup.setAttribute(CROSSED, '');
  if (area() !== 'none') popup.removeAttribute(CROSSED);
};

type Placement = 'block-end' | 'block-start' | 'inline-start' | 'inline-end';

/** From the popup's own start, under, above and beside. Physical down the page, as the popup opens over a page in horizontal lines. */
const SIDES: Record<Placement, string> = {
  'block-end': 'top:anchor(bottom);inset-inline-start:anchor(self-start)',
  'block-start': 'bottom:anchor(top);inset-inline-start:anchor(self-start)',
  'inline-end': 'top:anchor(top);inset-inline-start:anchor(self-end)',
  'inline-start': 'top:anchor(top);inset-inline-end:anchor(self-start)',
};

/** The last two slide one that fits on neither side into view, as `position-area` does. */
const TRIES = 'flip-block,flip-inline,flip-block flip-inline,--vera-slide,flip-inline --vera-slide';

/**
 * @param popup The selector of the popup, which must outweigh the rules its sheet places it by; those leave its insets `auto`
 * @param first The side it takes with no `data-placement`
 * @param hovered A layer of `hoverLayer`: its trigger is its source, so its anchor is the implicit one, which `anchor()` finds by `position-anchor: auto`
 *   alone once there is no `position-area`. Beside its trigger it is in the middle of it; above and below it starts where the trigger starts: centered
 *   there, Firefox misplaces it too
 * @param end Above and below it ends where its target ends, in place of starting where it starts
 */
export const crossedRules = (popup: string, first: Placement, hovered = false, end = false): string => {
  const marked = `${popup}[${CROSSED}]`;
  const rule = (side: Placement): string =>
    hovered && side.startsWith('inline')
      ? `inset:auto;inset-inline-${side === 'inline-end' ? 'start:anchor(self-end)' : 'end:anchor(self-start)'};align-self:anchor-center;position-try-fallbacks:flip-inline`
      : `inset:auto;${end ? SIDES[side].replace('inset-inline-start:anchor(self-start)', 'inset-inline-end:anchor(self-end)') : SIDES[side]};position-try-fallbacks:${TRIES}`;
  return (
    '@position-try --vera-slide{top:auto;bottom:0}' +
    `:where(${marked}){position-area:none${hovered ? ';position-anchor:auto' : ''}}${marked}{${rule(first)}}` +
    (Object.keys(SIDES) as Placement[])
      .filter((side) => side !== first)
      .map((side) => `${marked}[data-placement="${side}"]{${rule(side)}}`)
      .join('')
  );
};
