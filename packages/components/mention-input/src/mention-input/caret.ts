/**
 * **Where a place in a field's text is on the screen.** A textarea tells no caret position, so the text is laid out once more,
 * unseen, in a box with the same size and the same computed styles, and a range over one letter there is measured. The box
 * is made for one reading and taken away. On Chromium 159, Firefox 159 and Playwright's WebKit 27 (Windows) real presses
 * 2 px short of half a letter from what it says put the caret at that letter, in a scrolled field too.
 */

export const COPIED = ['direction', 'fontFamily', 'fontFeatureSettings', 'fontKerning', 'fontSize', 'fontStretch', 'fontStyle', 'fontVariant', 'fontVariationSettings', 'fontWeight', 'letterSpacing', 'lineHeight', 'overflowWrap', 'paddingBottom', 'paddingLeft', 'paddingRight', 'paddingTop', 'borderBottomWidth', 'borderLeftWidth', 'borderRightWidth', 'borderTopWidth', 'tabSize', 'textAlign', 'textIndent', 'textTransform', 'wordBreak', 'wordSpacing'] as const;

/** From the field's border box, in its own unscaled pixels, as if the field were not scrolled. */
export type Spot = { x: number; y: number; width: number; height: number };

/** The letter at `index`. `holder` is where the box is put: a positioned element of ours. */
export const spotOf = (field: HTMLTextAreaElement | HTMLInputElement, index: number, holder: Element): Spot => {
  const doc = field.ownerDocument;
  const win = doc.defaultView as Window;
  const style = win.getComputedStyle(field);
  const lines = field.localName === 'textarea';
  /** In a box of no size that hides what leaves it, so the page grows no scroll bar. */
  const clip = doc.createElement('div');
  clip.setAttribute('aria-hidden', 'true');
  clip.style.cssText = 'position:absolute;top:0;left:0;width:0;height:0;overflow:hidden;visibility:hidden';
  const mirror = clip.appendChild(doc.createElement('div'));
  for (const name of COPIED) mirror.style[name] = style[name];
  mirror.style.position = 'absolute';
  mirror.style.borderStyle = 'solid';
  mirror.style.boxSizing = 'border-box';
  mirror.style.whiteSpace = lines ? 'pre-wrap' : 'pre';
  const box = field.getBoundingClientRect();
  const scale = Math.abs(box.width - field.offsetWidth) < 1 || field.offsetWidth === 0 ? 1 : box.width / field.offsetWidth;
  /** The room inside, less the scroll bar, which the mirror does not have. */
  const bars = field.offsetWidth - field.clientWidth - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
  mirror.style.width = `${box.width / scale - bars}px`;
  /** What comes after the letter's own line moves nothing above it. */
  const ending = field.value.indexOf('\n', index);
  const head = ending < 0 ? field.value : field.value.slice(0, ending);
  const text = mirror.appendChild(doc.createTextNode(head));
  /** Whole before it goes in: the element hears what changes in its host, and knows this by its mark alone. */
  holder.append(clip);
  const range = doc.createRange();
  range.setStart(text, index);
  range.setEnd(text, Math.min(index + 1, text.length));
  const at = range.getBoundingClientRect();
  const from = mirror.getBoundingClientRect();
  clip.remove();
  return {
    x: (at.left - from.left) / scale,
    /** An input's one line is in the middle of it, whatever its height. */
    y: lines ? (at.top - from.top) / scale : 0,
    width: at.width / scale,
    height: lines ? at.height / scale : field.offsetHeight,
  };
};
