/**
 * **The docs' search**: Vera CMS finds the words in the pages, and the command palette shows the answer. The CMS matches
 * whole words, so what is still being typed is looked for in the titles, which the menu already holds.
 */
import { createReader } from 'veracms/read';

const reader = createReader();
const PAGES = ['section', 'page', 'component'];

const row = ({ address, title, about }) => {
  const item = document.createElement('li');
  const link = item.appendChild(document.createElement('a'));
  link.href = address;
  link.append(title);
  if (about) link.appendChild(document.createElement('small')).textContent = about;
  return item;
};
const group = (name, rows) => {
  const item = document.createElement('li');
  item.appendChild(document.createElement('strong')).textContent = name;
  item.appendChild(document.createElement('ul')).append(...rows.map(row));
  return item;
};

/** @param {HTMLElement} palette The `<vera-command-palette>` with its input and its list */
export const searchIn = (palette) => {
  const input = palette.querySelector('input');
  const list = palette.querySelector('ul');
  const titles = [...document.querySelectorAll('.menu a')].map((link) => ({ address: new URL(link.href).pathname, title: link.textContent }));
  let latest = 0;

  const find = async () => {
    const asked = ++latest;
    const text = input.value.trim();
    if (!text) return void list.replaceChildren();
    const words = text.toLowerCase().split(/\s+/);
    const named = titles.filter(({ title }) => words.every((word) => title.toLowerCase().includes(word)));
    list.setAttribute('aria-busy', 'true');
    const ask = (type, limit) => reader.query({ type, search: text, limit, fields: type === 'error' ? [] : ['summary'] }).then(({ items }) => items);
    const [pages, errors] = await Promise.all([ask(PAGES, 8), ask('error', 5)]).catch(() => [[], []]);
    /** A later text has asked since. */
    if (asked !== latest) return;
    const seen = new Set(named.map(({ address }) => address));
    const found = [...named, ...pages.filter(({ address }) => !seen.has(address)).map(({ address, title, data }) => ({ address, title, about: data.summary }))];
    list.replaceChildren(...(found.length ? [group('Pages', found.slice(0, 10))] : []), ...(errors.length ? [group('Errors', errors)] : []));
    list.removeAttribute('aria-busy');
  };
  input.addEventListener('input', find);
  find();
};
