/**
 * `./outline`: a list of the document's headings, written into a nav the page owns and kept current, with the heading the caret is under
 * marked `aria-current="location"`. A press on one puts the caret at its start, in view, and focus in the editor.
 *
 *   editor.plugins = [outline(document.querySelector('#outline'))];
 *
 * The nav can be anywhere: beside the editor, in a sidebar, in a drawer. Its items are buttons, not links: there is no address to go to, so
 * a link would offer a new tab of nothing. The list is written only when the headings' levels or words change, so typing in a paragraph
 * writes nothing, and the current mark only when it moves. At the end the nav is given back as it was found.
 */
import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { RichTextPlugin } from '../element.js';

export type OutlineOptions = {
  /** The words an empty heading's item says, so its row is not blank. */
  empty?: string;
};

type Heading = { at: number; level: number; text: string };

/** The document's headings in order, top level and inside quotes and lists alike; a textblock's insides are not walked. */
const headingsOf = (view: EditorView): Heading[] => {
  const found: Heading[] = [];
  view.state.doc.descendants((node, at) => {
    if (node.type.name === 'heading') found.push({ at, level: node.attrs.level as number, text: node.textContent });
    return !node.isTextblock;
  });
  return found;
};

/** Two outlines alike: the same levels and words. Positions are not compared: they move with every key above them. */
const same = (a: Heading[], b: Heading[]): boolean =>
  a.length === b.length && a.every((heading, index) => heading.level === b[index].level && heading.text === b[index].text);

/** The last heading that starts before `from`, by halves: -1 when none does. */
const headingAt = (headings: Heading[], from: number): number => {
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

export const outline = (nav: HTMLElement, { empty = 'Empty heading' }: OutlineOptions = {}): RichTextPlugin => ({
  name: 'outline',
  proseMirror: [
    new Plugin({
      view: (view) => {
        const doc = nav.ownerDocument;
        const before = [...nav.childNodes];
        let headings: Heading[] = [];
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

        const mark = (): void => {
          /** Kept a call: pasted in, it would be a new function at every update. */
          const at = /*@__NOINLINE__*/ headingAt(headings, view.state.selection.from);
          if (at === current) return;
          items[current]?.removeAttribute('aria-current');
          items[at]?.setAttribute('aria-current', 'location');
          current = at;
        };

        const onClick = (event: MouseEvent): void => {
          const button = (event.target as Element).closest('[data-vera-part="outline-item"]');
          if (button === null || !nav.contains(button)) return;
          const heading = headings[Number(button.getAttribute('data-index'))];
          if (heading === undefined) return;
          /** Focus first: ProseMirror scrolls to the selection only while the page's selection is its own, and the press took it. */
          view.focus();
          view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, heading.at + 1)).scrollIntoView());
        };
        nav.addEventListener('click', onClick);

        headings = headingsOf(view);
        write();
        mark();
        return {
          update: (updated, previous) => {
            if (!updated.state.doc.eq(previous.doc)) {
              const next = headingsOf(updated);
              const changed = !same(next, headings);
              headings = next;
              if (changed) write();
            }
            /** A change above the caret moves the headings though their words stay: the mark is read again either way. */
            mark();
          },
          destroy: () => {
            nav.removeEventListener('click', onClick);
            nav.removeAttribute('data-vera-outline');
            nav.replaceChildren(...before);
          },
        };
      },
    }),
  ],
});
