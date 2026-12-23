import { STAGGER_BACK_PROPERTY, STAGGER_PROPERTY } from './properties.js';

const ATTR = 'data-vd-motion';

/**
 * **A stagger parent's edit reaches its children.** A child reads its parent's step when it starts, so an edited step, or a
 * stagger taken away, left each child with the offsets of the old one until its own attribute changed. The parent is
 * watched from its first child on, and an edit clears its children's offsets and starts each again, by writing its attribute
 * as it stands: the kernel's own path for an edit.
 *
 * One per module that staggers, and each starts only the children it gave an offset, so a page with both starts none twice.
 * What it answers is called for each start, and says whether the child had this parent already: a child started again (its
 * attribute written, or taken out and put back) is no new member. Weak, so it holds no child the page has dropped.
 * A stagger ADDED to a parent that had none is not seen (no child knew it as a parent): its children take it when they next start.
 */
export const regrouping = (edited?: (parent: Element) => void): ((child: Element, parent: Element) => boolean) => {
  const parentOf = new WeakMap<Element, Element>();
  const watched = new WeakSet<Element>();
  let observer: MutationObserver | null = null;
  const changed = (records: MutationRecord[]): void => {
    const parents = new Set<Element>();
    for (const { target, oldValue } of records) if (oldValue !== (target as Element).getAttribute(ATTR)) parents.add(target as Element);
    for (const parent of parents) {
      edited?.(parent);
      for (const child of parent.querySelectorAll<HTMLElement>(`[${ATTR}]`)) {
        if (parentOf.get(child) !== parent) continue;
        parentOf.delete(child);
        child.style.removeProperty(STAGGER_PROPERTY);
        child.style.removeProperty(STAGGER_BACK_PROPERTY);
        child.setAttribute(ATTR, child.getAttribute(ATTR)!);
      }
    }
  };
  return (child, parent) => {
    if (parentOf.get(child) === parent) return true;
    parentOf.set(child, parent);
    if (!watched.has(parent) && typeof MutationObserver === 'function') {
      watched.add(parent);
      (observer ??= new MutationObserver(changed)).observe(parent, { attributes: true, attributeOldValue: true, attributeFilter: [ATTR] });
    }
    return false;
  };
};
