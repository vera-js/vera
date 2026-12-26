/**
 * **`<vera-file-browser>` in an engine**: a folder opened by a press and by the path, a slow answer after a later one, choosing, the keys and the dialog,
 * the context menu, a real drag into the tree, the grid, the narrow place, an undo, and axe-core with its control.
 * Not here: a finger and a screen reader.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/file-browser';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const soon = (what, test) => until(test, `${ON}: ${what}`, 4000);
const nameOf = (path) => path.replace(/\/$/, '').split('/').pop();
const around = (path) => path.slice(0, path.lastIndexOf('/', path.length - 2) + 1);

let fixture;
let host;
/** How long `list` takes for a path. */
let slow;
let files;
const put = (from, to) => {
  if (files.has(to)) throw new Error(`${nameOf(to)} is already there`);
  for (const path of [...files]) if (path === from || (from.endsWith('/') && path.startsWith(from))) files.delete(path) && files.add(to + path.slice(from.length));
  return [from, to];
};
const source = {
  list: async (path) => {
    await new Promise((resolve) => setTimeout(resolve, slow(path)));
    return [...files].filter((each) => around(each) === path).map((each) => ({ path: each, name: nameOf(each), folder: each.endsWith('/'), size: each.endsWith('/') ? undefined : each.length * 1000, date: '2026-06-01' }));
  },
  create: async (folder, name, { folder: is }) => void files.add(`${folder}${name}${is ? '/' : ''}`),
  rename: async (path, name) => [put(path, `${around(path)}${name}${path.endsWith('/') ? '/' : ''}`)],
  move: async (paths, to) => paths.map((path) => put(path, `${to}${nameOf(path)}${path.endsWith('/') ? '/' : ''}`)),
  copy: async () => {},
  remove: async (paths) => {
    for (const path of paths) files.delete(path);
    return paths;
  },
  restore: async (paths) => paths.forEach((path) => files.add(path)),
};
const part = (name) => host.querySelector(`[data-vera-part="${name}"]`);
const list = () => part('rows').querySelector('ul');
const rows = () => [...list().children];
const names = () => rows().map((each) => each.children[1].textContent);
const row = (name) => rows().find((each) => each.children[1].textContent === name);
const chosen = () => rows().filter((each) => each.getAttribute('aria-selected') === 'true').map((each) => each.children[1].textContent);
const folder = (path) => [...part('folders').querySelectorAll('li')].find((each) => each.dataset.path === path);
const where = () => [...host.querySelectorAll('nav a')].map((link) => link.textContent).join('/');
const menu = () => host.querySelector('[opener="context"] > [popover]');

const mount = async (width = '900px') => {
  fixture = document.createElement('div');
  fixture.style.cssText = `position:fixed;inset:0;inline-size:${width};block-size:580px;overflow:auto;background:white;color:black;color-scheme:light`;
  host = document.createElement('vera-file-browser');
  host.source = source;
  fixture.append(host);
  document.body.append(fixture);
  await soon('the first folder', () => names().length === 3 && folder('Notes/'));
};
const center = (node) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + Math.min(40, box.width / 2)), Math.round(box.top + box.height / 2)];
};
const press = async (node, button = 'left') => sendMouse({ type: 'click', position: center(node), button });

describe('vera-file-browser', () => {
  beforeEach(() => {
    slow = () => 10;
    files = new Set(['Pictures/', 'Pictures/beach.jpg', 'Notes/', 'Notes/ideas 2.md', 'Notes/ideas 10.md', 'README.md']);
  });
  afterEach(async () => {
    await resetMouse();
    fixture.remove();
  });

  it('a folder opens by a press in the tree, and the path goes back and keeps the focus', async () => {
    await mount();
    expect(names(), ON).to.deep.equal(['Notes', 'Pictures', 'README.md']);
    await press(folder('Notes/').firstElementChild);
    await soon('Notes', () => where() === 'Files/Notes');
    expect(names(), ON).to.deep.equal(['ideas 2.md', 'ideas 10.md']);
    const top = host.querySelector('nav a');
    top.focus();
    await sendKeys({ press: 'Enter' });
    await soon('the top', () => where() === 'Files');
    expect([document.activeElement === top, top.getAttribute('aria-current')], ON).to.deep.equal([true, 'page']);
  });

  it('a page\'s own CSS colors the icons, and gives a kind of file its own picture (CONTROL: with none they are shapes in the text color)', async () => {
    await mount();
    const read = (name) => {
      const { backgroundColor, backgroundImage, clipPath, opacity, inlineSize } = getComputedStyle(row(name).querySelector('[data-vera-part="folder"],[data-vera-part="file"]'), '::before');
      return { color: backgroundColor, picture: backgroundImage.startsWith('linear-gradient'), shape: clipPath.startsWith('polygon'), opacity, size: Math.round(parseFloat(inlineSize)) };
    };
    const [folderBefore, fileBefore] = [read('Notes'), read('README.md')];
    expect([folderBefore, fileBefore].map(({ color, picture, shape }) => [color, picture, shape]), `${ON}: CONTROL`).to.deep.equal([[getComputedStyle(row('Notes')).color, false, true], [getComputedStyle(row('README.md')).color, false, true]]);
    fixture.insertAdjacentHTML('beforeend', `<style>[data-vera-part="folder"]::before { background: rgb(218, 165, 32); opacity: 1 }
      [data-path$=".MD" i] > [data-vera-part="file"]::before { clip-path: none; background: linear-gradient(red, blue); inline-size: 30px }</style>`);
    expect(read('Notes'), `${ON}: a color`).to.deep.equal({ ...folderBefore, color: 'rgb(218, 165, 32)', opacity: '1' });
    expect(read('README.md'), `${ON}: a picture`).to.deep.equal({ ...fileBefore, color: 'rgba(0, 0, 0, 0)', picture: true, shape: false, size: 30 });
  });

  it('a folder that answers after a later one was opened is thrown away (CONTROL: alone it is shown)', async () => {
    await mount();
    slow = (path) => (path === 'Notes/' ? 400 : 10);
    host.path = 'Notes/';
    await frame();
    host.path = 'Pictures/';
    await soon('Pictures', () => where() === 'Files/Pictures');
    /** The sentinel: asked later and as slow, so by its answer the first had come. */
    await source.list('Notes/');
    expect(where(), ON).to.equal('Files/Pictures');
    host.path = 'Notes/';
    await soon('CONTROL, Notes', () => where() === 'Files/Notes');
  });

  it('a press chooses one alone, Shift is the range, and Enter opens a folder', async () => {
    await mount();
    await press(row('Notes'));
    await sendKeys({ down: 'Shift' });
    await press(row('README.md'));
    await sendKeys({ up: 'Shift' });
    expect(chosen(), ON).to.deep.equal(['Notes', 'Pictures', 'README.md']);
    await press(row('Pictures'));
    expect(chosen(), ON).to.deep.equal(['Pictures']);
    await sendKeys({ press: 'Enter' });
    await soon('it opened', () => where() === 'Files/Pictures');
    await soon('the focus is on its first row', () => document.activeElement === row('beach.jpg'));
  });

  it('F2 asks for a name with the words before the extension selected, and a name that is there is refused in words', async () => {
    await mount();
    row('README.md').focus();
    await sendKeys({ press: 'F2' });
    await soon('the dialog', () => part('dialog').open);
    const field = part('dialog').querySelector('input');
    expect([document.activeElement === field, field.value.slice(field.selectionStart, field.selectionEnd)], ON).to.deep.equal([true, 'README']);
    await sendKeys({ type: 'ABOUT' });
    await sendKeys({ press: 'Enter' });
    await soon('renamed', () => row('ABOUT.md') !== undefined);
    row('Notes').focus();
    await sendKeys({ press: 'F2' });
    await soon('the dialog again', () => part('dialog').open);
    await sendKeys({ type: 'Pictures' });
    await sendKeys({ press: 'Enter' });
    await soon('refused', () => part('message').textContent.includes('already there'));
    expect(names(), ON).to.deep.equal(['Notes', 'Pictures', 'ABOUT.md']);
  });

  it('Escape in the dialog changes nothing', async () => {
    await mount();
    row('README.md').focus();
    await sendKeys({ press: 'F2' });
    await soon('the dialog', () => part('dialog').open);
    await sendKeys({ type: 'X' });
    await sendKeys({ press: 'Escape' });
    await soon('it closed', () => !part('dialog').open);
    await frame();
    expect(names(), ON).to.deep.equal(['Notes', 'Pictures', 'README.md']);
  });

  it('a right press chooses the row alone and opens the menu, and its Delete deletes; Undo brings it back', async () => {
    await mount();
    await press(row('Notes'));
    await press(row('README.md'), 'right');
    await soon('the menu', () => menu().matches(':popover-open'));
    expect(chosen(), ON).to.deep.equal(['README.md']);
    await press(menu().querySelector('[value="remove"]'));
    await soon('gone', () => row('README.md') === undefined);
    await press(part('undo'));
    await soon('back', () => row('README.md') !== undefined);
    expect(document.activeElement === row('README.md'), ON).to.equal(true);
  });

  it('a real drag takes a file from the contents into a folder of the tree', async () => {
    await mount();
    const from = center(row('README.md'));
    const to = center(folder('Notes/').firstElementChild);
    await sendMouse({ type: 'move', position: from });
    await sendMouse({ type: 'down' });
    for (const share of [0.1, 0.4, 0.8, 1]) {
      await sendMouse({ type: 'move', position: [0, 1].map((i) => Math.round(from[i] + (to[i] - from[i]) * share)) });
      await frame();
    }
    for (let i = 0; i < 8; i++) {
      await sendMouse({ type: 'move', position: [to[0] + (i % 2) * 4, to[1]] });
      await frame();
    }
    await soon('the folder is marked', () => folder('Notes/').hasAttribute('data-vera-drop'));
    await sendMouse({ type: 'up' });
    await soon('it is gone from here', () => row('README.md') === undefined);
    expect([...files].includes('Notes/README.md'), ON).to.equal(true);
  });

  it('as a grid, Right moves among the files (CONTROL: in a list it does not)', async () => {
    await mount();
    row('Notes').focus();
    await sendKeys({ press: 'ArrowRight' });
    expect(document.activeElement === row('Notes'), `${ON}: CONTROL`).to.equal(true);
    await press(part('layout'));
    await frame();
    row('Notes').focus();
    await sendKeys({ press: 'ArrowRight' });
    expect([document.activeElement === row('Pictures'), host.getAttribute('layout'), part('layout').getAttribute('aria-pressed')], ON).to.deep.equal([true, 'grid', 'true']);
  });

  it('the sort menu turns the order at a second press, and the row keeps the focus it had', async () => {
    await mount();
    host.path = 'Notes/';
    await soon('Notes', () => where() === 'Files/Notes');
    const last = row('ideas 10.md');
    last.focus();
    host.setAttribute('sort', '-name');
    await soon('turned', () => names()[0] === 'ideas 10.md');
    expect(document.activeElement === last, ON).to.equal(true);
    await press(part('sort').querySelector('button'));
    const items = part('sort').querySelector('[popover]');
    await soon('the menu', () => items.matches(':popover-open'));
    await press(items.querySelector('[value="name"]'));
    await soon('back', () => host.getAttribute('sort') === 'name');
    expect(names(), ON).to.deep.equal(['ideas 2.md', 'ideas 10.md']);
  });

  it('a file dropped on the contents goes up and comes into the list; without upload the drop is refused and the page stays', async () => {
    await mount();
    const bring = (type) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(['x'], 'new.txt'));
      const event = new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer });
      list().dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect([bring('dragover'), bring('drop'), part('upload').getBoundingClientRect().height], `${ON}: CONTROL, no upload`).to.deep.equal([true, true, 0]);
    let end;
    host.source = { ...source, upload: (file, to) => new Promise((resolve) => (end = () => resolve(files.add(to + file.name)))) };
    await soon('the button', () => part('upload').getBoundingClientRect().height > 0);
    expect(bring('drop'), ON).to.equal(true);
    await soon('it is under way', () => part('uploads').querySelector('progress') !== null && end !== undefined);
    expect((await window.axe.run(fixture, { resultTypes: ['violations'], rules: { region: { enabled: false } } })).violations.map(({ id }) => id), ON).to.deep.equal([]);
    end();
    await soon('it is there', () => row('new.txt') !== undefined && part('uploads').querySelector('li') === null);
  });

  it('a deep path at the start: the branches down to it are seen', async () => {
    files.add('Notes/Old/');
    files.add('Notes/Old/Older/');
    slow = () => 0;
    await mount();
    const other = document.createElement('vera-file-browser');
    other.source = { ...source, list: async (path) => [...files].filter((each) => around(each) === path).map((each) => ({ path: each, name: nameOf(each), folder: each.endsWith('/') })) };
    other.path = 'Notes/Old/Older/';
    host.replaceWith(other);
    host = other;
    await soon('it is seen', () => folder('Notes/Old/Older/')?.checkVisibility() && folder('Notes/Old/Older/').getBoundingClientRect().height > 0);
    expect(folder('Notes/Old/Older/').getAttribute('aria-selected'), ON).to.equal('true');
  });

  it('in a narrow place the folders stand above the contents (CONTROL: in a wide one beside them), and nothing is wider than it', async () => {
    const tops = () => [part('folders'), part('contents')].map((node) => Math.round(node.getBoundingClientRect().top));
    await mount();
    expect(tops()[0] === tops()[1], `${ON}: CONTROL`).to.equal(true);
    fixture.remove();
    await mount('300px');
    expect([tops()[0] < tops()[1], fixture.scrollWidth <= fixture.clientWidth], ON).to.deep.equal([true, true]);
  });

  it('a message that is not there and an empty text take no room (CONTROL: one that is there does)', async () => {
    await mount();
    const heights = () => [part('message'), part('empty')].map((node) => node.getBoundingClientRect().height);
    expect(heights(), ON).to.deep.equal([0, 0]);
    row('README.md').focus();
    await sendKeys({ press: 'Delete' });
    await soon('the message', () => !part('dismiss').hidden);
    expect(heights()[0] > 10, `${ON}: CONTROL`).to.equal(true);
  });

  it('axe finds nothing, at rest and with the dialog open (CONTROL: a button with no name is found)', async () => {
    await mount();
    const violations = async () => (await window.axe.run(fixture, { resultTypes: ['violations'], rules: { region: { enabled: false } } })).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 120)}`);
    expect(await violations(), ON).to.deep.equal([]);
    row('README.md').focus();
    await sendKeys({ press: 'F2' });
    await soon('the dialog', () => part('dialog').open);
    expect(await violations(), `${ON}: the dialog`).to.deep.equal([]);
    part('dialog').close();
    part('layout').textContent = '';
    expect((await violations()).some((line) => line.startsWith('button-name')), `${ON}: CONTROL`).to.equal(true);
  });
});
