import { listenIn } from './plain-form.js';
import { adoptRules } from './plain-text.js';

/** The plain form of a component whose container has to be ready before it is used: its roles, its one tab stop. */
export type Marked = {
  /** A `_$…$` name on the root and on each container: whichever copy of the package came first serves it. */
  key: string;
  /** The name of the animation. */
  heard: string;
  /** The attribute it is found by. */
  mark: string;
  /**
   * Serves one, as the tag's setup does, and answers the release. Nothing tells us that one has left the page: a component that listens beyond its own element calls `gone` where it finds
   * it out, and one that comes back is served anew.
   */
  serve: (element: HTMLElement, gone: () => void) => () => void;
};

/** Serves one at once, where it has the mark and is not served yet: for a function of the page's own call, which may come before the frame. A custom element with the mark is a tag of ours, and serves itself. */
export const serveMarked = (element: HTMLElement, { key, mark, serve }: Pick<Marked, 'key' | 'mark' | 'serve'>): void => {
  const held = element as unknown as Record<string, boolean | undefined>;
  if (held[key] || !element.hasAttribute(mark) || element.localName.includes('-')) return;
  held[key] = true;
  const gone = (): void => {
    if (!held[key]) return;
    observer.disconnect();
    held[key] = undefined;
    release();
  };
  const observer = new MutationObserver(() => {
    if (!element.hasAttribute(mark)) gone();
  });
  const release = serve(element, gone);
  observer.observe(element, { attributeFilter: [mark] });
};

/**
 * Serves each container with the mark in `root` (a document or a shadow root) while it has it: the ones that are there now, and one that is added a frame after, by the start of an animation
 * of nothing. Where a page's own rule turns animations off, as the focus or a press comes to it, or as the page asks again. True the first time.
 */
export const adoptMarked = (root: Document | ShadowRoot, marked: Marked): boolean => {
  const { key, heard, mark } = marked;
  const onEvent = (event: Event): void => {
    if (event.type === 'animationstart' && (event as AnimationEvent).animationName !== heard) return;
    /** From the inside out: one may stand in another. */
    for (let at: Element | null | undefined = (event.target as Element).closest?.(`[${mark}]`); at; at = at.parentElement?.closest(`[${mark}]`)) serveMarked(at as HTMLElement, marked);
  };
  /** By whoever came first, so one asked again by another entry of the package is served as the rest are. */
  const all = `${key}all`;
  const held = root as unknown as Record<string, () => void>;
  if (!listenIn(root, key, ['animationstart', 'focusin', 'pointerdown'], onEvent)) {
    held[all]?.();
    return false;
  }
  held[all] = () => {
    for (const element of root.querySelectorAll<HTMLElement>(`[${mark}]`)) serveMarked(element, marked);
  };
  adoptRules(root, `:where([${mark}]){animation:${heard} 1ms}@keyframes ${heard}{}`);
  held[all]();
  return true;
};
