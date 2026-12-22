/**
 * **What Tab can stop on**, for a component that asks whether a box can be reached by the keyboard through something inside
 * it. A disabled control, a hidden input and `tabindex="-1"` take no Tab, so a box holding only those still needs a stop
 * of its own. Not asked here: whether the node is laid out, which costs a layout for each.
 */
export const TABBABLE =
  ':is(a[href],area[href],button:enabled,input:enabled:not([type="hidden" i]),select:enabled,textarea:enabled,summary,iframe,audio[controls],video[controls],' +
  '[contenteditable]:not([contenteditable="false" i]),[tabindex]):not([tabindex^="-"])';
