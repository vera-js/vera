/**
 * **A list of a text's headings in a nav the page owns**, for the editors' outlines: an ordered list nested by level, a button for each heading, and the one the caret is
 * under marked `aria-current="location"`. It is written only where the headings' levels or words changed, and the mark only where it moves.
 */
export type OutlineHeading = { at: number; level: number; text: string };
/** A nav that lists a text's headings, kept in step with it. */
export type OutlineList = {
  /** The headings as they are now, in order, and where the caret is. */
  set: (headings: OutlineHeading[], from: number) => void;
  /** The nav as it was found. */
  release: () => void;
};

/** Two outlines alike: the same levels and words. Positions are not compared: they move with every key above them. */
const same = (a: OutlineHeading[], b: OutlineHeading[]): boolean =>
  a.length === b.length && a.every((heading, index) => heading.level === b[index].level && heading.text === b[index].text);

/** The last heading that starts before `from`, by halves: -1 when none does. */
const headingAt = (headings: OutlineHeading[], from: number): number => {
  let low = 0;
  let high = headings.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (headings[middle].at < from) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
};

/** `go` is a press on a heading; `empty` the words of one that has none. */
export const outlineList = (nav: HTMLElement, empty: string, go: (heading: OutlineHeading) => void): OutlineList => {
  const doc = nav.ownerDocument;
  const before = [...nav.childNodes];
  let headings: OutlineHeading[] = [];
  let items: HTMLButtonElement[] = [];
  let current = -1;
  /** Ours while live, so the look's rules for our items are keyed on our nav, not on a part name another component may use. */
  nav.setAttribute('data-vera-outline', '');

  /**
   * Nested by level: a deeper heading goes in a list inside the last item, the one already there if it has one; a shallower one goes
   * back out to the nearest list at or above its level. A skipped level makes no empty item: an h3 after an h1 is in the h1's list,
   * its `data-level` saying 3. A heading before any higher one is at the top.
   */
  const write = (): void => {
    const top = doc.createElement('ol');
    /** Each open list and the level of its last item. */
    const stack: { list: HTMLOListElement; level: number }[] = [{ list: top, level: 0 }];
    items = [];
    for (const [index, heading] of headings.entries()) {
      while (stack.length > 1 && heading.level <= stack[stack.length - 2].level) stack.pop();
      let { list, level } = stack[stack.length - 1];
      const last = list.lastElementChild;
      if (heading.level > level && last !== null) {
        const open = last.lastElementChild;
        const inner = open?.localName === 'ol' ? (open as HTMLOListElement) : last.appendChild(doc.createElement('ol'));
        stack.push({ list: inner, level: heading.level });
        list = inner;
        level = heading.level;
      }
      const item = doc.createElement('li');
      const button = doc.createElement('button');
      button.type = 'button';
      button.setAttribute('data-vera-part', 'outline-item');
      button.setAttribute('data-level', String(heading.level));
      button.setAttribute('data-index', String(index));
      if (heading.text === '') button.setAttribute('data-empty', '');
      button.textContent = heading.text === '' ? empty : heading.text;
      item.append(button);
      list.append(item);
      stack[stack.length - 1].level = heading.level;
      items.push(button);
    }
    nav.replaceChildren(...before, ...(headings.length > 0 ? [top] : []));
    current = -1;
  };

  const onClick = (event: MouseEvent): void => {
    const button = (event.target as Element).closest('[data-vera-part="outline-item"]');
    const heading = button !== null && nav.contains(button) ? headings[Number(button.getAttribute('data-index'))] : undefined;
    if (heading !== undefined) go(heading);
  };
  nav.addEventListener('click', onClick);
  return {
    set: (next, from) => {
      const changed = !same(next, headings);
      headings = next;
      if (changed) write();
      /** A change above the caret moves the headings though their words stay. */
      const at = /*@__NOINLINE__*/ headingAt(headings, from);
      if (at === current) return;
      items[current]?.removeAttribute('aria-current');
      items[at]?.setAttribute('aria-current', 'location');
      current = at;
    },
    release: () => {
      nav.removeEventListener('click', onClick);
      nav.removeAttribute('data-vera-outline');
      nav.replaceChildren(...before);
    },
  };
};
