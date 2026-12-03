import type { ComponentDemo } from '@verajs/shared-types';

const list = (name: string, ...tags: string[]) =>
  `<ul data-vera-part="list">${tags.map((tag) => `<li><label><input type="checkbox" name="${name}" value="${tag}" checked> ${tag}</label></li>`).join('')}</ul>`;

/**
 * **<vera-tag-input>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const tagInputDemo = {
  ask: 'Add by Enter and by comma, paste "a, b, c", remove by the button and by Backspace twice, and walk the tags with the arrows.',
  states: [
    {
      title: 'Default',
      markup: `<vera-tag-input><fieldset><legend>Topics</legend>${list('topic', 'css', 'html')}<label>Add a topic <input name="topic"></label></fieldset></vera-tag-input>`,
    },
    {
      title: 'Addresses, up to 3',
      note: "The input's own type judges each one.",
      markup: `<vera-tag-input max="3" required separators=",; "><fieldset><legend>Send to</legend>${list('to', 'a@example.com')}<label>Add an address <input type="email" name="to"></label></fieldset></vera-tag-input>`,
    },
    {
      title: 'Other words, duplicates allowed',
      markup: `<vera-tag-input lang="es" duplicates remove-label="Quitar {tag}" added-message="{tag} añadido" added-count-message="{count} añadidos" removed-message="{tag} quitado" duplicate-message="{tag} ya está" max-message="No caben más: el máximo es {max}" long-message="{tag} es demasiado largo" short-message="{tag} es demasiado corto" invalid-message="{tag} no se puede añadir" required-message="Añade al menos uno"><fieldset><legend>Temas</legend>${list('tema', 'arte')}<label>Añadir <input name="tema"></label></fieldset></vera-tag-input>`,
    },
    { title: 'Read-only', markup: `<vera-tag-input><fieldset><legend>Read-only</legend>${list('fixed', 'css')}<label>Add <input name="fixed" readonly></label></fieldset></vera-tag-input>` },
    { title: 'Disabled', markup: `<vera-tag-input><fieldset disabled><legend>Disabled</legend>${list('off', 'css')}<label>Add <input name="off"></label></fieldset></vera-tag-input>` },
    { title: 'Unstyled', markup: `<vera-tag-input data-vera-look="none"><fieldset><legend>Plain</legend>${list('plain', 'css')}<label>Add <input name="plain"></label></fieldset></vera-tag-input>` },
  ],
  interactive: [{ part: 'refusal', how: 'Add a tag that is already there.' }],
} as const satisfies ComponentDemo;
