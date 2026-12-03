import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-listbox>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
const box = (value: string, rest = ''): string => `<li><label><input type="checkbox" name="to" value="${value}"${rest}> ${value}</label></li>`;
const radio = (name: string, value: string, rest = ''): string => `<li><label><input type="radio" name="${name}" value="${value}"${rest}> ${value}</label></li>`;

export const listboxDemo = {
  ask: 'Judge the chosen, focused and disabled rows beside each other. Tab in once, then try the arrows and typing a name; in the first list also Space, Shift with the arrows and back, Shift with a press, and Ctrl+A.',
  states: [
    {
      title: 'Your own checkboxes',
      note: 'Before the script runs, a list of checkboxes that submits. Cleo is disabled and passed over; Dan is aria-disabled, so it can be reached and does nothing.',
      markup: `<vera-listbox aria-label="Send to"><ul>${box('Ann', ' checked')}${box('Ben')}${box('Cleo', ' disabled')}<li aria-disabled="true"><label><input type="checkbox" name="to" value="Dan"> Dan</label></li>${box('Eve')}${box('Finn')}${box('Grace')}${box('Hugo')}${box('Iris')}${box('Jack')}${box('Kim')}${box('Leo')}</ul></vera-listbox>`,
    },
    {
      title: 'Radios: one choice, which follows the arrows',
      markup: `<vera-listbox aria-label="City"><ul>${radio('city', 'Lima')}${radio('city', 'New York', ' checked')}${radio('city', 'Newcastle')}${radio('city', 'Oslo')}</ul></vera-listbox>`,
    },
    {
      title: 'Groups, a separator and descriptions',
      markup:
        '<vera-listbox aria-label="Plan"><ul>' +
        '<li><span>Personal</span><ul><li><label><input type="radio" name="plan" value="free"> Free <small data-vera-part="description">One project</small></label></li>' +
        '<li><label><input type="radio" name="plan" value="plus"> Plus <small data-vera-part="description">Ten projects</small></label></li></ul></li>' +
        '<li role="separator"></li>' +
        '<li><span>Work</span><ul><li><label><input type="radio" name="plan" value="team"> Team</label></li></ul></li>' +
        '</ul></vera-listbox>',
    },
    {
      title: 'Required',
      note: "Press Send with nothing chosen: the message is the element's, and focus goes into the list.",
      markup: `<form method="dialog"><vera-listbox aria-label="Toppings" required required-message="Choose at least one topping"><ul>${box('Olives')}${box('Onion')}</ul></vera-listbox><button>Send</button></form>`,
    },
    {
      title: 'No controls: your script hears listboxselect',
      markup: '<vera-listbox aria-label="Layers" selection="multiple"><ul><li aria-selected="true">Background</li><li>Text</li><li>Shapes</li></ul></vera-listbox>',
    },
    {
      title: 'A grid: all four arrows',
      note: 'As many in a line as fit. Up and Down go by where the options are drawn, so make the window narrower and try again.',
      markup: `<vera-listbox aria-label="Pictures" selection="extended" layout="grid"><ul>${['Beach', 'Sunset', 'Harbor', 'Forest', 'Lake', 'Market', 'Bridge', 'Garden', 'Roof'].map((name) => `<li>${name}</li>`).join('')}</ul></vera-listbox>`,
    },
    { title: 'Disabled', markup: `<vera-listbox aria-label="Closed" disabled><ul>${box('Ann', ' checked')}${box('Ben')}</ul></vera-listbox>` },
    { title: 'Unstyled', markup: `<vera-listbox aria-label="Plain" data-vera-look="none"><ul>${box('Ann', ' checked')}${box('Ben')}</ul></vera-listbox>` },
  ],
} as const satisfies ComponentDemo;
