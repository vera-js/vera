import type { ComponentDemo } from '@verajs/shared-types';

const CLOSE = '<button type="button" data-vera-part="close" aria-label="Close">×</button>';

/**
 * **<vera-toast>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change). Every toast here stays, so the page can be judged without hurry.
 */
export const toastDemo = {
  ask: 'Judge the four variants, the edge color with and without an icon, and the spacing between toasts. Each region sits in its own corner of the screen. Press F8, then Escape: focus goes to a toast and comes back.',
  states: [
    {
      title: 'Served in the markup, each variant (bottom end)',
      markup: `<vera-toast duration="none"><div><span data-vera-part="message">Draft saved</span>${CLOSE}</div><div data-variant="success"><span data-vera-part="message">Published</span>${CLOSE}</div><div data-variant="warning"><span data-vera-part="message">Almost out of space</span>${CLOSE}</div><div data-variant="danger"><span data-vera-part="message">Not saved</span>${CLOSE}</div></vera-toast>`,
    },
    {
      title: 'With an action (top end)',
      markup: `<vera-toast placement="top-end" label="Messages" hotkey="F9" action-hint="Press F9 to undo" close-label="Dismiss" failed-label="That did not work"><div><span data-vera-part="message">Message deleted</span><button type="button" data-vera-part="action">Undo</button>${CLOSE}</div></vera-toast>`,
    },
    {
      title: 'One at a time (bottom start)',
      markup: `<vera-toast placement="bottom-start" max="1" hotkey="none"><div data-duration="60000">First</div><div data-duration="60000">Second, waiting for the first</div></vera-toast>`,
    },
    {
      title: 'By a press (the first region)',
      note: 'toast() from a script: text, a variant, an action that is awaited.',
      markup: '<button type="button" value="saved">Save</button> <button type="button" value="deleted">Delete</button>',
      script: `import { toast } from '@vera-components/toast';

root.addEventListener('click', ({ target }) => {
  if (target.value === 'saved') toast('Draft saved', { variant: 'success', duration: 5000 });
  if (target.value === 'deleted') toast('Message deleted', { action: 'Undo', onAction: () => toast('It is back') });
});`,
    },
    { title: 'Look none (top start)', markup: '<vera-toast placement="top-start" hotkey="none" duration="none" data-vera-look="none"><div>Unstyled</div></vera-toast>' },
  ],
} as const satisfies ComponentDemo;
