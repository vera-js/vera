/**
 * **Attributes written on nodes the author owns, and given back.** Each goes back to what it was only where it is still as it was
 * written: a value the page wrote meanwhile is the page's. One record an attribute, however often it is written: with two values in turn a
 * record a write could not tell the page's from an older one of ours.
 */
export type Borrowed = {
  /** Writes the attribute where it differs; null takes it off. */
  write: (node: Element, name: string, value: string | null) => void;
  /** Whether the attribute is written and still as it was left. */
  isOurs: (node: Element, name: string) => boolean;
  /** Gives one attribute back. */
  undo: (node: Element, name: string) => void;
  /** Gives back what was written, on the nodes `which` answers true for or on all. */
  giveBack: (which?: (node: Element) => boolean) => void;
};

const put = (node: Element, name: string, value: string | null): void => {
  if (value === null) node.removeAttribute(name);
  else node.setAttribute(name, value);
};

export const borrow = (): Borrowed => {
  const taken = new Map<Element, Map<string, { was: string | null; ours: string | null }>>();
  const undo = (node: Element, name: string): void => {
    const names = taken.get(node);
    const record = names?.get(name);
    if (names === undefined || record === undefined) return;
    /** First: a write can run the page's own code. */
    names.delete(name);
    if (names.size === 0) taken.delete(node);
    if (node.getAttribute(name) === record.ours) put(node, name, record.was);
  };
  return {
    isOurs: (node, name) => {
      const record = taken.get(node)?.get(name);
      return record !== undefined && node.getAttribute(name) === record.ours;
    },
    undo,
    write: (node, name, value) => {
      const now = node.getAttribute(name);
      if (now === value) return;
      let names = taken.get(node);
      if (names === undefined) taken.set(node, (names = new Map()));
      const before = names.get(name);
      names.set(name, { was: before !== undefined && before.ours === now ? before.was : now, ours: value });
      put(node, name, value);
    },
    giveBack: (which) => {
      for (const [node, names] of [...taken]) if (which === undefined || which(node)) for (const name of [...names.keys()]) undo(node, name);
    },
  };
};

/**
 * The same for properties of a node's own `style`, each written as often as it takes, and only where it differs: a value written again
 * restyles the node though nothing changed (a list's spacers at each scroll). An empty `style` that was not there goes too.
 */
export const borrowStyle = (node: HTMLElement): { write: (name: string, value: string) => void; giveBack: () => void } => {
  const styled = node.hasAttribute('style');
  /** What each was, its priority, and ours as the engine writes it back. */
  const taken = new Map<string, [string, string, string]>();
  const { style } = node;
  return {
    write: (name, value) => {
      if (style.getPropertyValue(name) === value) return;
      const [was, priority] = taken.get(name) ?? [style.getPropertyValue(name), style.getPropertyPriority(name)];
      style.setProperty(name, value);
      taken.set(name, [was, priority, style.getPropertyValue(name)]);
    },
    giveBack: () => {
      for (const [name, [was, priority, ours]] of taken) {
        if (style.getPropertyValue(name) !== ours) continue;
        if (was === '') style.removeProperty(name);
        else style.setProperty(name, was, priority);
      }
      taken.clear();
      if (!styled && node.getAttribute('style') === '') node.removeAttribute('style');
    },
  };
};
