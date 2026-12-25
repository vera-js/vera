/**
 * **<vera-kbd>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * `keys="Mod+Shift+K"` renders as nested `<kbd>` (HTML's markup for a combination): one inner `<kbd>` per key, joined by
 * `+` except in Apple's spelling (⇧⌘K). A symbol key shows its symbol as `aria-hidden` text and speaks its word from
 * CSS alt text on empty generated content, so copying the shortcut copies exactly what is shown (measured on Chromium
 * and Firefox: "⇧⌘K"; A markup with a visually hidden word copied "⇧Shift⌘CommandK"). That rule is adopted by the
 * element itself, never through `@verajs/styles`, so the words are there whether or not the app wired styles. A server
 * returns the same rule once in its `styles`, so a served arrow is spoken before any script runs.
 *
 * The server never renders the Apple spelling: it cannot know the reader's platform. It renders words
 * (`platform="windows"` spells Meta as Win), and the client re-spells once.
 */
import { effect, html, isServer, signal } from '@verajs/core';
import { adoptOwnSheet, plainStart } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK } from './kbd/sheet.js';
import { WORDS } from './kbd/words.js';
import { isPlatform, readerOr, spellKeys } from './kbd/spell.js';
import { warn } from './kbd/checks.js';
import type { Platform } from './types.js';

/** What `define` hands the setup: the element, with its two declared attributes as props. */
interface KbdHost extends HTMLElement {
  keys: string | null;
  platform: string | null;
}

/** The root's key for kbd's one sheet, its words and its look (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
const SHEET = '_$veraKbdWords$';

/**
 * The tag and the element's declared attributes, handed to core's `define` by `register.ts`, and **on a server only**
 * the words rule as its `styles`, as spinner's arc ships: a server wires `@verajs/styles`, so it returns the rule once
 * per page with the markup, and a served symbol key (an arrow, which is a symbol on every platform) is spoken before any
 * script runs. `@verajs/ssr` sets the server flag when it is imported, before it imports a component, so this is read in
 * time. A client never sees the key: there the element adopts the rule itself, and a `styles` option no wired module
 * claims would warn at every connect on a page that never wired styles.
 */
export const options = {
  tag: 'vera-kbd',
  attributes: ['keys', 'platform'],
  ...(isServer() ? { styles: WORDS } : {}),
} as const;

/** What the host's attributes are on a `<kbd>` of the page's own. */
const MARKS = [['keys', 'data-vera-keys'], ['platform', 'data-vera-platform'], ['data-vera-look', 'data-vera-look']] as const;

/** What a server renders, which never needs the words rule: Win where `platform="windows"` asks for it, else words. */
const serverSpelling = (given: string | null): Platform => (given === 'windows' ? 'windows' : 'other');

/**
 * The spelling to render: the server's while serving or hydrating, else the `platform` attribute when it names one,
 * else the reader's, asked once in the element's life: the engine takes 0.1 to 0.2 ms to answer, and it never changes.
 */
const chosen = (host: KbdHost, hydrating: boolean, reader: () => Platform): Platform => {
  const given = host.platform;
  if (hydrating || isServer()) return serverSpelling(given);
  return isPlatform(given) ? given : reader();
};

/**
 * The setup: adopts the words rule into the element's root and renders the keys.
 *
 * - The adoption is a layout effect, not a setup statement: a component moved into another document keeps its setup
 *   and re-runs its effects (core's move rule), and one returning to the page runs every hook once, so the rule
 *   follows the element into each root it renders in, before that render paints.
 * - **Over server markup** (children present at setup), the first render spells as the server did, so hydration
 *   matches with no DOM change and no mismatch warning; a layout effect then switches to the reader's spelling, one
 *   re-render. Rendering the reader's spelling first measured a hydration mismatch and a discarded server render.
 * - **The combo is `dir="ltr"`**: a shortcut is keycaps in a fixed order, read left to right on the web whatever the
 *   page's direction. Apple's modifier symbols are bidi neutrals, so in a right-to-left sentence they took the
 *   sentence's direction and ⇧⌘K showed reversed (a browser row). An element with `dir` is also a bidi isolate in
 *   every engine's own stylesheet, so the sentence around it keeps flowing right to left, and this holds with no look,
 *   on the server, and before script.
 */
export const setup = (host: KbdHost) => {
  const hydrating = signal(!isServer() && host.firstChild !== null);
  let own: Platform | undefined;
  const reader = (): Platform => (own ??= readerOr(null, host.ownerDocument));
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      if (__DEV__ && !isServer())
        warnOnce('kbd', `<${host.localName}>`, 'kbd-tag-goes', __DEV__ && PROSE['kbd-tag-goes'](plainStart(host, host.ownerDocument.createElement('kbd'), 'data-vera-kbd', MARKS)));
    },
    { timing: 'layout' },
  );
  if (hydrating.value) effect(() => void (hydrating.value = false), { timing: 'layout' });
  return () => {
    const keys = host.keys ?? '';
    if (__DEV__) warn('<vera-kbd>', keys, 'keys', host.platform, 'platform');
    const platform = chosen(host, hydrating.value, reader);
    const spelled = spellKeys(keys, platform);
    const joined = platform !== 'apple';
    return html`<kbd data-vera-part="combo" data-vera-kbd dir="ltr">${spelled.map((key, index) => [
      joined && index > 0 ? '+' : '',
      key.word === null
        ? html`<kbd data-vera-part="key" data-vera-kbd>${key.text}</kbd>`
        : html`<kbd data-vera-part="key" data-vera-kbd data-vera-word=${key.word}><span aria-hidden="true">${key.text}</span></kbd>`,
    ])}</kbd>`;
  };
};
