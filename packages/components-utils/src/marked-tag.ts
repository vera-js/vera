/**
 * **A tag whose behavior is keyed on a mark** (`<vera-popover>`, `<vera-copy-button>`): while it is in the page the mark stands on the tag, or on the element of
 * the page's in it, with what the tag's attributes say by the marks' names, and the root it is in is served. No look: the kit file has it.
 */
import { borrow } from './borrow.js';

export type MarkedTag = {
  /** The package's `adopt`, told of the tag too. */
  serve: (root: Document | ShadowRoot, host: HTMLElement) => void;
  /** `data-vera-popover` */
  mark: string;
  /** The tag's attributes, each with the mark's name for it. */
  says?: Record<string, string>;
  /** The attribute whose value is the mark's own. */
  value?: string;
  /** The child that has the mark, by its local name; without it the tag has it. */
  inside?: string;
  /** Told of the marked element each time the marks are written: a root that is already served is not looked over again. */
  marked?: (node: HTMLElement) => void;
};

/** Marks, serves, and keeps to what the tag says; returns the end of it, which leaves the page's elements as they were. */
export const markTag = (host: HTMLElement, { serve, mark, says = {}, value, inside, marked }: MarkedTag): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  const root = host.getRootNode() as Document | ShadowRoot;
  if (win === null || (root.nodeType !== 9 && root.nodeType !== 11)) return undefined;
  const own = borrow();
  const write = (): void => {
    const node = inside === undefined ? host : [...host.children].find((child) => child.localName === inside) as HTMLElement | undefined;
    /** One that was taken out, or that another took the place of, is the page's again. */
    own.giveBack((each) => each !== node);
    if (node === undefined) return;
    /** A mark whose value the script writes itself (image's `loaded`) stays as it is. */
    if (value !== undefined) own.write(node, mark, host.getAttribute(value) ?? '');
    else if (!node.hasAttribute(mark)) own.write(node, mark, '');
    for (const [from, to] of Object.entries(says)) {
      const said = host.getAttribute(from);
      if (said === null) own.undo(node, to);
      else own.write(node, to, said);
    }
    marked?.(node);
  };
  write();
  serve(root, host);
  const attributeFilter = [...Object.keys(says), ...(value === undefined ? [] : [value])];
  const watch = new win.MutationObserver(write);
  if (inside !== undefined || attributeFilter.length > 0) watch.observe(host, { childList: inside !== undefined, ...(attributeFilter.length > 0 && { attributeFilter }) });
  return () => {
    watch.disconnect();
    own.giveBack();
  };
};
