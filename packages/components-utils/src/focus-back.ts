/**
 * **The focus of a popover in a shadow root goes back where it was.** The platform gives it back to what had it before the popover opened. Chromium
 * remembers that by the document's `activeElement`, which for a focus in a shadow root is its host, so in one the focus is lost at Escape and at every
 * other close with the focus inside (Chromium 159; a plain `<div popover>` too; Firefox 159 and WebKit 27 give it back: docs/BROWSER-LEDGER.md).
 * Out of a shadow root this does nothing.
 */

/** On the popover: what had the focus in its shadow root as it opened. A string, so a second copy of the library reads it. */
const BEFORE = '_$veraFocusBefore$';

/** At each `beforetoggle` of the popover, whichever way it goes: at a close the focus is still inside then, or has gone where the user went. */
export const focusBack = (popup: HTMLElement, event: Event): void => {
  const root = popup.getRootNode() as Partial<ShadowRoot>;
  if (root.host === undefined) return;
  const held = popup as unknown as Record<string, HTMLElement | null | undefined>;
  if ((event as ToggleEvent).newState === 'open') held[BEFORE] = root.activeElement as HTMLElement | null;
  else {
    /** By the tree that is drawn: what is slotted into the popover is inside too. */
    if (popup.matches(':focus-within')) held[BEFORE]?.focus({ preventScroll: true });
    /** Or a button taken out of the page lived as long as its popover. */
    held[BEFORE] = undefined;
  }
};
