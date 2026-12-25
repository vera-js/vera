import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-button>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const buttonDemo = {
  ask: 'Judge the three intents in each fill, the scales against the page text, and pending: the label stays in place under the mark and the width does not move. Tab to each: the focus ring shows, and the pending button keeps focus.',
  states: [
    { title: 'Neutral, outlined (the defaults)', markup: '<vera-button><button type="button">Cancel</button></vera-button>' },
    {
      title: 'Filled, each intent: hover one (it fills at 94% of its intent, in light and dark alike)',
      markup:
        '<vera-button appearance="filled"><button type="button">Continue</button></vera-button> <vera-button variant="brand" appearance="filled"><button type="button">Save</button></vera-button> <vera-button variant="danger" appearance="filled"><button type="button">Delete</button></vera-button>',
    },
    { title: 'Danger, plain', markup: '<vera-button variant="danger" appearance="plain"><button type="button">Delete</button></vera-button>' },
    {
      title: 'Scales',
      markup:
        '<vera-button scale="sm"><button type="button">Small</button></vera-button> <vera-button scale="md"><button type="button">Medium</button></vera-button> <vera-button scale="lg"><button type="button">Large</button></vera-button>',
    },
    {
      title: 'Shape: icon buttons, square and circle, at each scale',
      markup:
        '<vera-button shape="square" scale="sm"><button type="button" aria-label="Add"><svg aria-hidden="true" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v10M3 8h10"/></svg></button></vera-button> <vera-button shape="square"><button type="button" aria-label="Add"><svg aria-hidden="true" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v10M3 8h10"/></svg></button></vera-button> <vera-button shape="circle" scale="lg" variant="brand" appearance="filled"><button type="button" aria-label="Add"><svg aria-hidden="true" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3v10M3 8h10"/></svg></button></vera-button>',
    },
    {
      title: 'Pending',
      markup:
        '<vera-button variant="brand" appearance="filled" pending pending-label="Saving" done-label="Saved"><button type="button">Save changes</button></vera-button>',
    },
    {
      title: 'Pending, and the label says it',
      markup:
        '<vera-button pending pending-mark="none" pending-label="Removing"><button type="button">Removing… 40%</button></vera-button>',
    },
    {
      title: 'A toggle, off and on: filled, then outlined',
      markup:
        '<vera-button variant="brand" appearance="filled"><button type="button" aria-pressed="false">Follow</button></vera-button> <vera-button variant="brand" appearance="filled"><button type="button" aria-pressed="true">Follow</button></vera-button> <vera-button><button type="button" aria-pressed="false">Mute</button></vera-button> <vera-button><button type="button" aria-pressed="true">Mute</button></vera-button>',
    },
    { title: 'A link stays a link', markup: '<vera-button appearance="plain"><a href="#next">Next page</a></vera-button>' },
    { title: 'Look none', markup: '<vera-button data-vera-look="none"><button type="button">Unstyled</button></vera-button>' },
  ],
} as const satisfies ComponentDemo;
