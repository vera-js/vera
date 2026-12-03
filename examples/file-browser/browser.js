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
/** The folder that is shown, and the one asked for, which is shown when it answers. Both are told apart from what is chosen. */
let open = '';
let wanted = '';
let items = [];
let order = { by: 'name', down: false };
let loading;

const say = (text) => ($('#said').textContent = text);
const under = (folder, at) => folder.endsWith('/') && at.startsWith(folder);
/** Makes `group` hold `nodes` in order. What stands right is not moved, and focus stays where it was. */
const arrange = (group, nodes) => {
  const had = document.activeElement;
  nodes.forEach((node, i) => group.children[i] !== node && group.insertBefore(node, group.children[i] ?? null));
  while (group.children.length > nodes.length) group.lastElementChild.remove();
  if (group.contains(had) && document.activeElement !== had) had.focus();
};
const folderItem = ({ path: at, name }) => {
  const item = document.createElement('li');
  item.dataset.path = at;
  item.setAttribute('aria-expanded', 'false');
  item.innerHTML = '<span></span><ul data-vera-lazy></ul>';
  item.firstChild.textContent = name;
  return item;
};
const branchOf = (folder) => [...tree.querySelectorAll('li')].find((item) => item.dataset.path === folder);
/** The folders in `folder`, read again; a branch that is not loaded is left for its opening. */
const fill = async (folder, opening = false) => {
  const group = folder === '' ? tree.querySelector('ul') : branchOf(folder)?.querySelector('ul');
  if (!group || (!opening && group.hasAttribute('data-vera-lazy'))) return;
  const folders = (await files.list(folder)).filter((each) => each.folder).sort((a, b) => byName.compare(a.name, b.name));
  arrange(group, folders.map((each) => branchOf(each.path) ?? folderItem(each)));
  /** Nothing came: this is how the tree is told that the wait is over. */
  if (folders.length === 0) group.removeAttribute('data-vera-lazy');
};

const rowOf = (item, old) => {
  const markup = '<span aria-hidden="true"></span> <span></span> <small data-vera-part="description"></small>';
  const row = old.get(item.path) ?? Object.assign(document.createElement('li'), { draggable: true, innerHTML: markup });
  row.dataset.path = item.path;
  const texts = [item.folder ? '📁' : /\.(jpe?g|png|webp)$/i.test(item.name) ? '🖼️' : '📄', item.name, item.folder ? 'Folder' : `${size.format(item.size)}, ${item.date}`];
  texts.forEach((text, i) => row.children[i].textContent !== text && (row.children[i].textContent = text));
  return row;
};
const draw = () => {
  const text = search.value.trim().toLocaleLowerCase();
  const compare = order.by === 'name' ? (a, b) => byName.compare(a.name, b.name) : (a, b) => (a[order.by] < b[order.by] ? -1 : Number(a[order.by] > b[order.by]));
  const shown = items.filter((item) => item.name.toLocaleLowerCase().includes(text));
  shown.sort((a, b) => Number(b.folder) - Number(a.folder) || (order.down ? -1 : 1) * compare(a, b));
  const old = new Map([...rows.children].map((row) => [row.dataset.path, row]));
  arrange(rows, shown.map((item) => rowOf(item, old)));
  for (const button of $('#sort').children) button.setAttribute('aria-pressed', String(button.value === order.by));
  for (const item of tree.querySelectorAll('li')) item.setAttribute('aria-selected', String(item.dataset.path === open));
  const steps = open.split('/').slice(0, -1);
  /** The links that stay are kept, and the focus of someone who went up by one. */
  while (path.children.length > steps.length + 1) path.lastElementChild.remove();
  path.insertAdjacentHTML('beforeend', '<li><a href="#"></a></li>'.repeat(steps.length + 1 - path.children.length));
  [...path.querySelectorAll('a')].forEach((link, i) => {
    link.textContent = i === 0 ? 'Files' : steps[i - 1];
    link.dataset.path = steps.slice(0, i).map((each) => `${each}/`).join('');
    link.ariaCurrent = i === steps.length ? 'page' : null;
  });
};
/** A folder that answers late, after another was asked for, is thrown away. */
const show = async (folder = wanted) => {
  loading?.abort();
  const { signal } = (loading = new AbortController());
  wanted = folder;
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
/** Does it, says what went wrong, and reads the folders it touched again. `work` answers the `[from, to]` of what has another path now. */
const act = async (work, ...touched) => {
  say('');
  try {
    for (const [from, to] of (await work) ?? []) {
      for (const row of rows.children) if (row.dataset.path === from) row.dataset.path = to;
      [open, wanted] = [open, wanted].map((each) => (under(from, each) ? to + each.slice(from.length) : each));
    }
  } catch (error) {
    say(error.message);
  }
  for (const folder of new Set([open, ...touched])) await fill(folder).catch((error) => say(error.message));
  await show();
};
const moveTo = (paths, to) => act(files.move(paths, to), to, ...paths.map(files.parentOf));
const chosen = () => [...rows.querySelectorAll('[aria-selected="true"]')].map((row) => row.dataset.path);
const ask = (label, value, then) => {
  const input = dialog.querySelector('input');
  dialog.querySelector('span').textContent = label;
  input.value = value;
  dialog.returnValue = '';
  dialog.showModal();
  input.setSelectionRange(0, value.lastIndexOf('.') > 0 ? value.lastIndexOf('.') : value.length);
  dialog.onclose = () => dialog.returnValue === 'save' && input.value.trim() !== '' && then(input.value.trim());
};
const make = (label, value, end) => ask(label, value, (name) => ((search.value = ''), act(files.create(open, name + end))));
const actions = {
  open: ([at]) => (at?.endsWith('/') ? show(at) : at && say(`Open ${at}: your page shows it here`)),
  file: () => make('New file', 'untitled.txt', ''),
  folder: () => make('New folder', 'New folder', '/'),
  rename: ([at]) => at && ask('Rename', files.nameOf(at), (name) => act(files.rename(at, name), files.parentOf(at))),
  up: (paths) => open !== '' && paths.length > 0 && moveTo(paths, files.parentOf(open)),
  delete: (paths) => paths.length > 0 && confirm(`Delete ${paths.length}?`) && act(files.remove(paths)),
};

/** A right-click on a row that is not chosen chooses it alone, as a file manager does. */
rows.addEventListener('contextmenu', ({ target }) => target.closest('li')?.getAttribute('aria-selected') === 'false' && target.closest('li').click());
$('vera-menu').addEventListener('menuaction', ({ detail }) => setTimeout(() => actions[detail.value]?.(chosen())));
contents.addEventListener('dblclick', ({ target }) => target.closest('li') && actions.open([target.closest('li').dataset.path]));
contents.addEventListener('keydown', (event) => {
  const name = { Enter: 'open', F2: 'rename', Delete: 'delete' }[event.key];
  if (!event.target.dataset.path || !name || event.defaultPrevented) return;
  event.preventDefault();
  actions[name](name === 'delete' ? chosen() : [event.target.dataset.path]);
});
rows.addEventListener('dragstart', (event) => {
  const at = event.target.dataset?.path;
  if (!at) return;
  const paths = chosen().includes(at) ? chosen() : [at];
  event.dataTransfer.setData('text/plain', paths.join('\n'));
  event.dataTransfer.effectAllowed = 'move';
  tree.takeDrag(event, paths, (to) => (to?.dataset.path ?? '') !== open && !paths.some((each) => under(each, to?.dataset.path ?? '')));
});
tree.addEventListener('treedrop', ({ detail: { data, to } }) => moveTo(data, to?.dataset.path ?? ''));
/** Canceled: the tree would move its own items and no file. */
tree.addEventListener('beforetreemove', (event) => {
  event.preventDefault();
  moveTo(event.detail.items.map((item) => item.dataset.path), event.detail.to?.dataset.path ?? '');
});
tree.addEventListener('treeselect', ({ detail }) => detail.items[0] && show(detail.items[0].dataset.path));
tree.addEventListener('treeload', ({ detail }) => fill(detail.item.dataset.path, true).catch((error) => say(error.message)));
tree.addEventListener('treefiles', ({ detail: { files: dropped, to } }) => act(Promise.all(dropped.map((file) => files.create(to?.dataset.path ?? '', file.name))).then(() => []), to?.dataset.path ?? ''));
/** Files dropped beside the tree: the browser would open them, and the page would be gone. */
for (const type of ['dragover', 'drop']) addEventListener(type, (event) => event.dataTransfer?.types.includes('Files') && event.preventDefault());
path.addEventListener('click', (event) => event.target.closest('a') && (event.preventDefault(), show(event.target.closest('a').dataset.path)));
search.addEventListener('input', draw);
$('#view').addEventListener('click', ({ currentTarget }) => {
  contents.setAttribute('layout', contents.getAttribute('layout') === 'grid' ? 'list' : 'grid');
  currentTarget.setAttribute('aria-pressed', String(contents.getAttribute('layout') === 'grid'));
});
$('#sort').addEventListener('click', ({ target: { value } }) => value && ((order = { by: value, down: order.by === value && !order.down }), draw()));
fill('');
show('');
