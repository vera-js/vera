/**
 * **`@vera-components/select/fonts`: a select of fonts.** Each option's value is the whole stack, as it goes into CSS, and its label the plain
 * name, in the page's own font. Beside it, for the eye alone, is a preview in the font. So a symbol font, or one with no such letters,
 * still has a name that can be read. The fonts are the page's: nothing is asked of anybody here, and a font that the page declares is
 * loaded only once its row is in sight.
 */
import type { SelectOption } from '@vera-hooks/listbox';

export type FontOptions = {
  /** The preview's text. The font's name where there is none. */
  sample?: string;
  /** The stack a preview is drawn in, where it is not the option's own: a small subset of the font. Null for no preview. */
  preview?: (option: SelectOption) => string | null;
  /** A saved stack. Where no option has it, one is added for it, so it is never swapped for another font. */
  value?: string;
  /** What is said of that one. Default "Not available here". */
  missing?: string;
};

/** A family's name as CSS takes it, whatever is in it: `Micro 5`, `Ahem!`, a real family called `serif`. Not for a generic one. */
export const quoteFamily = (name: string): string => `"${name.replace(/["\\]/g, '\\$&').replace(/[\n\r\f]/g, (char) => `\\${char.charCodeAt(0).toString(16)} `)}"`;

/** The first family of a stack, by its plain name. A comma in quotes or in parentheses parts nothing. */
export const firstFamily = (stack: string): string => {
  const first = (/^(?:"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|\((?:[^()]|\([^()]*\))*\)|\\[^]|[^,"'(\\])*/.exec(stack)?.[0] ?? '').trim();
  const quoted = /^(["'])([^]*)\1$/.exec(first);
  /** An escape is one character, by its code or itself; before a line break it is nothing. An unquoted name has them too. */
  return (quoted === null ? first : (quoted[2] as string)).replace(/\\(?:([\da-f]{1,6})\s?|(\r\n|[^]))/gi, (_, code: string | undefined, char: string) =>
    code === undefined ? (/[\n\r\f]/.test(char) ? '' : char) : String.fromCodePoint(Math.min(parseInt(code, 16), 0x10ffff)),
  );
};

/** One height whatever the font, so no row moves as a font comes; what is taller is cut. */
const PREVIEW = 'display:block;block-size:1.75em;line-height:1.75;max-inline-size:12em;overflow:hidden;white-space:nowrap';

/** Whether it is drawn. A menu that is closed by `visibility` has boxes, and its fonts would load. */
const isSeen = (node: HTMLElement): boolean => node.checkVisibility?.({ visibilityProperty: true }) ?? true;

/**
 * Marks a preview whose face did not load: `data-font="failed"`, and dimmed by a custom property, which reaches through
 * the shadow root (a page sets it on the select, or on :root).
 */
const markFailed = (node: HTMLElement): void => {
  node.setAttribute('data-font', 'failed');
  node.style.opacity = 'var(--vera-select-font-failed-opacity, 0.5)';
};

/** Draws each node once it is near the eye, with one observer for all. */
const whenSeen = (win: Window & typeof globalThis, draw: (node: HTMLElement) => void): ((node: HTMLElement) => void) => {
  if (win.IntersectionObserver === undefined) return draw;
  /** Rows in a menu that was not drawn yet, by their menu. */
  const waiting = new WeakMap<Element, Set<HTMLElement>>();
  const wait = (node: HTMLElement, menu: Element): void => {
    const nodes = waiting.get(menu);
    if (nodes !== undefined) return void nodes.add(node);
    const all = new Set([node]);
    waiting.set(menu, all);
    const opened = new win.MutationObserver(() => {
      if (menu.getAttribute('data-state') !== 'open') return;
      opened.disconnect();
      waiting.delete(menu);
      for (const each of all) sight.observe(each);
    });
    opened.observe(menu, { attributeFilter: ['data-state'] });
  };
  const sight = new win.IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      const node = target as HTMLElement;
      sight.unobserve(node);
      const menu = isSeen(node) ? null : node.closest('[part="menu"]');
      /** Open and not seen yet: a page's own transition. */
      if (menu === null || menu.getAttribute('data-state') === 'open') draw(node);
      else wait(node, menu);
    }
  });
  return (node) => sight.observe(node);
};

/**
 * The options with a preview each. One that has an `iconAfter` keeps it: a picture of the name, or your own.
 *
 * @example select.options = fontOptions(select.options)
 */
export const fontOptions = (options: readonly SelectOption[], { sample, preview, value = '', missing = 'Not available here' }: FontOptions = {}): SelectOption[] => {
  const all = [...options];
  if (value !== '' && all.every((option) => option.value !== value)) all.unshift({ value, label: firstFamily(value), description: missing });
  /** A server has no font to show. */
  if (typeof document === 'undefined') return all;
  const win = document.defaultView;
  if (win === null) return all;
  const families = new WeakMap<HTMLElement, string>();
  /**
   * A face that did not load shows the fallback under the family's name, and a reader would pick a font they never saw: its
   * preview is marked `data-font="failed"` and dimmed (`--vera-select-font-failed-opacity`, 0.5), and its name stays. Judged by the faces the load asked for (a
   * rejection, or one whose status is "error"), never by `check()`, which says yes for a family the page declares no face
   * of. A family with no face of the page's (one of the computer's) loads to none and is not ours to judge. A loaded face
   * writes nothing.
   *
   * **Each family is judged once.** A long list draws its rows anew as it is read, so a row seen again is a new node, and
   * a load for each node took about 0.4 ms of every type-ahead jump across a list of 1,500 fonts (Chromium, macOS), where
   * the eager list, which kept its nodes, loaded each once. The verdict is kept for the list's options, and a node of a family
   * judged is marked as it is drawn. The first row's text picks which subset of a family's faces loads: a face that fails
   * only for another subset goes unmarked.
   */
  const judged = new Map<string, boolean | Promise<boolean>>();
  const show = whenSeen(win, (node) => {
    const family = families.get(node) as string;
    node.style.setProperty('font-family', family);
    let verdict = judged.get(family);
    if (verdict === undefined) {
      /** A document with no face set (a test's) has nothing to load. */
      const loading = (win.document.fonts as FontFaceSet | undefined)?.load(`1em ${family}`, node.textContent ?? undefined);
      if (loading === undefined) return;
      verdict = loading.then(
        (faces) => !faces.some((face) => face.status === 'error'),
        () => false
      );
      judged.set(family, verdict);
      void verdict.then((loaded) => judged.set(family, loaded));
    }
    if (verdict === false) markFailed(node);
    else if (verdict !== true) void verdict.then((loaded) => loaded || markFailed(node));
  });
  return all.map((option) => {
    const family = option.iconAfter == null ? (preview === undefined ? option.value : preview(option)) : null;
    if (family === null || family === '') return option;
    const node = document.createElement('span');
    node.style.cssText = PREVIEW;
    node.translate = false;
    node.textContent = sample ?? option.label;
    families.set(node, family);
    show(node);
    return { ...option, iconAfter: node };
  });
};
