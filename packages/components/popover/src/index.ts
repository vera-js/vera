/**
 * **@vera-components/popover: a place and a look for the `popover` you write, with no element of its own.** The platform
 * opens, closes, light-dismisses and stacks it, before any script. Importing it adopts the sheet and listens once on the
 * document for a marked popover opening; `adopt(root)` does the same for a shadow root. Nothing runs per popover at load.
 */
import { adoptOwnSheet, createStandIn, focusBack, isPopoverOpen, keepPlaced, markAnchor, markPlaced } from '@verajs/components-utils';
import { sayRenamed, warnOnce } from '@verajs/shared-utils';
import type { StandIn } from '@verajs/components-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './sheet.js';

/** A root's key for "listening", and a popover's key for its stand-in: `_$…$` names the minifier leaves alone. */
const LISTENING = '_$veraPopoverOn$';
const STAND_IN = '_$veraPopoverAt$';
/** A root's key for the button whose click is being handled, for an engine whose `beforetoggle` has no `source`. */
const PRESSED = '_$veraPopoverPressed$';

type Holder = Record<string, unknown>;

/**
 * The popover's anchor is the button that opened it; its name is what the stand-in, when needed, is compared with. Only that
 * button has it: of two anchors with one name the later in the tree is used.
 *
 * `pressed` is the button's click, before the platform opens the popover. Only then may the stand-in, a popover too, be
 * shown: inside `beforetoggle` Chromium 159 refuses it ("during another show operation"). A popover a script opens has its
 * button's name and no stand-in, so in Firefox a transform above that button is not followed.
 */
const anchor = (popup: HTMLElement, trigger: HTMLElement, pressed: boolean): void => {
  const holder = popup as unknown as Holder;
  let standIn = holder[STAND_IN] as StandIn | undefined;
  /** An id may hold what a CSS name may not (React's ":r1:"). "_" is written out too, so no two ids share a name. */
  const name = `--vera-popover-${popup.id.replace(/[^a-zA-Z0-9-]/g, (each) => `_${each.charCodeAt(0)}_`)}`;
  const use = (which: string): void => popup.style.setProperty('position-anchor', which);
  if (standIn?.trigger !== trigger) {
    if (standIn?.trigger) markAnchor(standIn.trigger, name, false);
    standIn?.release();
    /** A press's `over()` writes the trigger's name after its reads; an open no press served writes it here. */
    standIn = createStandIn({ popup, trigger, parent: popup.parentNode as Node, name, use, part: 'point', mark: pressed ? () => markAnchor(trigger, name, true) : undefined });
    if (!pressed) markAnchor(trigger, name, true);
    holder[STAND_IN] = standIn;
  }
  if (pressed) standIn.over();
  else use(name);
};

/** The popover this press opens, if it opens one: an open one is closed by it, or kept, and stays where it is. */
const openedBy = (button: HTMLButtonElement | undefined): HTMLElement | null => {
  const { command, commandForElement } = (button ?? {}) as { command?: string; commandForElement?: HTMLElement | null };
  /** Of a button with both, `commandfor` is the one the platform follows. */
  const popup = commandForElement
    ? command === 'toggle-popover' || command === 'show-popover'
      ? commandForElement
      : null
    : button?.popoverTargetAction === 'hide'
      ? null
      : (button?.popoverTargetElement as HTMLElement | null | undefined);
  return popup == null || isPopoverOpen(popup) ? null : popup;
};

/** A marked popover with an id, in its button's own root: anchor names are scoped to a tree. */
const anchors = (popup: HTMLElement, trigger: Element): boolean =>
  popup.hasAttribute('data-vera-popover') && popup.id !== '' && trigger.getRootNode() === popup.getRootNode();

const onEvent = (event: Event): void => {
  const root = event.currentTarget as unknown as Holder;
  const node = event.composedPath()[0] as HTMLElement;
  if (event.type === 'click') {
    /** Along the path: the press may begin in an icon's own shadow root. A button in another root is that root's. */
    const button = event.composedPath().find((each) => (each as Element).matches?.('[popovertarget],[commandfor]') && (each as Node).getRootNode() === event.currentTarget) as HTMLButtonElement | undefined;
    /** A press on no popover button makes no timer: most clicks on a page. */
    if (button === undefined) {
      root[PRESSED] = undefined;
      return;
    }
    root[PRESSED] = button;
    const popup = openedBy(button);
    /**
     * Every read of the open before any write: the crossed check, then the stand-in's reads, then their writes. Checked at
     * `beforetoggle`, after the stand-in had written, its computed style laid the page out again (Chromium, traced, 200 first
     * opens: one forced layout an open, in the check or, before it, in the stand-in's read).
     */
    if (popup?.hasAttribute('data-vera-popover')) {
      markPlaced(popup);
      if (anchors(popup, button)) anchor(popup, button, true);
    }
    (button.ownerDocument.defaultView ?? globalThis).setTimeout(() => {
      root[PRESSED] = undefined;
    }, 0);
    return;
  }
  if (!node.hasAttribute?.('data-vera-popover')) return;
  if (event.type === 'toggle') {
    if ((event as ToggleEvent).newState === 'closed') ((node as unknown as Holder)[STAND_IN] as StandIn | undefined)?.closed();
    return;
  }
  focusBack(node, event);
  if ((event as ToggleEvent).newState !== 'open') return keepPlaced(node);
  /** The press that opens it checked it already. */
  const pressed = root[PRESSED] as HTMLButtonElement | undefined;
  if (pressed === undefined || openedBy(pressed) !== node) markPlaced(node);
  if (__DEV__ && !node.hasAttribute('aria-label') && !node.hasAttribute('aria-labelledby')) {
    warnOnce('popover', `#${node.id}`, 'popover-no-name', __DEV__ && PROSE['popover-no-name'](), node);
  }
  const trigger = ((event as { source?: Element | null }).source ?? root[PRESSED]) as HTMLElement | undefined;
  /** Served at the button's click, unless a script opened another popover during it. */
  const served = trigger === root[PRESSED] && ((node as unknown as Holder)[STAND_IN] as StandIn | undefined)?.trigger === trigger;
  if (trigger !== undefined && !served && anchors(node, trigger)) anchor(node, trigger, false);
};

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  if (__DEV__) sayRenamed(root, 'popover', [['[data-vera-popover]', 'data-placement']]);
  const holder = root as unknown as Holder;
  if (holder[LISTENING] === true) return;
  holder[LISTENING] = true;
  /** Captured: `beforetoggle` and `toggle` do not bubble, and a click may be stopped on its way up. */
  for (const type of ['click', 'beforetoggle', 'toggle']) root.addEventListener(type, onEvent, true);
};

if (typeof document !== 'undefined') adopt(document);
