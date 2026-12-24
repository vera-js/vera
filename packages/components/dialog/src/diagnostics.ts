/** **@vera-components/dialog's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it. Each is said
 * once per element.
 */
export const PROSE: Record<string, Prose> = {
  'dialog-no-dialog': () => [
    'has no direct child <dialog>, so there is nothing to open: the element wires the author\'s own <dialog> and renders none.',
    'Put a <dialog> inside it, as its direct child.',
  ],
  'dialog-tag-goes': (markup, press) => [
    'does nothing that your own <dialog> cannot do with a mark on it, and goes away in the next minor version.',
    `Import '@vera-components/dialog/plain', link '@vera-components/dialog/dialog.css', and write ${markup}, opened by a button with ${press}.`,
  ],
  'dialog-plain-no-ask': () => [
    'opened with data-vera-dismiss="ask", which this entry does not know: canceling cancel holds one Escape, and the next closes it unasked.',
    "Import '@vera-components/dialog/plain-ask' in place of '@vera-components/dialog/plain'.",
  ],
  'dialog-no-label': () => [
    'has a dialog with no aria-label, no aria-labelledby and no heading, so a screen reader announces an unnamed dialog.',
    'Start the dialog with a heading (it becomes the name), or give the <dialog> an aria-label.',
  ],
  'dialog-alert-no-autofocus': () => [
    'is an alertdialog with no autofocus, so focus lands on its first focusable element, which may be the destructive action.',
    'Put autofocus on the least destructive button, such as Cancel.',
  ],
  'dialog-alert-no-description': () => [
    'is an alertdialog with no description, so a screen reader announces its title but not the message it asks about.',
    'Mark the message data-vera-part="description", or give the <dialog> an aria-describedby.',
  ],
  'dialog-nonmodal-outside': () => [
    'has dismiss="outside" on a nonmodal dialog, which a press outside does not close: the page beside it is there to be used.',
    'Take dismiss off, or use a popover for a surface that goes away on a press outside.',
  ],
  'dialog-confirm-no-page': () => [
    'there is no page to ask on: no document, or one that shows no modal dialog (a server, a test DOM).',
    'Call it in the browser, in answer to something the user did.',
  ],
  'dialog-confirm-no-element': () => [
    'nothing serves a dialog there, so the question would neither lock the page nor close at a press outside.',
    "Import '@vera-components/dialog/plain' too, link '@vera-components/dialog/dialog.css', and in a shadow root call its adopt(root) first.",
  ],
  'dialog-stays-no-button': () => [
    'opened with dismiss="none" and no button in it, so nobody can close it.',
    'Put a button in it that ends it, such as <form method="dialog"><button>Done</button></form>.',
  ],
  'dialog-ask-too-late': () => [
    "was registered by '@vera-components/dialog' before '@vera-components/dialog/ask' was imported, so dismiss=\"ask\" does nothing.",
    "Import '@vera-components/dialog/ask' first, or alone.",
  ],
  'dialog-no-ask': () => [
    'opened with dismiss="ask", which this entry does not know: canceling cancel holds one Escape, and the next closes it unasked.',
    "Import '@vera-components/dialog/ask' in place of '@vera-components/dialog'.",
  ],
  'dialog-handle-no-button': () => [
    'has a handle and no button, so without a drag (a keyboard has Escape, a switch or a head pointer may have neither) nobody can close it.',
    'Put a close button in the dialog, such as <form method="dialog"><button>Close</button></form>.',
  ],
};
