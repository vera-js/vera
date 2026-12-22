/**
 * The table `tests/attribute-name-equals.test.mjs` renders on BOTH sides: a binding whose name the HTML tokenizer opens
 * with `=`. Every engine's parser takes such a name and no engine's `setAttribute` does (Chromium 159, Firefox 159,
 * WebKit 27.2, 2026-12-20), so the renderer and the server refuse it with one code rather than drop the value.
 * `refused`: refused by the client in BOTH builds and by the server. `nameHole`: refused as a name expression by the
 * server and by development, dropped by production. Otherwise neither refuses. Data only.
 */
export const ROWS = [
  { label: '=x=${v}', strings: ['<p =x=', '>t</p>'], values: () => ['v'], refused: true },
  { label: '=a=${v}', strings: ['<p =a=', '>t</p>'], values: () => ['v'], refused: true },
  { label: '==${v}', strings: ['<p ==', '>t</p>'], values: () => ['v'], refused: true },
  { label: 'after a static: title="t" =x=${v}', strings: ['<p title="t" =x=', '>t</p>'], values: () => ['v'], refused: true },
  /*
   * ── name holes: a quote is a name character, so in these the HOLE sits inside the name the tokenizer reads
   * (`="…"`, `a"…"`), as in `<p a${v}>`. Refused as a name expression by the server and by development; production
   * drops a name hole without a word, as it drops every one (a template is fixed source: development finds it). ──
   */
  { label: '="${v}"', strings: ['<p ="', '">t</p>'], values: () => ['v'], refused: false, nameHole: true },
  { label: "='${v}'", strings: ["<p ='", "'>t</p>"], values: () => ['v'], refused: false, nameHole: true },
  { label: 'a"${v}"', strings: ['<p a"', '">t</p>'], values: () => ['v'], refused: false, nameHole: true },
  /* ── controls: an '=' that is not the name's first character, never refused ── */
  { label: 'control: data-x=${v}', strings: ['<p data-x=', '>t</p>'], values: () => ['v'], refused: false },
  { label: 'control: spaced data-x = ${v}', strings: ['<p data-x = ', '>t</p>'], values: () => ['v'], refused: false },
  { label: 'control: a value holding "=": title="a=${v}"', strings: ['<p title="a=', '">t</p>'], values: () => ['v'], refused: false },
];
export const T = (row) => ({ _$litType$: 1, strings: Object.freeze(Object.assign([...row.strings], { raw: [...row.strings] })), values: row.values() });
