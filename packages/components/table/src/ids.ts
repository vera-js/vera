/** **An id for a node another one names by ARIA**: its own, else one no other node in its root has. */
import { nextId } from '@verajs/components-utils';

export const idOf = (node: Element): string => {
  if (node.id === '') {
    const root = node.getRootNode() as Document | ShadowRoot;
    /** A node in no document has a root with no lookup, and nothing there to clash with. */
    do node.id = nextId('vu');
    while ((root.getElementById?.(node.id) ?? node) !== node);
  }
  return node.id;
};
