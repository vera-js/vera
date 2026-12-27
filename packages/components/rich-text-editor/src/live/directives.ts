/**
 * **The directives in a page's text**, `data-vd-*` and a namespaced kernel's `data-<name>-vd-*`. They stay with the text as any attribute does, and never reach the
 * editor's own elements. Under a `data-vd-untrusted` they may not be there at all: the page says that nothing below it is its own.
 *
 * That no engine answers for a name is no proof that none reads it: an older one, the full engine and a namespaced kernel say nothing, and a text is often shown on
 * another page. So silence drops nothing, and only development speaks of it.
 */
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

const UNTRUSTED = 'data-vd-untrusted';

/** The marker itself is none: it starts nothing. */
export const isDirective = (name: string): boolean => name !== UNTRUSTED && /^data-(?:.+-)?vd-./.test(name);

/**
 * Whether the marker is on `element` or above it, through shadow roots, as the kernel looks for it. By the platform's own methods, called and not asked for: a form around the
 * editor gives its named fields in place of its own properties, so one with a field `parentNode` had no end, or no marker above it.
 */
export const isUntrusted = (element: Element): boolean => {
  for (let at: Element | undefined = element; at !== undefined; ) {
    if (Element.prototype.closest.call(at, `[${UNTRUSTED}]`) !== null) return true;
    const root: Node = Node.prototype.getRootNode.call(at);
    /** A document is asked for nothing: a picture may have the name. */
    at = Reflect.get(Node.prototype, 'nodeType', root) === 11 ? (root as Partial<ShadowRoot>).host : undefined;
  }
  return false;
};

/** Development's: names what no engine on the page answers for, once each, when the page has loaded and its engines have had their time. */
export const askFor = (root: Element, doc: Document): void => {
  const win = doc.defaultView as (Window & typeof globalThis) | null;
  /** Another kernel's, with a name of its own, never answers. */
  const names = new Set([...root.querySelectorAll('*')].flatMap((element) => Element.prototype.getAttributeNames.call(element).filter((name) => isDirective(name) && name.startsWith('data-vd-'))));
  if (win === null || names.size === 0) return;
  /** An option of a directive (`data-vd-motion-delay`) is held with it. */
  const isHeld = (name: string): boolean => name !== '' && (!doc.dispatchEvent(new win.CustomEvent('vera-holds', { detail: name, cancelable: true })) || isHeld(name.slice(0, Math.max(0, name.lastIndexOf('-')))));
  const ask = (): void => {
    for (const name of names) if (!isHeld(name.slice('data-vd-'.length))) warnOnce('rich-text-editor', '<vera-rich-text-editor>', 'rich-text-editor-unanswered', __DEV__ && PROSE['rich-text-editor-unanswered'](name), name);
  };
  const later = (): void => void win.setTimeout(ask);
  if (doc.readyState === 'complete') later();
  else win.addEventListener('load', later, { once: true });
};
