/**
 * **A popup's marks while it shows, and the place of one that runs the other way than the page.**
 *
 * **A closed popup holds no `position-area` and no fallbacks.** With either, on one closed popup, a computed style read after a restyling lays
 * the page out (Chromium 159: 20 layouts in 20 reads, against 0 or 1 without; `anchor-size()` does it too). So a sheet writes them behind
 * `PLACING`: an open popup, or one `markPlaced` marked, from before it shows until it has faded out. A mark can outlast that, where no closing is
 * heard: a tooltip, popover or hover-card taken off the page while it is open, an opening the page cancels, a mark that came in the markup. It goes at
 * the next closing, and costs speed alone until then, never the place.
 *
 * **One in a right-to-left part of a left-to-right page, or the reverse**, is placed by its sheet alone: Firefox 159 (Windows) misplaces every
 * form of `position-area` there, by up to the window's width. It has a second mark, and `crossedRules` places it by `anchor()` insets, from its
 * own start. No hook, and nothing runs while it shows. Read on plain popups, four sides, near both sides of the window and in its middle, 80 and
 * 400 px high: 0 of 72 misplaced on each side, on Chromium, Firefox and WebKit.
 */

/** On from before it shows until its closing has ended: one that the page fades out is no longer `:popover-open` and must stay where it is. */
const PLACED = 'data-vera-placed';

/** It runs the other way than the page. On and off with `PLACED`. */
const CROSSED = 'data-vera-crossed';

/** What a popup's selector ends in where a rule places it by its anchor. */
export const PLACING = `:is(:popover-open,[${PLACED}])`;

/** Takes both marks off: at the end of a closing, and where a component gives the popup back. */
export const unmarkPlaced = (popup: HTMLElement): void => {
  popup.removeAttribute(PLACED);
  popup.removeAttribute(CROSSED);
  popup.removeEventListener('toggle', onToggle);
};

/** Asked again after each motion: one that opened and closed meanwhile fades out a second time. */
const leave = (popup: HTMLElement): void => {
  const moving = (popup.getAnimations?.() ?? []).filter((motion) => motion.playState === 'running').map((motion) => motion.finished);
  if (moving.length === 0) unmarkPlaced(popup);
  else
    void Promise.allSettled(moving).then(() => {
      if (!popup.matches(':popover-open')) leave(popup);
    });
};

const onToggle = (event: Event): void => {
  if ((event as ToggleEvent).newState !== 'open') leave(event.currentTarget as HTMLElement);
};

/**
 * Before the popup shows, by whatever opens it. The directions are read while it holds no `position-area`, so the read costs the styles the
 * showing needs anyway and no layout. One the page places, by a `position-area` of its own or by none at all, is not marked as crossed.
 */
export const markPlaced = (popup: HTMLElement): void => {
  const view = popup.ownerDocument.defaultView as Window & typeof globalThis;
  popup.removeAttribute(CROSSED);
  const style = view.getComputedStyle(popup);
  const isCrossed = style.direction !== view.getComputedStyle(popup.ownerDocument.documentElement).direction;
  popup.setAttribute(PLACED, '');
  /** One function, so a popup opened again has one listener. */
  popup.addEventListener('toggle', onToggle);
  const area = () => style.getPropertyValue('position-area');
  /** '' is an engine without it. */
  if (!isCrossed || area() === '' || area() === 'none') return;
  popup.setAttribute(CROSSED, '');
  if (area() !== 'none') popup.removeAttribute(CROSSED);
};

/** As it closes: one that was open before our script came has no mark yet, and would leave its place where the page fades it out. */
export const keepPlaced = (popup: HTMLElement): void => {
  if (!popup.hasAttribute(PLACED)) markPlaced(popup);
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
 * @param first The side it takes with no attribute of its own
 * @param hovered A layer of `hoverLayer`: its trigger is its source, so its anchor is the implicit one, which `anchor()` finds by `position-anchor: auto`
 *   alone once there is no `position-area`. Beside its trigger it is in the middle of it; above and below it starts where the trigger starts: centered
 *   there, Firefox misplaces it too
 * @param end Above and below it ends where its target ends, in place of starting where it starts
 * @param on That attribute's selector, by the side it says
 */
export const crossedRules = (popup: string, first: Placement, hovered = false, end = false, on = (side: Placement): string => `[data-placement="${side}"]`): string => {
  const marked = `${popup}[${CROSSED}]`;
  const rule = (side: Placement): string =>
    hovered && side.startsWith('inline')
      ? `inset:auto;inset-inline-${side === 'inline-end' ? 'start:anchor(self-end)' : 'end:anchor(self-start)'};align-self:anchor-center;position-try-fallbacks:flip-inline`
      : `inset:auto;${end ? SIDES[side].replace('inset-inline-start:anchor(self-start)', 'inset-inline-end:anchor(self-end)') : SIDES[side]};position-try-fallbacks:${TRIES}`;
  return (
    '@position-try --vera-slide{top:auto;bottom:0}' +
    `:where(${marked}){position-area:none${hovered ? ';position-anchor:auto' : ''}}${marked}{${rule(first)}}` +
    (Object.keys(SIDES) as Placement[])
      .filter((each) => each !== first)
      .map((each) => `${marked}${on(each)}{${rule(each)}}`)
      .join('')
  );
};
