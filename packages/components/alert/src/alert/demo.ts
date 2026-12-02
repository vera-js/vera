import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-alert>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const alertDemo = {
  ask: 'Judge the edge colors beside each other, the space between title and text, and the close button. Dismiss one from the keyboard: focus goes to the next control on the page.',
  states: [
    { title: 'Neutral, text only', markup: '<vera-alert><p>Your trial ends in three days.</p></vera-alert>' },
    { title: 'Info', markup: '<vera-alert variant="info"><h3>New editor</h3><p>Blocks can be dragged now.</p></vera-alert>' },
    { title: 'Success', markup: '<vera-alert variant="success"><h3>Domain connected</h3></vera-alert>' },
    {
      title: 'Warning, with a link and a close button',
      markup:
        '<vera-alert variant="warning"><h3>Storage almost full</h3><p>2% left. <a href="#plans">See plans</a></p><button type="button" data-vera-part="close" aria-label="Dismiss">×</button></vera-alert>',
    },
    {
      title: 'Danger, its title a plain part and its word its own, never announced',
      markup: '<vera-alert variant="danger" variant-label="Payment failed" announce="none"><strong data-vera-part="title">Card declined</strong><p>Use another card.</p></vera-alert>',
    },
    { title: 'Look none', markup: '<vera-alert data-vera-look="none" variant="warning"><p>Unstyled, still said as a warning.</p></vera-alert>' },
  ],
} as const satisfies ComponentDemo;
