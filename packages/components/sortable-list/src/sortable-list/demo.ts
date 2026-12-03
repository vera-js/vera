import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-sortable-list>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const sortableListDemo = {
  ask: 'Drag by a handle, by mouse and by touch. Then press a handle and press another row. Then, from a handle: Space, the arrows, Space; and again with Escape.',
  states: [
    {
      title: 'Handles',
      markup:
        '<vera-sortable-list><ul>' +
        '<li><button type="button" data-vera-part="handle" aria-label="Move Milk"></button> Milk</li>' +
        '<li><button type="button" data-vera-part="handle" aria-label="Move Bread"></button> Bread, the dark one from the corner, and two rolls if there are any left</li>' +
        '<li><button type="button" data-vera-part="handle" aria-label="Move Eggs"></button> Eggs</li>' +
        '<li><button type="button" data-vera-part="handle" aria-label="Move Salt"></button> Salt</li>' +
        '</ul></vera-sortable-list>',
    },
    {
      title: 'Numbered, with step buttons and no handle',
      note: 'The buttons can be submit buttons, so a server can move the item with no script.',
      markup:
        '<vera-sortable-list><ol>' +
        '<li>Read <button type="button" data-vera-part="earlier" aria-label="Move Read up">↑</button><button type="button" data-vera-part="later" aria-label="Move Read down">↓</button></li>' +
        '<li>Write <button type="button" data-vera-part="earlier" aria-label="Move Write up">↑</button><button type="button" data-vera-part="later" aria-label="Move Write down">↓</button></li>' +
        '<li>Rest <button type="button" data-vera-part="earlier" aria-label="Move Rest up">↑</button><button type="button" data-vera-part="later" aria-label="Move Rest down">↓</button></li>' +
        '</ol></vera-sortable-list>',
    },
    {
      title: 'Another language, a list that scrolls',
      markup:
        '<div lang="es" style="block-size:8em;overflow:auto"><vera-sortable-list lifted-message="{item}, posición {position} de {count}. Flechas para mover, Espacio para soltar, Escape para cancelar." moved-message="{item}, {position} de {count}" dropped-message="{item} en la posición {position} de {count}" canceled-message="{item} vuelve a la posición {position} de {count}"><ul>' +
        ['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis'].map((name) => `<li><button type="button" data-vera-part="handle" aria-label="Mover ${name}"></button> ${name}</li>`).join('') +
        '</ul></vera-sortable-list></div>',
    },
    {
      title: 'Unstyled',
      markup:
        '<vera-sortable-list data-vera-look="none"><ul>' +
        '<li><button type="button" data-vera-part="handle" aria-label="Move One">=</button> One</li>' +
        '<li><button type="button" data-vera-part="handle" aria-label="Move Two">=</button> Two</li>' +
        '</ul></vera-sortable-list>',
    },
  ],
} as const satisfies ComponentDemo;
