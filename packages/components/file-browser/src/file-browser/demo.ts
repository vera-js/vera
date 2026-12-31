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
  ask: 'Open a folder, make one, rename a file with F2, delete it and take it back, find by a name. Then judge the frame of the empty ones: where the folders, the path, the field and the menus stand, in a wide and a narrow place.',
  states: [
    {
      title: 'Files kept in the page',
      note: 'The source here is a list in memory: a reload brings it back.',
      markup: '<vera-file-browser></vera-file-browser>',
      script: `let files = [
  { path: 'Notes/', name: 'Notes', folder: true },
  { path: 'Notes/Ideas.md', name: 'Ideas.md', folder: false, size: 1200, date: '2026-05-12' },
  { path: 'Pictures/', name: 'Pictures', folder: true },
  { path: 'README.md', name: 'README.md', folder: false, size: 4300, date: '2026-06-01' },
];
const folderOf = (path) => path.slice(0, path.replace(/\\/$/, '').lastIndexOf('/') + 1);

root.querySelector('vera-file-browser').source = {
  list: async (folder) => files.filter(({ path }) => folderOf(path) === folder),
  create: async (folder, name, { folder: isFolder }) => {
    files = [...files, { path: folder + name + (isFolder ? '/' : ''), name, folder: isFolder, size: 0 }];
  },
  rename: async (path, name) => {
    const to = folderOf(path) + name + (path.endsWith('/') ? '/' : '');
    files = files.map((file) => (file.path === path ? { ...file, path: to, name } : file.path.startsWith(path) && path.endsWith('/') ? { ...file, path: to + file.path.slice(path.length) } : file));
    return [[path, to]];
  },
  remove: async (paths) => {
    const before = files;
    files = files.filter((file) => !paths.some((path) => file.path === path || (path.endsWith('/') && file.path.startsWith(path))));
    return before;
  },
  restore: async (before) => {
    files = before;
  },
};`,
    },
    { title: 'No files yet', markup: '<vera-file-browser></vera-file-browser>' },
    { title: 'In a narrow place, as a grid, by date, newest first', markup: '<div style="max-inline-size:20rem"><vera-file-browser layout="grid" sort="-date" path=""></vera-file-browser></div>' },
    { title: 'In another language', markup: `<vera-file-browser lang="es" ${SPANISH}></vera-file-browser>` },
    { title: 'Unstyled', markup: '<vera-file-browser data-vera-look="none"></vera-file-browser>' },
  ],
  interactive: [
    { part: 'folder', how: 'Give it a source with a folder in it.' },
    { part: 'file', how: 'Give it a source with a file in it.' },
    { part: 'thumbnail', how: 'Give it a source whose items have a thumbnail.' },
    { part: 'description', how: 'Give it a source: each item has one.' },
  ],
} as const satisfies ComponentDemo;
