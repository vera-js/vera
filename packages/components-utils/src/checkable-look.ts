/**
 * **What the checkbox's look and the switch's look share: the selector, the 24px target, print and the failed check.**
 * Each is drawn on the author's own input (`appearance: none`) and keyed on the mark the element writes onto it (or the
 * author writes, for the look alone), never on a tag or on a bare `input`; every selector is `:where()`, so a page's rule wins: in a document any in no
 * layer, in a shadow root any with a weight. No token is read here: each look reads its own, so each bundle carries only the ones it uses.
 *
 * **The hit area is the input's own box, at least 24 × 24 CSS px** (WCAG 2.2, 2.5.8): the visible box is drawn on the
 * padding box, and a transparent border makes up the rest (`max(…, 13px − half the visible size)`), so a small font
 * keeps a 24px target and a large one grows past it. 13px, not 12: Chromium 159 rounds a border width down to whole
 * pixels, so a 4.5px ring drew 4 and the target read 23px; a pixel more per side keeps it at 24 or above after the
 * rounding. The input takes the page's font size (an input does not inherit it: the UA's is 13.33px), so the box
 * scales with its label's text. The ring the focus outline would otherwise sit outside is taken back by a negative
 * `outline-offset` of the same width.
 */

/** The input marked `mark`, unless it or the host's copy says `data-vera-look="none"`; `state` is a pseudo-class. */
export const checkableOn = (mark: string, state = ''): string => `:where(input[${mark}]:not([data-vera-look="none"])${state})`;

/** The ring of transparent border that grows a visible box of `size` to a 24px target: one side's width. */
export const checkableRing = (size: string): string => `max(.1875em,calc(13px - ${size} / 2))`;

/** Browsers leave backgrounds out of what they print, and all of a control is one. Chrome before 136 has the prefixed name alone. */
export const CHECKABLE_PRINTED = '-webkit-print-color-adjust:exact;print-color-adjust:exact';

/** The state a field's check or the platform's own has found wrong. */
export const CHECKABLE_WRONG = ':is([aria-invalid="true"],:user-invalid)';
