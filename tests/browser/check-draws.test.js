/**
 * **What `vera-check` says of a component and its renderer is what a page shows** (`check-no-renderer`, `check-wire-order`):
 * each component it names draws nothing while no renderer is wired, stays empty after one is, and draws where its tag is
 * added later. The names are the ones the package was built with, so a component that joins them needs its markup here.
 * The renderer is wired once a page, so the rows run in their order.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';
import { createStore, flush, html, init, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/avatar/dist/development/vera-avatar.js';
import '../../packages/components/calendar/dist/development/vera-calendar.js';
import '../../packages/components/icon/dist/development/vera-icon.js';
import '../../packages/components/kbd/dist/development/vera-kbd.js';
import '../../packages/components/rating/dist/development/vera-rating.js';
import '../../packages/components/select/dist/development/vera-select.js';
import '../../packages/components/spinner/dist/development/vera-spinner.js';
import { until } from './until.js';

const MARKUP = {
  'vera-avatar': '<vera-avatar name="Grace Hopper"></vera-avatar>',
  'vera-calendar': '<vera-calendar aria-label="Departure" value="2026-12-16"></vera-calendar>',
  'vera-icon': '<vera-icon src="#check" label="Saved"></vera-icon>',
  'vera-kbd': '<vera-kbd keys="Mod+K"></vera-kbd>',
  'vera-rating': '<vera-rating value="3.7">3.7 out of 5</vera-rating>',
  'vera-select': '<vera-select><option>Vanilla</option></vera-select>',
  'vera-spinner': '<vera-spinner label="Loading"></vera-spinner>',
};
const TAGS = Object.keys(MARKUP);
/** An app's own component, which reads a store. */
const state = createStore({ words: 'drawn' });
customElements.define('x-drawn-card', class extends HTMLElement {
  connectedCallback() {
    init(this, () => () => html`<b>${state.words}</b>`);
  }
});
const CARD = '<x-drawn-card></x-drawn-card>';

const put = (markup) => {
  const holder = document.createElement('div');
  holder.innerHTML = markup;
  /** Counted before it is in the page: what the author wrote. */
  const given = holder.firstElementChild.querySelectorAll('*').length;
  document.body.append(holder);
  return { host: holder.firstElementChild, given };
};
/** The elements a component added, in itself or in its shadow root; a sheet is no drawing. */
const drawn = ({ host, given }) => host.querySelectorAll('*').length - given + (host.shadowRoot?.querySelectorAll(':not(style, link)').length ?? 0);

describe('a component that draws with core, and the renderer', () => {
  const early = Object.fromEntries([...TAGS, 'card'].map((tag) => [tag, put(MARKUP[tag] ?? CARD)]));
  const counts = (placed) => Object.fromEntries(Object.entries(placed).map(([tag, one]) => [tag, drawn(one)]));
  const none = Object.fromEntries(Object.keys(early).map((tag) => [tag, 0]));

  it('the components named are the ones the check was built to name', async () => {
    const known = await (await fetch('/packages/check/dist/known.json')).json();
    const named = Object.values(known).flatMap(({ draws }) => (draws ? [draws.tag] : []));
    expect(named.sort(), ON).to.deep.equal(TAGS);
  });

  it('with no renderer wired each is defined and draws nothing', () => {
    flush();
    for (const [tag, { host }] of Object.entries(early)) expect(host.matches(':defined'), `CONTROL: ${tag} is defined`).to.equal(true);
    expect(counts(early), ON).to.deep.equal(none);
  });

  it('one wired later draws the tags added after it, and the earlier ones stay empty', async () => {
    wire([renderer]);
    const late = Object.fromEntries(Object.keys(early).map((tag) => [tag, put(MARKUP[tag] ?? CARD)]));
    flush();
    /** The later ones are the control that a renderer draws here, and the sign that the earlier ones have had their time. */
    await until(() => Object.values(counts(late)).every((count) => count > 0), () => `${ON}: every later tag drew: ${JSON.stringify(counts(late))}`, 4000);
    expect(counts(early), ON).to.deep.equal(none);
  });

  it('an earlier one draws when something it reads changes', async () => {
    state.words = 'written';
    flush();
    await until(() => early.card.host.textContent === 'written', `${ON}: the store's write drew the card`, 4000);
    expect(drawn(early.card), ON).to.equal(1);
    expect(drawn(early['vera-kbd']), `${ON}: CONTROL: one that reads nothing written stays empty`).to.equal(0);
  });
});
