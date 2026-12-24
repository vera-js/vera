import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-dialog>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const dialogDemo = {
  ask: 'Judge the dialog open: its spacing, the backdrop, the form\'s buttons, the alert dialog\'s wording, and the drawer sliding in. Try Escape, a press outside on the dismissible one, and the form\'s Save.',
  states: [
    {
      title: 'Form dialog',
      note: 'A heading names it; the form closes it with a returnValue.',
      markup:
        '<vera-dialog><button slot="trigger">Edit profile</button><dialog><h2>Edit profile</h2><form method="dialog"><label>Name <input name="name" autofocus></label><p><button value="cancel" formnovalidate>Cancel</button> <button value="save">Save</button></p></form></dialog></vera-dialog>',
    },
    {
      title: 'Alert dialog',
      note: 'role="alertdialog": not light-dismissed, as it has no dismiss; autofocus on the least destructive action.',
      markup:
        '<vera-dialog><button slot="trigger">Delete…</button><dialog role="alertdialog"><h2>Delete this file?</h2><p data-vera-part="description">It cannot be restored.</p><form method="dialog"><button value="cancel" autofocus>Cancel</button> <button value="delete">Delete</button></form></dialog></vera-dialog>',
    },
    {
      title: 'Drawer beside the page',
      note: 'nonmodal and placement="end": the page stays in use; the trigger toggles it, and Escape closes it from inside.',
      markup:
        '<vera-dialog nonmodal placement="end"><button slot="trigger">Details</button><dialog aria-label="Details"><p data-vera-part="title">Details</p><form method="dialog"><label>Note <input name="note"></label> <button>Close</button></form></dialog></vera-dialog>',
    },
    {
      title: 'Drawer, dismissible',
      note: 'placement="end" and dismiss="outside": docked to the end edge; a press outside closes it. placement-narrow="bottom": from the bottom in a window under 640 pixels.',
      markup:
        '<vera-dialog placement="end" placement-narrow="bottom" dismiss="outside"><button slot="trigger">Filters</button><dialog aria-label="Filters"><div data-vera-part="handle"></div><p data-vera-part="title">Filters</p>' +
        '<fieldset><legend>Status</legend><label><input type="checkbox" name="status" value="open" checked> Open</label><label><input type="checkbox" name="status" value="review"> In review</label><label><input type="checkbox" name="status" value="done"> Done</label></fieldset>' +
        '<fieldset><legend>Sort by</legend><label><input type="radio" name="sort" value="new" checked> Newest</label><label><input type="radio" name="sort" value="old"> Oldest</label></fieldset>' +
        '<form method="dialog"><button value="apply">Show results</button></form></dialog></vera-dialog>',
    },
    {
      title: 'Open at load',
      note: 'The host\'s open: shown as a modal on connect (in a frame of its own here, since a modal makes the rest of its page inert).',
      framed: true,
      markup: '<vera-dialog open><dialog><h2>Welcome</h2><form method="dialog"><button autofocus>Start</button></form></dialog></vera-dialog>',
    },
  ],
  interactive: [
    { part: 'cancel', how: "Call confirm({ title: 'Delete this file?' }), from @vera-components/dialog/confirm, in a script." },
    { part: 'confirm', how: 'The same, beside it.' },
  ],
} as const satisfies ComponentDemo;
