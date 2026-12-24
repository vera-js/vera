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
import { adoptOwnSheet, lookedUnder, RADIUS } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { platformOf, spellKeys, type Platform } from './kbd/spell.js';

/** What `define` hands the setup: the element, with its two declared attributes as props. */
interface KbdHost extends HTMLElement {
  keys: string | null;
  platform: string | null;
}

/** The root's key for kbd's one sheet, its words and its look (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
const SHEET = '_$veraKbdWords$';

/**
 * A symbol key's word, spoken from the alt text of empty generated content (`content: "" / …`): never shown, never
 * copied. The trailing space keeps the words apart ("Shift Command K", not "ShiftCommandK", measured). Zero specificity,
 * so a page's rule wins: in a document any in no layer, in a shadow root any with a weight. Keyed on our own attributes, never the tag: under
 * `defineAs('my-kbd')` a tag selector matched nothing and every symbol was silent (a browser row). And on `data-vera-kbd`, the mark every key this element
 * writes carries: part names are one vocabulary shared by every component, so a rule on the name alone would speak a word on another component's `key` part
 * (a browser row).
 */
const WORDS = ':where([data-vera-part="key"][data-vera-kbd][data-vera-word])::before{content:"" / attr(data-vera-word) " "}';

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

/** One of kbd's own parts, unless it or its `<vera-kbd>` opted out of the look (the words rule never opts out). */
const own = (name: string): string =>
  `:where([data-vera-part="${name}"][data-vera-kbd]${lookedUnder('vera-kbd')})`;

/**
 * **The look**, in the same sheet as the words, so one root adopts one sheet. Its size and padding are in `em`, so a key
 * follows the text around it at any size (a browser row: under a 20px parent they are 1.25 times those under a 16px
 * one); the borders are in `em` above a pixel floor (below). The combo takes the page's font: an engine's own `kbd` rule is `monospace`, which also shrinks the text under the generic-monospace size
 * quirk. A key is a keycap: a hairline border, a heavier one below, the shared `--vera-border` token, and colors mixed
 * from `currentColor` without it, so a key follows the color of the text it sits in (an error's red, a button's
 * label), which two schemes could not; forced colors replace all of it with the system's. Its corners are a share of
 * the shared `--vera-radius` (.35 of it: 3.5px by default), so one token rounds every component and a 13px keycap is
 * never a pill. Zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight (one rule gives mono keycaps back).
 *
 * The borders alone have a floor, 1px and 2px: an engine rounds a border to whole device pixels, so at body size
 * .0625em and .125em both drew 1px and the keycap lost its depth (a browser row). Longhands, not the `border`
 * shorthand: a shorthand holding `var()` leaves its longhands unreadable until substitution, so the parsed rule could
 * not be checked.
 *
 * A key is an INLINE box, never an inline-block: an inline box's padding and border take no part in the height of the
 * line it sits in, so a key in running text never pushes its line apart, whatever the paragraph's line height (a browser
 * row: a paragraph holding a key is as tall as one holding plain text). The price is `min-inline-size`, which an inline
 * box ignores; the inline padding keeps a one-character key from looking pinched. The other price, accepted: the
 * border and block padding still PAINT past the line box. Measured at a 16px body on Chromium, Firefox and WebKit: the
 * keycap paints 19.3px against an 18px `line-height: normal` line, 1.7 to 2.2px into the line below; at
 * `line-height: 1`, 2.7 to 3.2px; at a paragraph's usual 1.5, none (a 24px line). Going back to inline-block
 * trades that paint for a taller line, which is worse in running text. The combo is `nowrap`, so a shortcut moves to the
 * next line whole and no keycap is sliced across two (a browser row).
 *
 * Exported so the test that reads every sheet can read it; the built file is the same.
 */
export const LOOK =
  `${own('combo')}{font-family:inherit;font-size:1em;white-space:nowrap}` +
  `${own('key')}{display:inline;padding:.05em .4em;` +
  'font-family:inherit;font-size:.85em;color:inherit;' +
  'border-style:solid;border-width:max(.0625em,1px);border-block-end-width:max(.125em,2px);' +
  'border-color:var(--vera-border,color-mix(in srgb,currentColor 30%,transparent));' +
  `border-radius:calc(${RADIUS} * .35);background:color-mix(in srgb,currentColor 6%,transparent)}` +
  `${own('combo')} ${own('key')}{margin-inline:.1em}` +
  WORDS;

const PLATFORMS: readonly string[] = ['apple', 'windows', 'other'];

/** What a server renders, which never needs the words rule: Win where `platform="windows"` asks for it, else words. */
const serverSpelling = (given: string | null): Platform => (given === 'windows' ? 'windows' : 'other');

/**
 * The spelling to render: the server's while serving or hydrating, else the `platform` attribute when it names one,
 * else the reader's, asked once in the element's life: the engine takes 0.1 to 0.2 ms to answer, and it never changes.
 */
const chosen = (host: KbdHost, hydrating: boolean, reader: () => Platform): Platform => {
  const given = host.platform;
  if (hydrating || isServer()) return serverSpelling(given);
  return given !== null && PLATFORMS.includes(given) ? (given as Platform) : reader();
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
  const reader = (): Platform => (own ??= platformOf(host.ownerDocument.defaultView?.navigator ?? {}));
  effect(() => adoptOwnSheet(host, SHEET, LOOK), { timing: 'layout' });
  if (hydrating.value) effect(() => void (hydrating.value = false), { timing: 'layout' });
  return () => {
    const keys = host.keys ?? '';
    if (__DEV__) {
      if (keys.trim() === '') console.warn(diagnostic('kbd', '<vera-kbd>', 'kbd-no-keys', __DEV__ && PROSE['kbd-no-keys']()));
      const given = host.platform;
      if (given !== null && !PLATFORMS.includes(given))
        console.warn(diagnostic('kbd', '<vera-kbd>', 'kbd-unknown-platform', __DEV__ && PROSE['kbd-unknown-platform'](quoted(given))));
    }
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
