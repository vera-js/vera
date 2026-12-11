/**
 * **The rows of the first-wins rule for a repeated attribute name** (Brian, 2026-12-10), shared by the client and server
 * tests. HTML's parser keeps the FIRST attribute of a name, compared by ASCII case, and drops the rest; core's renderer,
 * the server and lite do the same with a static among them, so a template renders as it is written. Two bindings of one
 * name both write, in order, so the last wins on the client and the server (lite refuses the template). A sigil binding
 * (`.x`, `?x`, `@x`, `!x`) keeps its sigil in its name and is never another attribute's repeat; `onClick` is `onclick`.
 *
 * Each row: [name, template source (holes `${v[i]}`), values ('FN' is a function that counts its calls), what core
 * renders (the element's attributes, sorted, `name=value`), what lite does ('same' or 'refused'), the names a
 * development build says it dropped (compared by ASCII case: core names a static as the parsed DOM holds it), and
 * extras: `liteNames` where lite's parser drops a repeated sigil (lite refuses the template, and names it), `words` a
 * phrase core's and the server's warning must say, and `server: false` marks a row whose server output differs from the
 * client's by design and before this rule (a property binding: the server serializes what it can).
 */
export const ROWS = [
  ['a static, then a binding of its name', '<p title="s" title=${v[0]}>x</p>', ['b'], 'title=s', 'refused', ['title']],
  ['a binding, then a static of its name', '<p title=${v[0]} title="s">x</p>', ['b'], 'title=b', 'same', ['title']],
  ['a static ID, then a binding id', '<p ID="s" id=${v[0]}>x</p>', ['b'], 'id=s', 'refused', ['id']],
  ['a binding id, then a static ID', '<p id=${v[0]} ID="s">x</p>', ['b'], 'id=b', 'same', ['ID']],
  /** Two bindings of one name both write, in order, so the last wins (Brian, 2026-12-10); development names it. */
  ['two bindings of one name (the last wins)', '<p title=${v[0]} title=${v[1]}>x</p>', ['b1', 'b2'], 'title=b2', 'refused', ['title'], { words: 'the last one wins' }],
  /** A static in an earlier part of the tag than its binding, with and without a space after a quoted value (2026-12-10). */
  ['a static, another binding, then a binding of its name', '<p title="s" id=${v[0]} title=${v[1]}>x</p>', ['i', 'b'], 'id=i title=s', 'refused', ['title']],
  ['a static right after a quoted value, then a binding of its name', '<p id="${v[0]}"title="s" class=${v[1]} title=${v[2]}>x</p>', ['i', 'c', 'b'], 'class=c id=i title=s', 'refused', ['title']],
  /** Three writes of one name, every order (2026-12-10): each pair is decided by its own order, a static before a binding refusing it. */
  ['a binding, a static, a binding (the static goes; the second binding follows a static: refused)', '<p title=${v[0]} title="s" title=${v[1]}>x</p>', ['b1', 'b2'], 'title=b1', 'refused', ['title', 'title']],
  ['a static, then two bindings (both refused)', '<p title="s" title=${v[0]} title=${v[1]}>x</p>', ['b1', 'b2'], 'title=s', 'refused', ['title', 'title']],
  ['two bindings, then a static (the last binding wins, the static goes)', '<p title=${v[0]} title=${v[1]} title="s">x</p>', ['b1', 'b2'], 'title=b2', 'refused', ['title', 'title']],
  ['two bindings of one name, cased apart (the last wins)', '<p title=${v[0]} TITLE=${v[1]}>x</p>', ['b1', 'b2'], 'title=b2', 'refused', ['TITLE'], { words: 'the last one wins' }],
  ['two statics of one name (the parser alone)', '<p title="s1" title="s2">x</p>', [], 'title=s1', 'same', []],
  ['a static onclick, then onClick', '<p onclick="s()" onClick=${v[0]}>x</p>', ['FN'], 'onclick=s()', 'refused', ['onClick'], { clicks: 0 }],
  ['onClick, then a static onclick', '<p onClick=${v[0]} onclick="s()">x</p>', ['FN'], '', 'same', ['onclick'], { clicks: 1 }],
  ['a refused onclick binding, then a static onclick', '<p onclick=${v[0]} onclick="s()">x</p>', ['b()'], '', 'same', ['onclick'], { refusal: 'handler-attribute' }],
  ['a static onclick, then a refused onclick binding', '<p onclick="s()" onclick=${v[0]}>x</p>', ['b()'], 'onclick=s()', 'refused', ['onclick']],
  ['a double-quoted binding, then a static', '<p title="${v[0]}" title="s">x</p>', ['b'], 'title=b', 'same', ['title']],
  ['a single-quoted binding, then a static', "<p title='${v[0]}' title='s'>x</p>", ['b'], 'title=b', 'same', ['title']],
  ['a two-hole value, then a static', '<p title="${v[0]} ${v[1]}" title="s">x</p>', ['b1', 'b2'], 'title=b1 b2', 'same', ['title']],
  ['a value with a static suffix, then a static', '<p title="${v[0]} sfx" title="s">x</p>', ['b'], 'title=b sfx', 'same', ['title']],
  ['a value word equal to the name, then a static', '<p title="${v[0]} title" title="z">x</p>', ['b'], 'title=b title', 'same', ['title']],
  ['name= in the text after the tag', '<p title=${v[0]}>title="t" x</p>', ['b'], 'title=b', 'same', [], { text: 'title="t" x' }],
  ['two @click listeners (a sigil: both kept)', '<p @click=${v[0]} @click=${v[1]}>x</p>', ['FN', 'FN'], '', 'refused', [], { clicks: 2, liteNames: ['@click'] }],
  ['two ?hidden (a sigil: the last wins, as before)', '<p ?hidden=${v[0]} ?hidden=${v[1]}>x</p>', [false, true], 'hidden=', 'refused', [], { liteNames: ['?hidden'] }],
  ['two .title (a sigil: the last wins, as before)', '<p .title=${v[0]} .title=${v[1]}>x</p>', ['b1', 'b2'], 'title=b2', 'refused', [], { server: false, liteNames: ['.title'] }],
  ['a static value and .value (a sigil: both kept)', '<input value="s" .value=${v[0]}>', ['b'], 'value=s', 'same', [], { server: false }],
];

/** The element's attributes, sorted, as `name=value` joined by a space. */
export const attributesOf = (element) =>
  [...element.attributes].map((a) => `${a.name}=${a.value}`).sort().join(' ');

/** A row's template, drawn once per call from its source (the test needs it as a template literal of the given tag). */
export const drawn = (source) => new Function('html', 'v', `return html\`${source}\`;`);

/** A row's values: 'FN' becomes a function counting its calls into `counter.calls`. */
export const valuesOf = (values, counter) => values.map((v) => (v === 'FN' ? () => counter.calls++ : v));
