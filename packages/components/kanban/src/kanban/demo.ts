import type { ComponentDemo } from '@verajs/shared-types';

const card = (name: string): string => `<li><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`;
const column = (id: string, name: string, cards: string, more = ''): string =>
  `<section aria-labelledby="demo-${id}"><h3 id="demo-${id}">${name}</h3><ul data-column="${id}"${more}>${cards}</ul></section>`;

/**
 * **<vera-kanban>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const kanbanDemo = {
  ask: 'Drag a card to another column, by mouse and by touch, and to the empty one. Then press a handle and press a place. Then, from a handle: Space, the four arrows, Space; and again with Escape.',
  states: [
    {
      title: 'Three columns, one of them empty and one with a limit',
      markup: `<vera-kanban>${column('todo', 'To do', card('Fix login') + card('Write the release note') + card('Order paper'))}${column('doing', 'Doing, at most 2', card('Move the server') + card('Paint'), ' data-limit="2"')}${column('done', 'Done', '<li data-vera-part="empty">No cards yet</li>')}</vera-kanban>`,
    },
    {
      title: 'A column that takes nothing, and another language',
      markup: `<div lang="es"><vera-kanban lifted-message="{item}, {position} de {count} en {column}" moved-message="{item}, {position} de {count} en {column}" dropped-message="{item} en {column}, {position} de {count}" canceled-message="{item} vuelve a {column}" refused-message="{column} no admite tarjetas" over-message="{column} supera su límite de {limit}">${column('abierto', 'Abierto', card('Uno') + card('Dos'))}${column('archivo', 'Archivo', card('Tres'), ' data-closed')}</vera-kanban></div>`,
    },
    { title: 'Unstyled', markup: `<vera-kanban data-vera-look="none">${column('a', 'A', card('One'))}${column('b', 'B', card('Two'))}</vera-kanban>` },
  ],
} as const satisfies ComponentDemo;
