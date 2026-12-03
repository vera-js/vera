/** A file browser: folders in a tree, the open folder as a list or a grid, a path, a search, and what you do with files. `files.js` is yours. */
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/breadcrumb';
import '@vera-components/listbox';
import '@vera-components/menu';
import '@vera-components/tree';
import * as files from './files.js';

wire([renderer, styles]);
const $ = (selector) => document.querySelector(selector);
const [tree, contents, rows, path, search, dialog] = ['vera-tree', 'vera-listbox', '#rows', '#path', '#search', '#ask'].map($);
const byName = new Intl.Collator(undefined, { numeric: true });
const size = new Intl.NumberFormat(undefined, { notation: 'compact', style: 'unit', unit: 'byte', unitDisplay: 'narrow' });
/** The open folder is one thing, and the tree, the path and the contents show it. Opening it is not choosing it. */
let open = '';
let items = [];
let order = { by: 'name', down: false };
let loading;

const folderItem = ({ path: at, name }) => {
  const item = document.createElement('li');
  item.dataset.path = at;
  item.setAttribute('aria-expanded', 'false');
  item.innerHTML = '<span></span><ul data-vera-lazy></ul>';
  item.firstChild.textContent = name;
  return item;
};
const branchOf = (folder) => (folder === '' ? null : [...tree.querySelectorAll('li')].find((item) => item.dataset.path === folder));
/** The folders in `folder`, read again; a branch that is not loaded is left for its opening. */
const fill = async (folder, opening = false) => {
  const item = branchOf(folder);
  const group = folder === '' ? tree.querySelector('ul') : item?.querySelector('ul');
  if (!group || (!opening && group.hasAttribute('data-vera-lazy'))) return;
  const folders = (await files.list(folder)).filter((each) => each.folder).sort((a, b) => byName.compare(a.name, b.name));
  /** What stands right is not moved: focus is in one of them. */
  for (const [i, each] of folders.entries()) {
    const node = branchOf(each.path) ?? folderItem(each);
    if (group.children[i] !== node) group.insertBefore(node, group.children[i] ?? null);
  }
  while (group.children.length > folders.length) group.lastElementChild.remove();
  /** The tree ends the wait when items come. None came. */
  if (item && folders.length === 0) [group, item].forEach((node, i) => node.removeAttribute(['data-vera-lazy', 'aria-busy'][i]));
};

const draw = () => {
  const text = search.value.trim().toLocaleLowerCase();
  const compare = order.by === 'name' ? (a, b) => byName.compare(a.name, b.name) : (a, b) => (a[order.by] < b[order.by] ? -1 : Number(a[order.by] > b[order.by]));
  const shown = items.filter((item) => item.name.toLocaleLowerCase().includes(text));
  shown.sort((a, b) => Number(b.folder) - Number(a.folder) || (order.down ? -1 : 1) * compare(a, b));
  rows.replaceChildren(
    ...shown.map((item) => {
      const row = document.createElement('li');
      row.dataset.path = item.path;
      row.draggable = true;
      row.innerHTML = '<span aria-hidden="true"></span> <span></span> <small data-vera-part="description"></small>';
      const [icon, name, about] = row.children;
      icon.textContent = item.folder ? '📁' : /\.(jpe?g|png|webp)$/i.test(item.name) ? '🖼️' : '📄';
      name.textContent = item.name;
      about.textContent = item.folder ? 'Folder' : `${size.format(item.size)}, ${item.date}`;
      return row;
    })
  );
  $('#none').hidden = shown.length > 0;
  const steps = open.split('/').slice(0, -1);
  path.replaceChildren(
    ...['Files', ...steps].map((name, i) => {
      const step = document.createElement('li');
      step.append(Object.assign(document.createElement('a'), { href: `#${steps.slice(0, i).map((each) => `${each}/`).join('')}`, textContent: name }));
      if (i === steps.length) step.firstChild.setAttribute('aria-current', 'page');
      return step;
    })
  );
};
/** A folder that answers late, after another was opened, is thrown away. */
const show = async (folder = open) => {
  loading?.abort();
  const { signal } = (loading = new AbortController());
  try {
    const found = await files.list(folder, signal);
    if (signal.aborted) return;
    if (folder !== open) search.value = '';
    [open, items] = [folder, found];
    draw();
  } catch (error) {
    if (!signal.aborted) say(error.message);
  }
};
const say = (text) => ($('#said').textContent = text);
/** Does it, says what went wrong, and reads again the folders it touched. */
const act = async (work, ...touched) => {
  say('');
  await work.catch((error) => say(error.message));
  for (const folder of new Set([open, ...touched])) await fill(folder);
  await show();
};
const chosen = () => [...rows.querySelectorAll('[aria-selected="true"]')].map((row) => row.dataset.path);
const ask = (label, value, then) => {
  const [input] = dialog.querySelectorAll('input');
  dialog.querySelector('span').textContent = label;
  input.value = value;
  dialog.returnValue = '';
  dialog.showModal();
  input.setSelectionRange(0, value.lastIndexOf('.') > 0 ? value.lastIndexOf('.') : value.length);
  dialog.onclose = () => dialog.returnValue === 'save' && input.value.trim() !== '' && then(input.value.trim());
};
const actions = {
  open: ([at]) => (at?.endsWith('/') ? show(at) : at && say(`Open ${at}: your page shows it here`)),
  file: () => ask('New file', 'untitled.txt', (name) => ((search.value = ''), act(files.create(open, name)))),
  folder: () => ask('New folder', 'New folder', (name) => ((search.value = ''), act(files.create(open, `${name}/`)))),
  rename: ([at]) => at && ask('Rename', at.replace(/\/$/, '').split('/').pop(), (name) => act(files.rename(at, name))),
  up: (paths) => open !== '' && paths.length > 0 && act(files.move(paths, files.parentOf(open)), files.parentOf(open)),
  delete: (paths) => paths.length > 0 && confirm(`Delete ${paths.length}?`) && act(files.remove(paths)),
};

/** Right-click on a row that is not chosen chooses it alone, as a file manager does. */
rows.addEventListener('contextmenu', ({ target }) => target.closest('li')?.getAttribute('aria-selected') === 'false' && target.closest('li').click());
$('vera-menu').addEventListener('menuaction', ({ detail }) => setTimeout(() => actions[detail.value]?.(chosen())));
contents.addEventListener('dblclick', ({ target }) => target.closest('li') && actions.open([target.closest('li').dataset.path]));
contents.addEventListener('keydown', (event) => {
  const at = event.target.dataset?.path;
  const name = { Enter: 'open', F2: 'rename', Delete: 'delete' }[event.key];
  if (!at || !name || event.defaultPrevented) return;
  event.preventDefault();
  actions[name](name === 'delete' ? chosen() : [at]);
});
rows.addEventListener('dragstart', (event) => {
  const at = event.target.dataset?.path;
  if (!at) return;
  const paths = chosen().includes(at) ? chosen() : [at];
  event.dataTransfer.setData('text/plain', paths.join('\n'));
  event.dataTransfer.effectAllowed = 'move';
  tree.takeDrag(event, paths, (to) => (to?.dataset.path ?? '') !== open && !paths.some((each) => each.endsWith('/') && to?.dataset.path.startsWith(each)));
});
tree.addEventListener('treedrop', ({ detail: { data, to } }) => act(files.move(data, to?.dataset.path ?? ''), to?.dataset.path ?? ''));
tree.addEventListener('treeselect', ({ detail }) => detail.items[0] && show(detail.items[0].dataset.path));
tree.addEventListener('treeload', ({ detail }) => fill(detail.item.dataset.path, true).catch((error) => say(error.message)));
tree.addEventListener('treefiles', ({ detail: { files: dropped, to } }) => act(Promise.all(dropped.map((file) => files.create(to?.dataset.path ?? '', file.name))), to?.dataset.path ?? ''));
path.addEventListener('click', (event) => event.target.closest('a') && (event.preventDefault(), show(decodeURI(event.target.closest('a').hash.slice(1)))));
search.addEventListener('input', draw);
$('#view').addEventListener('click', ({ currentTarget }) => {
  const grid = contents.getAttribute('layout') !== 'grid';
  contents.setAttribute('layout', grid ? 'grid' : 'list');
  currentTarget.setAttribute('aria-pressed', String(grid));
});
$('#sort').addEventListener('click', ({ target: { value } }) => value && ((order = { by: value, down: order.by === value && !order.down }), draw()));
fill('');
show('');
