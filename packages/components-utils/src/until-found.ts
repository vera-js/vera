/** **Whether find-in-page can open what is `hidden="until-found"`**: the event and the way it is hidden, both. */
export const opensByFind = (node: Element): boolean => 'onbeforematch' in node && typeof CSS !== 'undefined' && CSS.supports('content-visibility', 'hidden');

/**
 * **What a display rule is keyed on, so `hidden` still hides** (append inside the rule's own `:where()`): an author
 * rule that sets `display` outranks the engine's `[hidden]{display:none}`, so a sheet that gives a root or a part a
 * display would keep a hidden one on the page. Keyed this way the rule never matches a hidden element, and the engine's
 * own rule hides it, with no re-hide rule after it; `hidden="until-found"` keeps the box (the engine hides its content,
 * not the box, so find-in-page can open it). Inside `:where()` it adds no specificity, so a page's rule wins: in a document any in no layer, in a shadow root
 * any with a weight.
 */
export const SHOWN = ':is(:not([hidden]),[hidden="until-found"])';
