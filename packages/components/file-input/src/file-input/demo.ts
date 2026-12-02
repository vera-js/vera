import type { ComponentDemo } from '@verajs/shared-types';

/**
 * **<vera-file-input>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const fileInputDemo = {
  ask: 'Pick files, drop some, drag across the zone slowly (it must not flicker), remove one by keyboard, and choose one over the limit.',
  states: [
    { title: 'Default', markup: '<vera-file-input><label>Document <input type="file" name="document"></label></vera-file-input>' },
    {
      title: 'Images, limited, joined to what is there',
      markup:
        '<vera-file-input previews append max-size="2MB" max-files="3"><label>Photos, up to 3 of 2 MB <input type="file" name="photos" accept="image/*" multiple></label><ul data-vera-part="list" aria-label="Photos"></ul></vera-file-input>',
    },
    {
      title: 'Other words',
      note: 'Every string is an attribute.',
      markup:
        '<vera-file-input lang="es" list-label="Archivos elegidos" remove-label="Quitar {name}" chosen-message="{count} archivos elegidos" chosen-message-one="{count} archivo elegido" removed-message="{name} quitado" type-message="{name} no es de un tipo aceptado" size-message="{name} pesa más de {max}" max-files-message="Demasiados archivos: el máximo es {max}" one-message="Solo se puede elegir un archivo" folder-message="Aquí no se puede soltar una carpeta" unread-message="No se pudo leer la carpeta"><label>Documento <input type="file" name="doc"></label></vera-file-input>',
    },
    { title: 'Disabled', markup: '<vera-file-input><label>Document <input type="file" name="off" disabled></label></vera-file-input>' },
    { title: 'Unstyled', markup: '<vera-file-input data-vera-look="none"><label>Document <input type="file" name="plain"></label></vera-file-input>' },
  ],
  interactive: [
    { part: 'file', how: 'Choose a file.' },
    { part: 'name', how: 'Choose a file.' },
    { part: 'size', how: 'Choose a file.' },
    { part: 'remove', how: 'Choose a file.' },
    { part: 'preview', how: 'Choose an image where the images are shown.' },
    { part: 'reason', how: 'Choose a file over the limit.' },
    { part: 'refusal', how: 'Drop two files on the first one.' },
  ],
} as const satisfies ComponentDemo;
