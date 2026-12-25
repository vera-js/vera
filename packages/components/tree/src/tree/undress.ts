/**
 * **A tree given back**, as its mark is taken off: the roles, the positions and our ids go, and every branch shows. What says of an item that it is chosen, or its branch closed, is the page's record and stays.
 * The author's own `role`, `tabindex` and `aria-current="page"` go with ours: which was whose is not kept, for a record an attribute in a tree of thousands.
 */
import { groupOf, labelOf } from './items.js';

export const undress = (tree: Element): void => {
  for (const name of ['role', 'aria-multiselectable', 'tabindex']) tree.removeAttribute(name);
  for (const item of tree.querySelectorAll('li[role="treeitem"]')) {
    for (const name of ['role', 'aria-level', 'aria-posinset', 'aria-setsize', 'aria-busy', 'tabindex']) item.removeAttribute(name);
    for (const name of ['aria-selected', 'aria-checked']) if (item.getAttribute(name) !== 'true') item.removeAttribute(name);
    if (item.getAttribute('aria-expanded') === 'true') item.removeAttribute('aria-expanded');
    if (item.getAttribute('aria-current') === 'page') item.removeAttribute('aria-current');
    if (item.id.startsWith('vtr')) item.removeAttribute('id');
    const label = labelOf(item);
    if (label?.getAttribute('data-vera-part') === 'label') label.removeAttribute('data-vera-part');
    if (label?.localName === 'a') label.removeAttribute('tabindex');
    const group = groupOf(item);
    if (group?.getAttribute('role') === 'group') for (const name of ['role', 'hidden']) group.removeAttribute(name);
  }
};
