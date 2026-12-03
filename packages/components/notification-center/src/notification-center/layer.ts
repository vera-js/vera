/**
 * **The author's popover, placed under its button and given focus when it opens.** The platform opens it, dismisses it and
 * gives focus back; this names the anchor the sheet places it by, with the shared stand-in where a transform needs one.
 */
import { createCrossed, createStandIn } from '@verajs/components-utils';
import { anchor } from '@vera-hooks/anchor';

const ANCHOR = '--_vera-notification-center-anchor';

/** The counter the library's ids share, so two copies never mint the same. */
export const uidOf = (): { n: number } => ((globalThis as Record<symbol, unknown>)[Symbol.for('vera.uid')] ??= { n: 0 }) as { n: number };

export type Layer = {
  /** What it serves: where a render has swapped either, another is made. */
  readonly popup: HTMLElement;
  readonly trigger: HTMLElement | null;
  release: () => void;
};

/** Takes off a `style` attribute that our own property made. */
const tidy = (node: HTMLElement, styled: boolean): void => {
  if (!styled && node.getAttribute('style') === '') node.removeAttribute('style');
};

/** Adds an anchor name beside those the page gave, and answers how to take it off, where it is still as it was left. */
const giveAnchor = (node: HTMLElement, name: string): (() => void) => {
  const styled = node.hasAttribute('style');
  const before = node.style.getPropertyValue('anchor-name');
  node.style.setProperty('anchor-name', before === '' || before === 'none' ? name : `${before}, ${name}`);
  /** As the engine writes it back, which need not be as it was given. */
  const after = node.style.getPropertyValue('anchor-name');
  return () => {
    if (node.style.getPropertyValue('anchor-name') !== after) return;
    if (before === '') node.style.removeProperty('anchor-name');
    else node.style.setProperty('anchor-name', before);
    tidy(node, styled);
  };
};

/**
 * @param host The element
 * @param popup The author's popup, with or without a `popover`
 * @param trigger The author's button, or null
 * @param opened Called at each opening, once focus is in the popup
 */
export const serveLayer = (host: HTMLElement, popup: HTMLElement, trigger: HTMLElement | null, opened: () => void): Layer => {
  const onToggle = (event: Event) => {
    if ((event as ToggleEvent).newState !== 'open') {
      standIn?.closed();
      crossed?.closed();
      return;
    }
    crossed?.opened();
    /** Focus the author put inside (`autofocus`) stays there. */
    if (!popup.contains((host.getRootNode() as Document | ShadowRoot).activeElement)) popup.focus({ preventScroll: true });
    opened();
  };
  popup.addEventListener('toggle', onToggle);

  let standIn: ReturnType<typeof createStandIn> | null = null;
  let crossed: ReturnType<typeof createCrossed> | null = null;
  const onBeforeToggle = (event: Event) => {
    if ((event as ToggleEvent).newState === 'open') crossed?.opening();
  };
  popup.addEventListener('beforetoggle', onBeforeToggle);
  let unplace = () => {};
  if (trigger !== null && popup.hasAttribute('popover')) {
    const name = `--_vera-notification-center-${++uidOf().n}`;
    const styled = popup.hasAttribute('style');
    const takeAnchor = giveAnchor(trigger, name);
    const use = (anchorName: string) => popup.style.setProperty(ANCHOR, anchorName);
    use(name);
    const point = createStandIn({ popup, trigger, parent: host, name, use, part: 'point' });
    standIn = point;
    crossed = createCrossed(popup, trigger, anchor, true);
    /** Before the platform's own `popovertarget` action, which runs after this event. */
    const onClick = () => {
      /** Safari gives a pressed button no focus, so the popover would have nowhere to give it back to. */
      if (!trigger.matches(':focus')) trigger.focus({ preventScroll: true });
      point.over();
    };
    trigger.addEventListener('click', onClick);
    unplace = () => {
      trigger.removeEventListener('click', onClick);
      point.release();
      takeAnchor();
      popup.style.removeProperty(ANCHOR);
      tidy(popup, styled);
    };
  }

  return {
    popup,
    trigger,
    release: () => {
      popup.removeEventListener('toggle', onToggle);
      popup.removeEventListener('beforetoggle', onBeforeToggle);
      crossed?.closed();
      unplace();
    },
  };
};
