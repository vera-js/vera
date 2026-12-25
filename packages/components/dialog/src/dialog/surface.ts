import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-dialog>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const dialogSurface = {
  tag: 'vera-dialog',
  description:
    "A modal dialog over the author's own <dialog>: wired in place, opened by the platform's invokers or a trigger, named by its heading, light-dismissible on request, with a host open attribute that binds both ways and a CSS-only sheet placement; with nonmodal, beside a page that stays in use.",
  attributes: [
    {
      name: 'open',
      description:
        'Observed. Present: the dialog is open as a modal; written by the app it opens or closes it, and a user close (Escape, a form, an invoker, an outside press) removes it, so bound state stays in step. Not the <dialog>\'s own open, which is HTML\'s non-modal attribute.',
    },
    { name: 'nonmodal', description: 'Read at connect. Present: opened beside the page, which stays in use and scrolls; Escape closes it only with the focus inside, a press outside does not, and the trigger toggles it. Not for role="alertdialog".' },
    { name: 'dismiss', description: '"outside", read at connect: a press and release both outside the dialog close it (closedby where the engine has it), a role="alertdialog" too; not with nonmodal. "none", read at each opening: Escape does not close it either, only the page or a button does. "ask", read at each opening, with the ./ask entry: every Escape and every press outside fires a cancelable cancel, the second in a row too.' },
    { name: 'placement', description: 'Read by the sheet. "end", "start", "top" or "bottom": docked to that edge, sliding in from it (a drawer); end and start follow the writing direction. Default centered.' },
    { name: 'placement-narrow', description: 'Read by the sheet. The placement in a window under 640 pixels wide, with the same values; any other, such as "center", is centered. Absent: placement at every width.' },
  ],
  properties: [{ name: 'open', type: 'string | null', description: 'The open attribute.' }],
  events: [],
  methods: [],
  slots: [
    { name: 'trigger', description: 'A direct child <button> that opens the dialog (the platform\'s commandfor and command="show-modal").' },
  ],
  parts: [
    { name: 'dialog', description: 'The author\'s direct child <dialog>.' },
    { name: 'handle', description: 'Optional, in a placed dialog: a direct child of the <dialog> that drags it out over its own edge, which closes it.' },
    { name: 'title', description: 'Optional, the dialog\'s name when it has no heading: an element marked data-vera-part="title".' },
    { name: 'description', description: 'Optional, the dialog\'s description (aria-describedby): an element marked data-vera-part="description".' },
    { name: 'cancel', description: 'With confirm() from @vera-components/dialog/confirm: the button that answers false, first focused when the question is dangerous or has a wait.' },
    { name: 'confirm', description: 'With confirm() from @vera-components/dialog/confirm: the button that answers true. It is aria-disabled="true" for as long as its wait lasts.' },
  ],
  states: [
    { on: 'dialog', attribute: 'open', values: [''] },
    { on: 'trigger', attribute: 'aria-expanded', values: ['true', 'false'] },
    { on: 'the dialog confirm() makes, or the tag around it', attribute: 'data-vera-confirm', values: ['', 'danger'] },
  ],
  customStates: [],
  tokens: [
    '--vera-accent',
    '--vera-accent-fg',
    '--vera-bg',
    '--vera-border',
    '--vera-border-control',
    '--vera-danger',
    '--vera-dialog-backdrop',
    '--vera-fg',
    '--vera-focus',
    '--vera-radius',
    '--vera-shadow',
    '--vera-surface',
  ],
} as const satisfies ComponentSurface;
