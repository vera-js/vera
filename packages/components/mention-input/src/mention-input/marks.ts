/**
 * **The mentions marked in the field: a layer over it.** The field stays the author's own and its value plain text; the layer
 * holds the same text, laid out as the field lays it out (its text styles copied, as the caret's mirror has them, as wide as its
 * room less its scroll bar, scrolled as it is), transparent but for a tint under each mention. It takes no pointer and is hidden
 * from assistive technology: the field is read and edited as it is. With no mention it is hidden.
 */
import { COPIED } from './caret.js';

/** A mention's place in the value: from its trigger to the end of its name. */
export type Span = { start: number; end: number };

export type Marks = {
  layer: HTMLElement;
  /** The value with these mentions, drawn where it differs from the last drawing, and laid over the field. */
  draw: (spans: readonly Span[]) => void;
  /** Scrolled as the field is. */
  scroll: () => void;
  release: () => void;
};

export const createMarks = (host: HTMLElement, field: HTMLTextAreaElement | HTMLInputElement, mark: string): Marks => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const lines = field.localName === 'textarea';
  const layer = doc.createElement('div');
  for (const [name, value] of [[mark, 'marks'], ['data-vera-part', 'marks'], ['aria-hidden', 'true'], ['hidden', '']]) layer.setAttribute(name, value);
  /** An input's one line is in the middle of its height, as the engine draws it. */
  const text = lines ? layer : layer.appendChild(doc.createElement('span'));
  layer.style.whiteSpace = lines ? 'pre-wrap' : 'pre';
  /** By the sheet, on this mark: a display written inline would beat its rule for `hidden`. */
  if (!lines) layer.setAttribute(`${mark}-line`, '');
  host.append(layer);
  let drawn = '';

  const scroll = (): void => {
    if (layer.hidden) return;
    layer.scrollTop = field.scrollTop;
    layer.scrollLeft = field.scrollLeft;
  };
  /** Over the field's box, against the host (a positioned block), in unscaled pixels. */
  const fit = (): void => {
    if (layer.hidden) return;
    const style = win.getComputedStyle(field);
    for (const name of COPIED) layer.style[name] = style[name];
    const box = field.getBoundingClientRect();
    const from = host.getBoundingClientRect();
    const scale = Math.abs(box.width - field.offsetWidth) < 1 || field.offsetWidth === 0 ? 1 : box.width / field.offsetWidth;
    const across = field.offsetWidth - field.clientWidth - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
    const down = field.offsetHeight - field.clientHeight - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth);
    layer.style.left = `${(box.left - from.left) / scale - host.clientLeft}px`;
    layer.style.top = `${(box.top - from.top) / scale - host.clientTop}px`;
    layer.style.width = `${field.offsetWidth - across}px`;
    layer.style.height = `${field.offsetHeight - down}px`;
    scroll();
  };
  const sized = win.ResizeObserver === undefined ? null : new win.ResizeObserver(fit);
  sized?.observe(field);
  /** The host too: what moves the field mostly resizes the host. A field that moves inside it alone is fitted at the next draw. */
  sized?.observe(host);

  return {
    layer,
    draw: (spans) => {
      layer.hidden = spans.length === 0;
      if (layer.hidden) return;
      const { value } = field;
      const key = `${spans.map(({ start, end }) => `${start},${end}`).join(' ')}\n${value}`;
      if (key !== drawn) {
        drawn = key;
        const parts: (string | Node)[] = [];
        let at = 0;
        for (const { start, end } of spans) {
          parts.push(value.slice(at, start));
          const each = doc.createElement('mark');
          each.textContent = value.slice(start, end);
          parts.push(each);
          at = end;
        }
        /** A last line break keeps its line: with nothing after it, pre-wrap lays out none. */
        parts.push(`${value.slice(at)}\u200b`);
        text.replaceChildren(...parts);
      }
      fit();
    },
    scroll,
    release: () => {
      sized?.disconnect();
      layer.remove();
    },
  };
};
