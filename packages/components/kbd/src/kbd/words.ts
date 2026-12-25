/** **How a symbol is spoken, and what the page's own combination is found by**, apart from the look, so `./plain` carries none of it. */

/**
 * A symbol key's word, spoken from the alt text of empty generated content (`content: "" / …`): never shown, never
 * copied. The trailing space keeps the words apart ("Shift Command K", not "ShiftCommandK", measured). Zero specificity,
 * so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. Keyed on our own attributes, never the tag: under
 * `defineAs('my-kbd')` a tag selector matched nothing and every symbol was silent (a browser row). And on `data-vera-kbd`, the mark every key this element
 * writes carries: part names are one vocabulary shared by every component, so a rule on the name alone would speak a word on another component's `key` part
 * (a browser row).
 */
export const WORDS = ':where([data-vera-part="key"][data-vera-kbd][data-vera-word])::before{content:"" / attr(data-vera-word) " "}';

/** A combination of the page's own: it says its keys. */
export const COMBO = 'kbd[data-vera-kbd][data-vera-keys]';
/** What a key may be in, by which its look is off: either, since the two sheets may be on one page. */
export const AROUND = `:is(vera-kbd,${COMBO})`;
