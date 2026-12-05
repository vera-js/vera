import type { ComponentDemo } from '@verajs/shared-types';

const PEOPLE = '<option value="ann">Ann Lee</option><option value="bo">Bo Díaz</option><option value="cy" disabled>Cy Ek (away)</option><option value="dee">Dee Ní Bhriain</option>';

/**
 * **<vera-mention-input>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const mentionInputDemo = {
  ask: 'Type @ and a letter, and choose by Enter, Tab or a press. Undo. Type an address and see that nothing opens. Enter after @ alone is a new line.',
  states: [
    { title: 'People', markup: `<vera-mention-input><label>Comment<br><textarea name="body" rows="4" cols="40"></textarea></label><datalist>${PEOPLE}</datalist></vera-mention-input>` },
    {
      title: 'People and labels, in another language',
      markup:
        '<vera-mention-input lang="es" trigger="@ #" count-label="Sugerencias: {total}" more-label="{shown} de {total}" empty-label="Sin sugerencias" loading-label="Cargando">' +
        `<label>Comentario<br><textarea name="body" rows="3" cols="40"></textarea></label><datalist data-trigger="@">${PEOPLE}</datalist>` +
        '<datalist data-trigger="#"><option>urgente</option><option>diseño</option></datalist></vera-mention-input>',
    },
    { title: 'One line, and the page filters', markup: `<vera-mention-input filter="none"><label>To <input name="to" size="40"></label><datalist>${PEOPLE}</datalist></vera-mention-input>` },
    { title: 'Unstyled', markup: `<vera-mention-input data-vera-look="none"><label>Comment<br><textarea rows="3" cols="40"></textarea></label><datalist>${PEOPLE}</datalist></vera-mention-input>` },
  ],
  interactive: [
    { part: 'list', how: 'Type @ in the first field.' },
    { part: 'option', how: 'Type @: each person is one.' },
    { part: 'option-value', how: 'Type @: the name that is written.' },
    { part: 'option-label', how: 'Type @: the second line of a person.' },
    { part: 'marks', how: 'Choose a person: the name is marked in the text.' },
    { part: 'more', how: 'Where there are more people than are drawn, or the datalist has aria-busy="true": the last line.' },
  ],
} as const satisfies ComponentDemo;
