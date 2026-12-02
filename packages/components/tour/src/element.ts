/**
 * **<vera-tour>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The steps are the author's list, which is read as a list with no script. A step's own nodes are moved into a panel, a
 * `popover="manual"` beside the target, and back after. The page stays usable: nothing is inert and nothing lies over it.
 */
import { effect, isServer } from '@verajs/core';
import { anchor } from '@vera-hooks/anchor';
import type { Anchored } from '@vera-hooks/anchor';
import { announce } from '@vera-hooks/announce';
import { adoptOwnSheet, flatText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET, TARGET_LOOK, TARGET_SHEET } from './tour/sheet.js';
import { EDGE, GAP, isSide, sideFor } from './tour/side.js';

/** `beforetourstep`'s and `tourstep`'s detail: the step's place, from 0, and the author's element for it. */
export type TourStepDetail = { index: number; step: HTMLElement };
/** Why it ended: the last step's button, the close button, Escape, or a call or the element's removal. */
export type TourEndReason = 'done' | 'close' | 'escape' | 'script';
export type TourEndDetail = { reason: TourEndReason; index: number };

type Controls = { start: (index: number) => boolean; end: (reason: TourEndReason) => void };
/** Where a served host keeps them: a `_$…$` name the minifier leaves alone. */
const CONTROLS = '_$veraTour$';
type TourHost = HTMLElement & { [CONTROLS]?: Controls };

/** The tag and the element's options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = {
  tag: 'vera-tour',
  ownsChildren: true,
  methods: {
    /** Starts at a step, from 0, or goes to it while running. False where there is none or the page refused it. */
    start(this: TourHost, index = 0): boolean {
      return this[CONTROLS]?.start(index) ?? false;
    },
    /** Ends it. */
    end(this: TourHost): void {
      this[CONTROLS]?.end('script');
    },
  },
} as const;

const MARK = 'data-vera-tour';
const TARGET = 'data-vera-tour-target';
const FOCUS_MARK = 'data-vera-tour-focus';
const uid: { n: number } = ((globalThis as Record<symbol, unknown>)[Symbol.for('vera.uid')] ??= { n: 0 }) as { n: number };

const WORDS = {
  'count-message': '{number} of {count}',
  'about-message': 'About: {name}',
  'previous-text': 'Back',
  'next-text': 'Next',
  'done-text': 'Done',
  'close-text': 'End the tour',
} as const;
const BUTTONS = ['close', 'previous', 'next', 'done'] as const;

const put = (node: Element, name: string, value: string | null): void => {
  if (value === null) node.removeAttribute(name);
  else node.setAttribute(name, value);
};
/** Writes attributes (null takes one off) and puts each back, where it is still as it was written. */
const borrow = () => {
  const taken: [Element, string, string | null, string | null][] = [];
  return {
    write: (node: Element, name: string, value: string | null): void => {
      taken.push([node, name, node.getAttribute(name), value]);
      put(node, name, value);
    },
    giveBack: (): void => {
      for (const [node, name, was, ours] of taken.splice(0).reverse()) if (node.getAttribute(name) === ours) put(node, name, was);
    },
  };
};

/** What the target is called, briefly: it is said, not computed as the engine does. */
const nameOf = (target: Element): string =>
  flatText(target.getAttribute('aria-label') ?? (target as HTMLInputElement).labels?.[0]?.textContent ?? target.querySelector('h1,h2,h3,h4,h5,h6,legend,caption')?.textContent ?? target.textContent ?? '').slice(0, 80);

const serve = (host: TourHost): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const words = (name: keyof typeof WORDS): string => host.getAttribute(name) ?? WORDS[name];

  /** While running: the list, the panel, the step shown and what was focused before. */
  let run: { list: Element; panel: HTMLElement; made: boolean; index: number; from: HTMLElement | null } | null = null;
  let step: HTMLElement | null = null;
  let moved: ChildNode[] = [];
  let placed: Anchored | null = null;
  const onStep = borrow();
  const onPanel = borrow();
  const onStart = borrow();
  const listIn = (): Element | null => host.querySelector('[data-vera-part="steps"]') ?? host.querySelector('ol,ul');
  /** A part of ours, never one a component inside a step has: a carousel has a `next`, tabs have a `panel`. */
  const part = (name: string, inside: Element): HTMLElement | null => {
    for (const node of inside.querySelectorAll<HTMLElement>(`[data-vera-part="${name}"]`)) if (!moved.some((each) => each.contains(node))) return node;
    return null;
  };

  /** The author's panel, or ours with the same parts. */
  const panelOf = (): [HTMLElement, boolean] => {
    const theirs = host.querySelector<HTMLElement>(':scope>[data-vera-part="panel"]');
    if (theirs !== null) return [theirs, false];
    const panel = doc.createElement('div');
    panel.setAttribute('data-vera-part', 'panel');
    const add = (tag: string, name: string, parent: Element): HTMLElement => {
      const node = parent.appendChild(doc.createElement(tag));
      node.setAttribute('data-vera-part', name);
      return node;
    };
    add('p', 'count', panel);
    add('div', 'step', panel);
    for (const name of BUTTONS) {
      const button = add('button', name, panel) as HTMLButtonElement;
      button.type = 'button';
      button.textContent = words(`${name}-text`);
    }
    return [host.appendChild(panel), true];
  };

  /** The step's nodes go home, and what we wrote for it comes off. */
  const leave = (): void => {
    placed?.release();
    placed = null;
    onStep.giveBack();
    if (step !== null) step.append(...moved.filter((node) => run?.panel.contains(node)));
    step = null;
    moved = [];
  };

  const targetOf = (from: Element): Element | null => {
    const href = (from.querySelector('a[data-vera-part="target"]') ?? from.querySelector('a[href^="#"]'))?.getAttribute('href');
    if (!href?.startsWith('#') || href === '#') return null;
    let id = href.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      /** Not an encoded id: taken as it is written. */
    }
    const found = (host.getRootNode() as Document | ShadowRoot).getElementById?.(id) ?? doc.getElementById(id);
    if (found !== null && found.getClientRects().length > 0) return found;
    if (__DEV__) console.warn(diagnostic('tour', `<${host.localName}>`, 'tour-no-target', __DEV__ && PROSE['tour-no-target'](href)));
    return null;
  };

  const show = (index: number): boolean => {
    const next = run?.list.children[index] as HTMLElement | undefined;
    if (run === null || next === undefined) return false;
    const mine = run;
    if (!host.dispatchEvent(new win.CustomEvent<TourStepDetail>('beforetourstep', { detail: { index, step: next }, bubbles: true, cancelable: true }))) return false;
    /** The listener may have ended it. */
    if (run !== mine) return false;
    leave();
    const { panel, list } = run;
    run.index = index;
    step = next;
    const target = targetOf(step);
    const box = part('step', panel) ?? panel;
    moved = [...step.childNodes];
    box.prepend(...moved);

    const name = target === null ? '' : nameOf(target);
    const heading = box.querySelector<HTMLElement>('h1,h2,h3,h4,h5,h6');
    if (__DEV__ && heading === null) console.warn(diagnostic('tour', `<${host.localName}>`, 'tour-no-heading', __DEV__ && PROSE['tour-no-heading']()));
    const title = flatText(heading?.textContent ?? '');
    /** Not said twice: a step "Export" about the button "Export". */
    const about = name === '' || name === title ? '' : words('about-message').replace('{name}', name);
    const count = words('count-message').replace('{number}', String(index + 1)).replace('{count}', String(list.children.length));
    const counter = part('count', panel);
    if (counter !== null) counter.textContent = count;
    const last = index === list.children.length - 1;
    for (const [each, off] of [['previous', index === 0], ['next', last], ['done', !last]] as const) {
      const button = part(each, panel);
      if (button !== null && button.hidden !== off) onPanel.write(button, 'hidden', off ? '' : null);
    }
    onStep.write(panel, 'aria-label', [about, title].filter(Boolean).join('. ') || count);

    if (target !== null) {
      onStep.write(target, TARGET, '');
      adoptOwnSheet(target, TARGET_SHEET, TARGET_LOOK);
      /** An id does not reach out of a shadow root: there, the name alone says what it is about. */
      if (target.getRootNode() === panel.getRootNode() && !target.hasAttribute('aria-details')) onStep.write(target, 'aria-details', panel.id);
      /** First into view, then measured: the middle leaves room on both sides. */
      target.scrollIntoView({ block: target.getBoundingClientRect().height > win.innerHeight ? 'start' : 'center', inline: 'nearest', behavior: 'instant' });
      const wanted = step.getAttribute('data-placement') ?? host.getAttribute('placement');
      const view = { width: doc.documentElement.clientWidth, height: win.innerHeight };
      const placement = sideFor(target.getBoundingClientRect(), panel.getBoundingClientRect(), view, isSide(wanted) ? wanted : 'bottom', target.matches(':dir(rtl)'));
      placed = anchor(panel, target, { placement, offset: GAP, padding: EDGE });
      placed.open();
    }

    /** The heading, not a button: the text is read from its start, and a held Enter skips nothing. */
    const stay = step.hasAttribute('data-stay-in') && target !== null;
    if (stay) (target as HTMLElement).focus({ preventScroll: true });
    if (stay && target.matches(':focus-within')) announce(host, `${count}. ${flatText(box.innerText)}`, { key: MARK });
    else {
      const reads = heading ?? panel;
      onStep.write(reads, FOCUS_MARK, '');
      if (!reads.hasAttribute('tabindex')) onStep.write(reads, 'tabindex', '-1');
      if (heading !== null && !heading.hasAttribute('aria-description')) onStep.write(heading, 'aria-description', [count, about].filter(Boolean).join('. '));
      reads.focus({ preventScroll: true });
    }
    host.dispatchEvent(new win.CustomEvent<TourStepDetail>('tourstep', { detail: { index, step: next }, bubbles: true }));
    return true;
  };

  const end = (reason: TourEndReason): void => {
    if (run === null) return;
    const { panel, made, index, from } = run;
    /** Read before the nodes move: a moved node loses focus. Focus in the page's own field is left there. */
    const inside = panel.matches(':focus-within');
    leave();
    run = null;
    doc.removeEventListener('keydown', onKey);
    if (panel.matches(':popover-open')) panel.hidePopover();
    onPanel.giveBack();
    if (made) panel.remove();
    if (inside && from?.isConnected) from.focus({ preventScroll: true });
    host.dispatchEvent(new win.CustomEvent<TourEndDetail>('tourend', { detail: { reason, index }, bubbles: true }));
  };

  const start = (index: number): boolean => {
    if (run !== null) return show(index);
    const list = listIn();
    if (list === null || list.children[index] === undefined || typeof host.showPopover !== 'function') return false;
    let from = doc.activeElement;
    while (from?.shadowRoot?.activeElement) from = from.shadowRoot.activeElement;
    const [panel, made] = panelOf();
    if (panel.id === '') onPanel.write(panel, 'id', `vtr${++uid.n}`);
    onPanel.write(panel, 'popover', 'manual');
    if (!panel.hasAttribute('role')) onPanel.write(panel, 'role', 'dialog');
    if (panel.hidden) onPanel.write(panel, 'hidden', null);
    run = { list, panel, made, index, from: from as HTMLElement | null };
    panel.showPopover();
    doc.addEventListener('keydown', onKey);
    if (show(index)) return true;
    /** Refused: nothing was shown, so nothing is told. A listener that called `end()` has cleared it already. */
    if (run !== null) {
      run = null;
      doc.removeEventListener('keydown', onKey);
      panel.hidePopover();
      onPanel.giveBack();
      if (made) panel.remove();
    }
    return false;
  };

  /** Whether the engine closes a popover of the page on this Escape. It does so without `preventDefault`, after the listeners. */
  const closesOne = (path: readonly EventTarget[], panel: Element): boolean =>
    [doc, ...path.filter((node) => (node as Node).nodeType === 11)].some((root) =>
      [...(root as Document | ShadowRoot).querySelectorAll<HTMLElement>(':popover-open')].some((open) => open.popover !== 'manual' && !open.contains(panel)),
    );

  /** In bubble: a list or a dialog that closes on this Escape has had it first. */
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || run === null) return;
    const { panel } = run;
    const path = event.composedPath();
    const other = path.some((node) => (node as Element).localName === 'dialog' && (node as HTMLDialogElement).open && !(node as Element).contains(panel));
    if (other || closesOne(path, panel)) return;
    /** A dialog around the tour closes by this key's default action: one press, one thing. */
    event.preventDefault();
    end('escape');
  };

  const onClick = (event: MouseEvent): void => {
    if (event.defaultPrevented) return;
    const button = (event.target as Element).closest<HTMLElement>('button[data-vera-part]');
    if (button === null || moved.some((each) => each.contains(button)) || (run?.list ?? listIn())?.contains(button)) return;
    const name = button.getAttribute('data-vera-part');
    if (name === 'start') {
      /** Safari leaves focus where it was at a press on a button: the way back is the button. */
      button.focus({ preventScroll: true });
      start(0);
    } else if (run === null) return;
    else if (name === 'previous') show(run.index - 1);
    else if (name === 'next') show(run.index + 1);
    else if (name === 'done' || name === 'close') end(name);
  };

  /** The author's start button is written hidden, since it does nothing with no script. A renderer may add it after the host. */
  const offer = (): void => {
    const button = host.querySelector<HTMLElement>(':scope>button[data-vera-part="start"],:scope>:not(ol,ul,details)>button[data-vera-part="start"]');
    if (button === null || typeof host.showPopover !== 'function') return;
    late.disconnect();
    if (button.hidden) onStart.write(button, 'hidden', null);
  };
  const late = new win.MutationObserver(offer);
  late.observe(host, { childList: true, subtree: true });
  offer();
  host[CONTROLS] = { start, end };
  host.addEventListener('click', onClick);
  return () => {
    end('script');
    late.disconnect();
    onStart.giveBack();
    host[CONTROLS] = undefined;
    host.removeEventListener('click', onClick);
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the list. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      adoptOwnSheet(host, SHEET, LOOK);
      host.setAttribute(MARK, '');
      const release = serve(host);
      let timer = 0;
      /** Development: a task later, so a framework that appends the list after the host has run. */
      if (__DEV__)
        timer = win.setTimeout(() => {
          if (host.querySelector('[data-vera-part="steps"],ol,ul') === null)
            console.warn(diagnostic('tour', `<${host.localName}>`, 'tour-no-steps', __DEV__ && PROSE['tour-no-steps']()));
        }, 0);
      return () => {
        if (__DEV__) win.clearTimeout(timer);
        release();
        host.removeAttribute(MARK);
      };
    },
    { timing: 'layout' },
  );
  return undefined;
};
