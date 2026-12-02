import type { ComponentDemo } from '@verajs/shared-types';

/** A radio in its label, as an author writes it. */
const radio = (name: string, value: string, label: string, rest = '') => `<label><input type="radio" name="${name}" value="${value}"${rest}> ${label}</label>`;

/**
 * **<vera-radio-group>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const radioGroupDemo = {
  ask: 'Judge the five looks, the pill moving, the stars under the pointer, and the focus ring. Try the arrows past both ends, Home and End, and pressing the chosen one where it can be cleared.',
  states: [
    {
      title: 'Default',
      markup: `<vera-radio-group><fieldset><legend>Shipping</legend>${radio('ship', 'std', 'Standard', ' checked')}${radio('ship', 'exp', 'Express')}${radio('ship', 'night', 'Overnight', ' disabled')}</fieldset></vera-radio-group>`,
    },
    {
      title: 'Vertical, can be cleared',
      note: 'deselect: press the chosen one, or Space on it, to clear.',
      markup: `<vera-radio-group orientation="vertical" deselect><fieldset><legend>Rating</legend>${radio('rate', '1', 'Poor')}${radio('rate', '2', 'Fine', ' checked')}${radio('rate', '3', 'Great')}</fieldset></vera-radio-group>`,
    },
    {
      title: 'Segmented',
      markup: `<vera-radio-group appearance="segmented"><fieldset aria-label="View">${radio('view', 'list', 'List', ' checked')}${radio('view', 'grid', 'Grid')}${radio('view', 'map', 'Map')}</fieldset></vera-radio-group>`,
    },
    {
      title: 'Buttons, read-only',
      note: 'readonly: focus moves, the choice does not.',
      markup: `<vera-radio-group appearance="button" readonly><fieldset><legend>Size (set by your plan)</legend>${radio('size', 's', 'Small')}${radio('size', 'm', 'Medium', ' checked')}${radio('size', 'l', 'Large')}</fieldset></vera-radio-group>`,
    },
    {
      title: 'Cards',
      markup: `<vera-radio-group appearance="card"><fieldset><legend>Plan</legend>${radio('plan', 'free', '<span data-vera-part="title">Free</span><span data-vera-part="description">One project</span>', ' checked')}${radio('plan', 'pro', '<span data-vera-part="title">Pro</span><span data-vera-part="description">Unlimited projects and a team</span>')}</fieldset></vera-radio-group>`,
    },
    {
      title: 'Rating, can be cleared',
      note: 'Hover past the chosen star, and before it: the row shows what a press would choose.',
      markup: `<vera-radio-group appearance="rating" deselect><fieldset><legend>Your rating</legend>${[1, 2, 3, 4, 5].map((n) => radio('stars', String(n), n === 1 ? '1 star' : `${n} stars`, n === 3 ? ' checked' : '')).join('')}</fieldset></vera-radio-group>`,
    },
    {
      title: 'Unstyled',
      markup: `<vera-radio-group data-vera-look="none"><fieldset><legend>Plain</legend>${radio('plain', 'a', 'One', ' checked')}${radio('plain', 'b', 'Two')}</fieldset></vera-radio-group>`,
    },
  ],
} as const satisfies ComponentDemo;
