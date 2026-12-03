/**
 * The elements in `host` that match, in tree order, without those inside another custom element: a component an author
 * writes inside owns its own controls. A nested light host may carry the same tag, so the test is the hyphen, not the name.
 */
export const ownNodes = <T extends Element>(host: Element, selector: string): T[] =>
  [...host.querySelectorAll<T>(selector)].filter((node) => {
    let at = node.parentElement;
    while (at !== null && at !== host && !at.localName.includes('-')) at = at.parentElement;
    return at === host;
  });
