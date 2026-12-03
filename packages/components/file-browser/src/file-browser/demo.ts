import type { ComponentDemo } from '@verajs/shared-types';

const SPANISH = [
  'folders-label="Carpetas"', 'path-label="Carpeta"', 'search-label="Buscar en esta carpeta"', 'files-label="Archivos"',
  'actions-label="Acciones"', 'contents-label="Contenido"', 'dismiss-label="Cerrar"', 'open-text="Abrir"',
  'file-text="Archivo nuevo"', 'folder-text="Carpeta nueva"', 'rename-text="Renombrar"', 'cut-text="Cortar"',
  'copy-text="Copiar"', 'paste-text="Pegar"', 'up-text="Mover a la carpeta superior"', 'remove-text="Eliminar"',
  'name-text="Nombre"', 'size-text="Tamaño"', 'date-text="Fecha"', 'sort-text="Orden: {by}, {direction}"',
  'ascending-text="ascendente"', 'descending-text="descendente"', 'grid-text="Cuadrícula"', 'top-text="Archivos"',
  'kind-text="Carpeta"', 'undo-text="Deshacer"', 'ok-text="Aceptar"', 'cancel-text="Cancelar"',
  'empty-text="No hay nada."', 'unfound-text="Sin resultados."', 'folder-name="Carpeta nueva"', 'file-name="sin título.txt"',
  'remove-question="¿Eliminar {count}?"', 'removed-message="Eliminados: {count}."', 'cut-message="Por mover: {count}."', 'copied-message="Por copiar: {count}."',
  'pattern-text="Un nombre no lleva /"',
  'upload-text="Subir"',
  'uploads-label="Subidas"',
  'retry-text="Reintentar"',
  'retry-label="Reintentar {name}"',
  'cancel-label="Cancelar {name}"',
  'replace-text="Reemplazar"',
  'keep-text="Conservar ambos"',
  'skip-text="Omitir"',
  'conflict-question="Ya existen: {count}."',
  'uploading-message="Subiendo: {count}."',
  'uploaded-message="Subidos: {count}."',
  'unuploaded-message="Fallidos: {count}."',
  'total-text="{done} de {count}"',
  'unread-message="No se pudieron leer: {count}."',
].join(' ');

/**
 * **<vera-file-browser>'s states, as the preview page shows them** (`ComponentDemo`: the page is generated from this, and
 * `tests/component-demos.test.mjs` holds it to the surface, so an attribute or part added to the element is shown here
 * in the same change).
 */
export const fileBrowserDemo = {
  ask: 'A demo is markup and a source is an object, so these are empty. Judge the frame: where the folders, the path, the field and the menus stand, in a wide and a narrow place.',
  states: [
    { title: 'No files yet', markup: '<vera-file-browser></vera-file-browser>' },
    { title: 'In a narrow place, as a grid, by date, newest first', markup: '<div style="max-inline-size:20rem"><vera-file-browser layout="grid" sort="-date" path=""></vera-file-browser></div>' },
    { title: 'In another language', markup: `<vera-file-browser lang="es" ${SPANISH}></vera-file-browser>` },
    { title: 'Unstyled', markup: '<vera-file-browser data-vera-look="none"></vera-file-browser>' },
  ],
  interactive: [
    { part: 'thumbnail', how: 'Give it a source whose items have a thumbnail.' },
    { part: 'description', how: 'Give it a source: each item has one.' },
  ],
} as const satisfies ComponentDemo;
