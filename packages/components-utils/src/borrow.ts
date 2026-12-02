/**
 * **Attributes written on a node the author owns, and given back.** Each goes back to what it was only where it is still as it was
 * written: a value the page wrote meanwhile is the page's. Two writes of one attribute unwind one after the other.
 */
export type Borrowed = {
  /** Writes the attribute; null takes it off. */
  write: (node: Element, name: string, value: string | null) => void;
  /** Gives back everything written since the last time. */
  giveBack: () => void;
};

const put = (node: Element, name: string, value: string | null): void => {
  if (value === null) node.removeAttribute(name);
  else node.setAttribute(name, value);
};

export const borrow = (): Borrowed => {
  const taken: [Element, string, string | null, string | null][] = [];
  return {
    write: (node, name, value) => {
      taken.push([node, name, node.getAttribute(name), value]);
      put(node, name, value);
    },
    giveBack: () => {
      /** The last first, and the list is empty before anything is written: a write can run the page's own code. */
      for (const [node, name, was, ours] of taken.splice(0).reverse()) if (node.getAttribute(name) === ours) put(node, name, was);
    },
  };
};
