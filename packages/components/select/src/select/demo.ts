import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-select>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface).
 */
const FLAVORS =
  '<optgroup label="Classics"><option value="vanilla">Vanilla</option><option value="chocolate" data-description="the safe pick">Chocolate</option></optgroup>' +
  '<vera-option value="pistachio" data-group="Modern"><svg slot="icon" viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="6" fill="currentColor"/></svg> Pistachio<span slot="description">polarizing, correctly</span></vera-option>' +
  '<optgroup label="Modern"><option value="strawberry">Strawberry</option></optgroup>';

export const selectDemo = {
  ask: "Open it near the top and the bottom of the window, and scroll while it is open: the list stays on screen, below or above. Move with the arrow keys, type a letter to jump, search, pick several. Does anything feel slower or stranger than a native select?",
  states: [
    {
      title: 'Single, required, with groups, an icon and a description',
      markup: `<form><vera-select name="flavor" placeholder="Pick a flavor" required required-message="Pick a flavor first" aria-label="Flavor">${FLAVORS}</vera-select></form>`,
    },
    { title: 'An initial value', markup: `<vera-select name="flavor" value="chocolate" aria-label="Flavor">${FLAVORS}</vera-select>` },
    {
      title: 'Several, as chips, clearable',
      markup:
        '<vera-select multi clearable clear-message="Clear all" remove-message="Remove {label}" aria-label="Toppings"><vera-option value="sprinkles" selected><svg slot="icon" viewBox="0 0 16 16" width="16" height="16"><rect x="3" y="7" width="10" height="2" fill="currentColor"/></svg> Sprinkles</vera-option><option value="fudge" selected>Fudge</option><option value="nuts">Nuts</option></vera-select>',
    },
    {
      title: 'Searchable, and creatable',
      markup: `<vera-select searchable creatable search-placeholder="Type a flavor" create-message="Add “{label}”" results-message="{count} flavors" empty-message="No flavor by that name" aria-label="Flavor">${FLAVORS}</vera-select>`,
    },
    {
      title: 'The results message in each plural form',
      note: 'Arabic has all six; type to filter and the count is said in the form its language asks',
      markup: `<p lang="ar" dir="rtl"><vera-select searchable results-message-zero="لا نكهات" results-message-one="نكهة واحدة" results-message-two="نكهتان" results-message-few="{count} نكهات" results-message-many="{count} نكهة" results-message-other="{count} نكهة" aria-label="النكهة">${FLAVORS}</vera-select></p>`,
    },
    {
      title: 'Remote, loading, with an overflow line',
      note: 'The page owns filtering; edits emit the filter event',
      markup:
        '<vera-select remote loading debounce="300" loading-message="Finding flavors…" overflow-message="1,250 more flavors" aria-label="Flavor"><option value="vanilla">Vanilla</option></vera-select>',
    },
    { title: 'As wide as its longest choice', note: 'sizing="options": in a line of text or a toolbar it keeps its width when another choice is made', markup: `Flavor <vera-select sizing="options" value="vanilla" aria-label="Flavor">${FLAVORS}</vera-select> for the cake` },
    { title: 'Disabled', markup: `<vera-select disabled aria-label="Flavor">${FLAVORS}</vera-select>` },
    { title: 'Named by another element', markup: `<p id="sel-named">Favorite flavor</p> <vera-select aria-labelledby="sel-named">${FLAVORS}</vera-select>` },
    {
      title: 'Described by a hint, and invalid',
      markup: `<vera-select aria-label="Flavor" aria-describedby="sel-hint" aria-invalid="true">${FLAVORS}</vera-select> <p id="sel-hint">Pick one we have in stock today</p>`,
    },
    { title: 'In light DOM', note: 'light: rendered into the page, styled by its scoped sheet', markup: `<vera-select light aria-label="Flavor">${FLAVORS}</vera-select>` },
  ],
} as const satisfies ComponentDemo;
