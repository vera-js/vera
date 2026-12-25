import type { ComponentDemo } from '@verajs/shared-types';

/** **[data-vera-copy-button]'s states, as the preview page shows them**, held to the surface by `tests/attribute-surfaces.test.mjs`. */
export const copyButtonDemo = {
  ask: 'Press each one, then paste. Does the button keep its width as the mark comes and goes, two seconds later? A screen reader hears "Copied" once.',
  states: [
    { title: 'Its own text', markup: '<button type="button" data-vera-copy-button data-vera-copy="npm i @verajs/core">Copy the command</button>' },
    { title: "Another element's text", markup: '<code id="demo-copy-key">abc-123</code> <button type="button" data-vera-copy-button data-vera-copy-from="demo-copy-key" aria-label="Copy the key">⧉</button>' },
    { title: 'Words of your own', markup: '<button type="button" data-vera-copy-button data-vera-copy="hola" data-vera-copied-label="Copiado" data-vera-failed-label="No se pudo copiar" lang="es">Copiar</button>' },
    { title: 'Disabled, and still focusable', markup: '<button type="button" data-vera-copy-button data-vera-copy="nothing" aria-disabled="true">Copy</button>' },
    { title: 'Our look dropped', markup: '<button type="button" data-vera-copy-button data-vera-look="none" data-vera-copy="plain">Copy, with no mark</button>' },
  ],
} as const satisfies ComponentDemo;
