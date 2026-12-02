/** **What a toast's markup says**: its text, whether it asks something, and where the region stands to an open modal. */

/** The mark the region writes on itself, which the sheet and `toast()` find it by (never the tag, which is the app's to choose). */
export const REGION = 'data-vera-toast';

const CONTROLS = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';

/** The controls a user could answer with: every one but close. */
const isClose = (el: Element): boolean => el.closest('[data-vera-part="close"]') !== null;

export const asksOf = (toast: Element): boolean => {
  for (const control of toast.querySelectorAll(CONTROLS)) if (!isClose(control)) return true;
  return false;
};

export const firstControl = (toast: Element): HTMLElement | null => toast.querySelector<HTMLElement>(CONTROLS);

/** The message: the text outside its buttons and outside anything hidden from a reader. */
export const messageOf = (node: Node): string => {
  let out = '';
  for (const child of node.childNodes) {
    if (child.nodeType === 3) out += child.textContent ?? '';
    else if (child.nodeType === 1) {
      const el = child as Element;
      if (el.localName !== 'button' && !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true') out += ` ${messageOf(el)} `;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
};

/** A child that is a toast: an element that draws something. */
export const isToast = (el: Element): boolean => !['template', 'script', 'style', 'link', 'meta'].includes(el.localName);

/**
 * **The topmost open modal**: the one holding focus (`showModal()` moves focus into it), else the last in the document,
 * else none. Top-layer order cannot be queried, so this is the same reading `@vera-hooks/announce` makes.
 */
export const topModal = (doc: Document): Element | null => {
  let modals: NodeListOf<Element>;
  try {
    modals = doc.querySelectorAll(':modal');
  } catch (error) {
    /** Only an engine (or jsdom) that does not know `:modal` means "no modal". */
    if ((error as { name?: unknown } | null)?.name === 'SyntaxError') return null;
    throw error;
  }
  const focused = doc.activeElement;
  for (const modal of modals) if (focused !== null && modal.contains(focused)) return modal;
  return modals.length === 0 ? null : modals[modals.length - 1];
};

/** Whether an open modal makes `host` inert: the topmost one does not contain it (through shadow roots too). */
export const behindModal = (host: Element): boolean => {
  const modal = topModal(host.ownerDocument);
  if (modal === null) return false;
  let node: Node | null = host;
  while (node !== null) {
    if (node === modal) return false;
    node = node.nodeType === 11 ? (node as ShadowRoot).host : node.parentNode;
  }
  return true;
};
