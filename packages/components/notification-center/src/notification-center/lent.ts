/**
 * **Attributes written on the author's nodes, and given back** where they are still as they were written: what the page
 * wrote meanwhile is the page's. One record an attribute, however often it is written, since the rows come and go.
 */

type Lent = { was: string | null; ours: string | null };

const put = (node: Element, name: string, value: string | null): void => {
  if (value === null) node.removeAttribute(name);
  else node.setAttribute(name, value);
};

export const lend = () => {
  const lent = new Map<Element, Map<string, Lent>>();
  const undo = (node: Element, name: string): void => {
    const names = lent.get(node);
    const before = names?.get(name);
    if (before === undefined) return;
    names!.delete(name);
    if (node.getAttribute(name) === before.ours) put(node, name, before.was);
  };
  return {
    /** Gives one attribute back. */
    undo,
    /** Writes the attribute where it differs; null takes it off. */
    write: (node: Element, name: string, value: string | null): void => {
      const now = node.getAttribute(name);
      if (now === value) return;
      let names = lent.get(node);
      if (names === undefined) lent.set(node, (names = new Map()));
      const before = names.get(name);
      names.set(name, { was: before !== undefined && before.ours === now ? before.was : now, ours: value });
      put(node, name, value);
    },
    /** Gives back what was written on the nodes `which` answers true for. */
    giveBack: (which: (node: Element) => boolean): void => {
      for (const [node, names] of [...lent]) {
        if (!which(node)) continue;
        for (const name of [...names.keys()]) undo(node, name);
        lent.delete(node);
      }
    },
  };
};
