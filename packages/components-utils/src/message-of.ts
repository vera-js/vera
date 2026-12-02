/**
 * **An element's message, as it is announced**: the text outside its buttons and outside anything hidden from a reader,
 * whitespace collapsed. Elements are kept apart by a space, since a reader hears `<h3>Full</h3><p>Two` as two phrases.
 */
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
