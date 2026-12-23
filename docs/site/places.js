/**
 * **Where each page stands among the others**: the menu, the way down to it, and its neighbors. Vera CMS hands a template
 * this itself after 0.2.1 (`site`); until then it is read from the files here.
 */
import { globSync, readFileSync } from 'node:fs';
import { posix, sep } from 'node:path';

const front = (text, name) => new RegExp(`^${name}: (.+)$`, 'm').exec(text.split('\n---')[0])?.[1];

/**
 * @param {string} library The library's folder
 * @returns {Promise<Map<string, { menu: any[], trail: any[], previous: any, next: any, children: any[] }>>} By address; `children` are the pages of a section
 */
export const placesOf = async (library) => {
  const pages = globSync('content/**/*.md', { cwd: library })
    .map((file) => {
      const path = file.split(sep).join('/');
      const text = readFileSync(`${library}/${path}`, 'utf8');
      const address = path.replace(/^content/, '').replace(/(\/_index)?\.md$/, '') || '/';
      return { address, title: front(text, 'title') ?? address, summary: front(text, 'summary') ?? '', position: Number(front(text, 'position') ?? Infinity), public: front(text, 'status') === 'published', children: [] };
    })
    .filter((page) => page.public);
  const at = new Map(pages.map((page) => [page.address, page]));
  const parentOf = (page) => {
    for (let up = page.address; up !== '/'; ) {
      up = posix.dirname(up);
      if (up !== '/' && at.has(up)) return at.get(up);
    }
    return null;
  };
  const tops = [];
  for (const page of pages) if (page.address !== '/') (parentOf(page)?.children ?? tops).push(page);
  const inOrder = (list) => {
    list.sort((a, b) => (a.position === b.position ? a.title.localeCompare(b.title, 'en') : a.position - b.position));
    for (const page of list) inOrder(page.children);
    return list;
  };
  inOrder(tops);
  const reading = (list) => list.flatMap((page) => [page, ...reading(page.children)]);
  const places = new Map();
  for (const top of tops) {
    const order = reading([top]);
    order.forEach((page, i) => {
      const trail = [];
      for (let up = parentOf(page); up; up = parentOf(up)) trail.unshift(up);
      /** The errors are too many for a menu: their own first page lists them. */
      const menu = tops.map((each) => (each.address === '/e' ? { ...each, children: [] } : each));
      places.set(page.address, { menu, trail, previous: order[i - 1] ?? null, next: order[i + 1] ?? null, children: page.address === '/e' ? [] : page.children });
    });
  }
  places.set('/', { menu: tops, trail: [], previous: null, next: null, children: [] });
  return places;
};
