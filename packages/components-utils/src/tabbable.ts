/** Neither taken out of the Tab order by its author nor disabled, by itself or by a fieldset. */
const ON = ':not([tabindex^="-"]):not(:disabled)';

/**
 * **What Tab can stop on**, for a component that asks whether a box can be reached by the keyboard through something inside
 * it. A disabled control, a hidden input and `tabindex="-1"` take no Tab, so a box holding only those still needs a stop
 * of its own.
 *
 * Not asked here, so each is counted as a stop though Tab passes it: a node that is not laid out (asking costs a layout for
 * each), one in an `inert` part, and a `summary` that is not its details' first. Not seen: a control in the shadow root of a
 * component inside, which leaves the box one stop more than it needs.
 *
 * A flat list on purpose: jsdom's selector parser throws at the shorter `:is(…):not(…)`.
 */
export const TABBABLE =
  `a[href]${ON},area[href]${ON},button${ON},input${ON}:not([type="hidden" i]),select${ON},textarea${ON},summary${ON},iframe${ON},` +
  `audio[controls]${ON},video[controls]${ON},[contenteditable]${ON}:not([contenteditable="false" i]),[tabindex]${ON}`;
