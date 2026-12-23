/**
 * **`<vera-file-browser>`: the way to a path is opened, and a folder on it that has no folder in it is not said to be open.** The way is every folder
 * above the path, so such a folder is on it where the path names one that it does not have (any more). Read in both orders: before the tree's
 * tag is defined, which only the `./element` entry allows, so this file has its own process; and in a tree that is served. Both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'ShadowRoot', 'DocumentFragment', 'Event', 'CustomEvent', 'KeyboardEvent', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame']) globalThis[key] = dom.window[key];
const doc = dom.window.document;
const { wire, flush } = await load('core');
wire([(await load('renderer')).renderer]);
(await load('vera-components/file-browser/element')).defineAs('x-file-browser');

const settle = async () => {
  for (let i = 0; i < 6; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
/** `files/` has a file and no folder, `folders/` has a folder. */
const HOLDS = {
  '': ['files/', 'folders/'],
  'files/': ['files/a.txt'],
  'folders/': ['folders/in/'],
};
const list = async (folder) => (HOLDS[folder] ?? []).map((path) => ({ path, name: path.slice(folder.length).replace('/', ''), folder: path.endsWith('/') }));
let host;
const mount = async () => {
  doc.body.innerHTML = '<x-file-browser></x-file-browser>';
  host = doc.body.firstChild;
  host.source = { list };
  await settle();
};
const branch = (path) => [...host.querySelectorAll('[data-vera-part="folders"] li')].find((each) => each.dataset.path === path);
const go = async (path) => {
  host.path = path;
  await settle();
};
const state = (path) => ['role', 'aria-expanded', 'aria-selected'].map((name) => branch(path).getAttribute(name));
/** To a folder that `files/` does not have, to one that `folders/` has, and to `files/` itself, which is the one chosen then. */
const reveal = async () => {
  await go('files/gone/');
  assert.equal(branch('files/').querySelector('ul').hasAttribute('data-vera-lazy'), false, 'CONTROL: it was read on the way');
  await go('folders/in/');
  assert.ok(branch('folders/in/'), 'CONTROL: so was the other');
  await go('files/');
};

test('revealed before the tree is served: a folder with no folder in it is not written open, and is a leaf once the tree is served; one with a folder is open (CONTROL)', async () => {
  assert.equal(customElements.get('vera-tree'), undefined, 'CONTROL: no tree yet');
  await mount();
  await reveal();
  assert.deepEqual([state('files/'), state('folders/')], [[null, 'false', 'true'], [null, 'true', 'false']], 'as they were made, but for the one with a folder');
  await load('vera-components/tree');
  await settle();
  assert.deepEqual([state('files/'), state('folders/')], [['treeitem', null, 'true'], ['treeitem', 'true', 'false']]);
  assert.equal(branch('folders/in/').closest('[hidden]'), null, 'CONTROL: and what is in it is seen');
});

test('revealed in a served tree: a folder with no folder in it has no aria-expanded, and is the one chosen; one with a folder is open (CONTROL)', async () => {
  await load('vera-components/tree');
  await mount();
  assert.deepEqual([state('files/'), state('folders/')], [['treeitem', 'false', 'false'], ['treeitem', 'false', 'false']], 'CONTROL: served, and both closed');
  await reveal();
  assert.deepEqual([state('files/'), state('folders/')], [['treeitem', null, 'true'], ['treeitem', 'true', 'false']]);
});
