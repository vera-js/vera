import { LIGHT } from './own-sheet.js';
import { isNews, listenIn, watchMarked } from './plain-form.js';
import { holdsMarkup } from './served-text.js';

/**
 * **The plain form of a component that keeps a text** (local-time, format-number, relative-time): the page's own marked element, its text written now and after each
 * change to it while it has its mark. There is no look to link, so the rule it is heard by, an animation of nothing, is adopted here. Our own writes are taken back out of the observer.
 */
export type PlainText<T extends HTMLElement> = {
  /** A `_$…$` name on the root and on each element: whichever copy of the package came first serves it. */
  key: string;
  /** The name of the animation. */
  heard: string;
  selector: string;
  /** The tag that serves such an element itself. */
  tag: string;
  names: readonly string[];
  write: (element: T) => void;
  /** Takes out what `write` put beside the page's own, once the mark is off. */
  gone?: (element: T) => void;
};

/**
 * Development: `look` at each element with the attribute `mark` as it comes and as an attribute of it changes, and not as its text does, which is ours. One on another
 * kind of element is `wrong`. The tag says what is wrong with its own.
 */
export const watchText = <T extends HTMLElement>(root: Document | ShadowRoot, mark: string, { key, selector, tag, names }: PlainText<T>, look: (element: T) => void, wrong: (element: Element) => void): void =>
  watchMarked(root, `[${mark}]`, [mark, 'datetime', 'value', ...names], (element) => {
    if (element.closest(tag) !== null) return;
    const now = [holdsMarkup(element), ...[...element.attributes].map(({ name, value }) => (name === 'title' ? '' : `${name}=${value}`))].join('|');
    if (!isNews(element, `${key}Said`, now)) return;
    if (element.matches(selector)) look(element as T);
    else wrong(element);
  });

/**
 * The rule in `root`, once for all: `adoptOwnSheet` without what a component's element needs of it, a move to another root. Where a page put its own list in place of the
 * root's, one added after that is not heard.
 */
export const adoptRules = (root: Document | ShadowRoot, rules: string): void => {
  const shadow = 'host' in root;
  const Sheet = (root.ownerDocument ?? (root as Document)).defaultView?.CSSStyleSheet;
  if (typeof Sheet?.prototype.replaceSync !== 'function' || !root.adoptedStyleSheets) return;
  const sheet = new Sheet();
  sheet.replaceSync(shadow ? rules : `@layer vera{${rules}}`);
  root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
  if (shadow) (sheet as unknown as Record<string, boolean>)[LIGHT] = (root as unknown as Record<string, boolean>)[LIGHT] = true;
};

/** Serves `root` (a document or a shadow root), once; asked again, what was added since. True the first time. */
export const adoptText = <T extends HTMLElement>(root: Document | ShadowRoot, { key, heard, selector, tag, names, write, gone }: PlainText<T>): boolean => {
  const serve = (element: T): void => {
    const held = element as unknown as Record<string, (() => void) | undefined>;
    if (held[key] === undefined) {
      if (element.closest(tag) !== null) return;
      const observer = new MutationObserver(() => held[key]!());
      held[key] = () => {
        if (element.matches(selector)) write(element);
        else gone?.(element);
        observer.takeRecords();
      };
      observer.observe(element, { childList: true, characterData: true, subtree: true, attributeFilter: ['lang', ...names] });
    }
    held[key]!();
  };
  const onStart = (event: Event): void => {
    if ((event as AnimationEvent).animationName === heard) serve(event.target as T);
  };
  const first = listenIn(root, key, ['animationstart'], onStart);
  if (first) adoptRules(root, `:where(${selector}){animation:${heard} 1ms}@keyframes ${heard}{}`);
  /** Sent by a server, or added before this file came. */
  for (const element of root.querySelectorAll<T>(selector)) serve(element);
  return first;
};
