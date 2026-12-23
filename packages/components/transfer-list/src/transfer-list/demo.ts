import type { ComponentDemo } from '@verajs/shared-types';

/** One row of a list of columns. */
const row = (value: string, name: string, more = ''): string => `<li><label><input type="checkbox" name="cols" value="${value}"${more}> ${name}</label></li>`;

/**
 * **<vera-transfer-list>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change). Plain lists, so this package's page needs no other; the README has it around the two elements.
 */
export const transferListDemo = {
  ask: 'Tick and untick rows: an entry comes at the end and goes. Search, then add all and remove all. Take one away by its button and see where focus is. At the limit, press a row that is held back. Then make the window narrow.',
  states: [
    {
      title: 'Two chosen, in an order of their own',
      markup:
        '<vera-transfer-list>' +
        '<label>Find <input type="search" data-vera-part="search"></label> <button type="button" data-vera-part="choose-all" hidden>Add all</button> <button type="button" data-vera-part="remove-all" hidden>Remove all</button>' +
        `<ul aria-label="Columns">${row('name', 'Name', ' checked data-place="2"')}${row('size', 'Size', ' checked data-place="1"')}${row('date', 'Date')}</ul>` +
        '<div><ol data-vera-part="chosen" aria-label="Chosen"></ol><p data-vera-part="empty">Nothing chosen yet.</p></div></vera-transfer-list>',
    },
    {
      title: 'An entry of your own, in another language',
      markup:
        '<vera-transfer-list lang="es" added-message="{item} añadido, {count} en total" removed-message="{item} quitado, {count} en total" all-added-message="Todas añadidas" all-removed-message="Todas quitadas" found-message="{count} encontradas">' +
        '<template data-vera-part="entry"><li><b data-vera-part="label"></b> <button type="button" data-vera-part="remove" aria-label="Quitar {item}">Quitar</button></li></template>' +
        `<ul aria-label="Columnas">${row('nombre', 'Nombre', ' checked')}<li><label><input type="checkbox" name="cols" value="peso"> Peso <small data-vera-part="description">en gramos</small></label></li></ul>` +
        '<ul data-vera-part="chosen" aria-label="Elegidas"></ul></vera-transfer-list>',
    },
    {
      title: 'Other words for the default entry',
      markup:
        '<vera-transfer-list move-text="Drag {item}" remove-text="Take {item} out">' +
        `<ul aria-label="Columns">${row('a', 'One', ' checked')}${row('b', 'Two', ' checked disabled')}</ul><ul data-vera-part="chosen" aria-label="Chosen"></ul></vera-transfer-list>`,
    },
    {
      title: 'Two at most, and a search of the chosen',
      markup:
        '<vera-transfer-list max="2" limit-message="Two at most: remove one first"><div>' +
        `<ul aria-label="Columns">${row('a', 'One', ' checked')}${row('b', 'Two', ' checked')}${row('c', 'Three')}</ul><p data-vera-part="limit" hidden>Two at most. Remove one to choose another.</p></div>` +
        '<div><label>Find in the chosen <input type="search" data-vera-part="search-chosen"></label><ol data-vera-part="chosen" aria-label="Chosen"></ol></div></vera-transfer-list>',
    },
    {
      title: 'Unstyled',
      markup: `<vera-transfer-list data-vera-look="none"><ul aria-label="Columns">${row('a', 'One', ' checked')}${row('b', 'Two')}</ul><ul data-vera-part="chosen" aria-label="Chosen"></ul></vera-transfer-list>`,
    },
  ],
  interactive: [{ part: 'handle', how: 'Put the list of the chosen in a <vera-sortable-list>: each entry then has one, as in the README.' }],
} as const satisfies ComponentDemo;
