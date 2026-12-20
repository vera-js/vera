/**
 * **Scoped CSS carried in markup**: an element's own sheet, written as plain CSS, turned into one deliverable string
 * that styles only that element's subtree. The output is a pure function of the sheet text (and the query tokens), so
 * two copies of one sheet on a page are one string with one hash and can be injected once.
 *
 * The steps, in order:
 *
 *  1. **Strip** a short refusal list (a `</style` break-out, `@import`, and the legacy script hooks old engines run),
 *     repeated until nothing changes, so a removal can never splice a refused token back together (`@imp@importort`).
 *     The legacy names match as whole names only: `scroll-behavior` is not `behavior`.
 *  2. **Resolve conditions**: a query cannot read a custom property, so `var(--token)` inside an `@media` or
 *     `@container` prelude becomes the token's value. Done before the hash, so the hash covers the values.
 *  3. **Hash**: FNV-1a 64 over the UTF-8 bytes, 16 hex digits. It names the scope target and every global name.
 *  4. **Namespace what registers globally**, because registration ignores `@scope`: each `@keyframes` the sheet
 *     defines becomes `<prefix>-<hash>-name` (with its `animation` / `animation-name` references), and each
 *     `@property` in a reserved namespace becomes `--<prefix>-<hash>-name` (every occurrence). Other registrations
 *     keep their names, so utility classes outside the sheet still reach them; names the sheet only references pass
 *     through untouched.
 *  5. **Lift `:wrapper` rules**: the box around the element is outside the scope, so each such rule leaves it twice,
 *     once for a part wrapper (`[data-<prefix>-part]` directly holding the element) and once for no wrapper (the
 *     element's own root, `display: contents` dropped since it would erase the root's box).
 *  6. **Hoist top-level `@property`** above the scope (the spec registers them at top level only), then wrap the rest
 *     in `@scope ([data-<prefix>-css="<hash>"])`.
 *
 * Every scan skips comments and strings, so `content: "@keyframes x"` defines nothing and `content: "--x"` is never
 * renamed. Each step edits the text, so each recomputes that mask.
 */

/** CSS whitespace (space, tab, LF, CR, FF), never `\s`: `\s` also takes Unicode spaces, which CSS does not. */
const WS = '[ \\t\\r\\n\\f]';
const NOT_AFTER_NAME = '(?<![A-Za-z0-9-])';
/** Trims CSS whitespace only: `String.prototype.trim` also takes Unicode spaces, which another engine's trim keeps. */
const EDGES = new RegExp(`^${WS}+|${WS}+$`, 'g');
const trimWs = (text: string): string => text.replace(EDGES, '');
/** Lone surrogates as U+FFFD, the one text both engines can hash alike (another engine has no lone surrogates). */
const wellFormed = (text: string): string =>
  text.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '\uFFFD');
const STRIP: readonly RegExp[] = [
  /<\/style/gi,
  /@import/gi,
  ...[`expression${WS}*\\(`, `behavior(?![\\w-])${WS}*:`, '-moz-binding(?![\\w-])', `javascript${WS}*:`].map(
    (source) => new RegExp(NOT_AFTER_NAME + source, 'gi'),
  ),
];

/** The sheet with every refused construct removed, repeated to a fixed point. */
export const sanitizeCss = (raw: string): string => {
  for (let next = raw; ; raw = next) {
    for (const pattern of STRIP) next = next.replace(pattern, '');
    if (next === raw) return raw;
  }
};

/**
 * FNV-1a 64 of the text's UTF-8 bytes, as 16 lowercase hex digits. Four 16-bit limbs keep every product below 2^53,
 * so plain numbers carry it exactly without BigInt. The prime is 2^40 + 0x1b3: limb 0 times 0x1b3, plus limb 2 times
 * 0x100 (2^40 is limb 2's 2^8).
 */
export const fnv1a64 = (text: string): string => {
  let a = 0x2325;
  let b = 0x8422;
  let c = 0x9ce4;
  let d = 0xcbf2;
  for (const byte of new TextEncoder().encode(text)) {
    /* eslint-disable no-bitwise -- FNV-1a is bitwise by definition; the rule guards `&`-for-`&&` typos */
    a ^= byte;
    const x = a * 0x1b3;
    const y = b * 0x1b3 + (x >>> 16);
    const z = c * 0x1b3 + a * 0x100 + (y >>> 16);
    d = (d * 0x1b3 + b * 0x100 + (z >>> 16)) & 0xffff;
    a = x & 0xffff;
    b = y & 0xffff;
    c = z & 0xffff;
    /* eslint-enable no-bitwise */
  }
  return [d, c, b, a].map((limb) => limb.toString(16).padStart(4, '0')).join('');
};

/**
 * True at each index inside a comment or a string. A string ends at its closing quote or, unterminated, before the
 * line break (as CSS ends it); a backslash takes the next character with it.
 */
const masked = (css: string): number[] => {
  const mask: number[] = [];
  for (let i = 0; i < css.length; ) {
    let end = i + 1;
    let kind = 1;
    if (css.startsWith('/*', i)) {
      end = css.indexOf('*/', i + 2);
      end = end < 0 ? css.length : end + 2;
    } else if (css[i] === '"' || css[i] === "'") {
      kind = 2;
      while (end < css.length && css[end] !== '\n') {
        if (css[end] === '\\') end++;
        else if (css[end] === css[i]) {
          end++;
          break;
        }
        end++;
      }
      end = Math.min(end, css.length);
    } else {
      mask[i++] = 0;
      continue;
    }
    while (i < end) mask[i++] = kind;
  }
  return mask;
};

/** The text with its comments removed (strings kept whole): a prelude read for its shape, so a comment before `@media` does not hide the at-rule. */
const uncomment = (text: string): string => {
  const mask = masked(text);
  return text.replace(/[\s\S]/g, (ch, i: number) => (mask[i] === 1 ? '' : ch));
};

const isNameChar = (ch: string | undefined): boolean => !!ch && /[\w-]/.test(ch);

/** Where `token` stands alone (no name character on either side) outside comments and strings. */
const find = (css: string, mask: number[], token: string): number[] => {
  const hits: number[] = [];
  for (let at = css.indexOf(token); at >= 0; at = css.indexOf(token, at + 1)) {
    if (!mask[at] && !isNameChar(css[at - 1]) && !isNameChar(css[at + token.length])) hits.push(at);
  }
  return hits;
};

type Edit = [start: number, end: number, text: string];

/** Applies non-overlapping edits from the last to the first, so each edit's offsets still hold. */
const splice = (css: string, edits: Edit[]): string => {
  for (const [start, end, text] of edits.sort((x, y) => y[0] - x[0])) css = css.slice(0, start) + text + css.slice(end);
  return css;
};

/** The first unmasked index at or after `from` that holds one of `stops` (or the end). */
const until = (css: string, mask: number[], from: number, stops: string): number => {
  while (from < css.length && (mask[from] || !stops.includes(css[from]))) from++;
  return from;
};

/** Each `var(--token)` (a fallback allowed) in an `@media` / `@container` prelude, replaced by the token's value. */
const VAR_NAME = new RegExp(`^${WS}*(--[\\w-]+)${WS}*([,)])`);
const resolveConditions = (css: string, tokens: Readonly<Record<string, string>>): string => {
  if (!css.includes('@')) return css;
  const mask = masked(css);
  const edits: Edit[] = [];
  for (const rule of ['@media', '@container']) {
    for (let from of find(css, mask, rule)) {
      from += rule.length;
      const stop = until(css, mask, from, '{;');
      for (let at = css.indexOf('var(', from); at >= 0 && at < stop; at = css.indexOf('var(', at + 1)) {
        if (mask[at] || isNameChar(css[at - 1])) continue;
        const name = VAR_NAME.exec(css.slice(at + 4));
        if (!name || !Object.hasOwn(tokens, name[1])) continue;
        /** The closing parenthesis by a depth counter, so a fallback may nest calls: `var(--bp, calc(1px + 1em))`. */
        let end = at + 4 + name[0].length - 1;
        for (let depth = 0; end < stop; end++) {
          if (mask[end]) continue;
          if (css[end] === '(') depth++;
          else if (css[end] === ')' && !depth--) break;
        }
        if (end < stop) edits.push([at, end + 1, tokens[name[1]]]);
      }
    }
  }
  return splice(css, edits);
};

/** One CSS escape: a hex code point and its optional whitespace, or any one character but a line break. */
const ESCAPE = '\\\\(?:[0-9a-fA-F]{1,6}[ \\t\\r\\n\\f]?|[^\\n\\r\\f0-9a-fA-F])';
/** An identifier, dashes and escapes included (`--fade`, `f\\61 de`), anchored where it is tried. */
const IDENT = new RegExp(`(?:--|-?(?:[A-Za-z_\\u0080-\\uFFFF]|${ESCAPE}))(?:[\\w\\u0080-\\uFFFF-]|${ESCAPE})*`, 'y');
const ESCAPES = new RegExp(ESCAPE, 'g');
const unescape = (text: string): string =>
  text.replace(ESCAPES, (e) => (/^\\[0-9a-fA-F]/.test(e) ? String.fromCodePoint(parseInt(e.slice(1), 16) || 0xfffd) : e[1]));
/** A name written back as an identifier: every character outside a name's own set escaped by its code point. */
const escapeIdent = (name: string): string =>
  [...name].map((ch) => (/[\w\u0080-\uFFFF-]/.test(ch) ? ch : `\\${ch.codePointAt(0)!.toString(16)} `)).join('');
/** The keyframes name at `at`, as an identifier or a string, decoded, with where it ends; null if neither. */
const nameAt = (css: string, at: number): { value: string; end: number } | null => {
  const quote = css[at];
  if (quote === '"' || quote === "'") {
    let end = at + 1;
    while (end < css.length && css[end] !== quote && css[end] !== '\n') end += css[end] === '\\' ? 2 : 1;
    return css[end] === quote ? { value: unescape(css.slice(at + 1, end)), end: end + 1 } : null;
  }
  IDENT.lastIndex = at;
  const hit = IDENT.exec(css);
  return hit ? { value: unescape(hit[0]), end: at + hit[0].length } : null;
};

/**
 * `@keyframes` names the sheet defines, renamed in their preludes and in `animation` / `animation-name` values. Only
 * there: a keyframes name is a custom ident that can equal any keyword elsewhere.
 */
const LEAD = new RegExp(`^${WS}+`);
const COLON = new RegExp(`^${WS}*:`);
const namespaceKeyframes = (css: string, rename: (name: string) => string): string => {
  if (!css.includes('@keyframes')) return css;
  let mask = masked(css);
  const names = new Set<string>();
  const preludes: Edit[] = [];
  for (const at of find(css, mask, '@keyframes')) {
    const lead = LEAD.exec(css.slice(at + 10));
    if (!lead) continue;
    const start = at + 10 + lead[0].length;
    const name = nameAt(css, start);
    if (name) {
      names.add(name.value);
      preludes.push([start, name.end, escapeIdent(rename(name.value))]);
    }
  }
  if (!names.size) return css;
  css = splice(css, preludes);
  mask = masked(css);
  const edits: Edit[] = [];
  for (const property of ['animation-name', 'animation']) {
    for (const at of find(css, mask, property)) {
      /** A declaration only: the property opens its block or follows a `;` (`.animation:is(.spin)` is a selector). */
      let before = at - 1;
      while (before >= 0 && (mask[before] || /[ \t\r\n\f]/.test(css[before]))) before--;
      if (before >= 0 && css[before] !== '{' && css[before] !== ';') continue;
      const colon = COLON.exec(css.slice(at + property.length));
      if (!colon) continue;
      const end = until(css, mask, at + property.length + colon[0].length, ';}');
      for (let i = at + property.length + colon[0].length; i < end; ) {
        if (css.startsWith('/*', i)) {
          const close = css.indexOf('*/', i + 2);
          i = close < 0 ? end : close + 2;
          continue;
        }
        const name = nameAt(css, i);
        if (!name) {
          i++;
          continue;
        }
        if (names.has(name.value) && !isNameChar(css[i - 1])) edits.push([i, name.end, escapeIdent(rename(name.value))]);
        i = name.end;
      }
    }
  }
  return splice(css, edits);
};

const PROPERTY_NAME = new RegExp(`^${WS}+(--[\\w-]+)`);
/** Every occurrence of each reserved `@property` name the sheet registers, renamed: `--name` has one token shape. */
const namespaceProperties = (
  css: string,
  spaces: readonly string[],
  rename: (name: string) => string,
): string => {
  if (!css.includes('@property')) return css;
  const mask = masked(css);
  const names = new Set<string>();
  for (const at of find(css, mask, '@property')) {
    const name = PROPERTY_NAME.exec(css.slice(at + 9))?.[1];
    if (name && spaces.some((space) => name === `--${space}` || name.startsWith(`--${space}-`))) {
      names.add(name);
    }
  }
  const edits: Edit[] = [];
  for (const name of names) for (const at of find(css, mask, name)) edits.push([at, at + name.length, rename(name)]);
  return splice(css, edits);
};

/** A selector list's top-level selectors (commas outside parentheses, comments and strings), trimmed, empties dropped. */
const selectors = (prelude: string): string[] => {
  const mask = masked(prelude);
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i <= prelude.length; i++) {
    const ch = mask[i] ? '' : prelude[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    else if (i === prelude.length || (ch === ',' && !depth)) {
      out.push(trimWs(prelude.slice(from, i)));
      from = i + 1;
    }
  }
  return out.filter(Boolean);
};

/**
 * Each `:wrapper` in a selector, with the compound that is the wrapper's own state: `:wrapper(.a)`, and anything
 * attached after it, so `:wrapper:hover` reads as `:wrapper(:hover)` and `:wrapper(.a).b` as `:wrapper(.a.b)`. The
 * attached part ends at whitespace, a combinator, a comma or a pseudo-element (`::before` stays on the element's
 * root). `end` is where the rest of the selector starts. `bad` marks one the grammar refuses: a compound before it
 * (`.x:wrapper`; the wrapper is the element's parent, so that compound names nothing), a character after it (or after
 * its parentheses) that starts no simple selector and separates nothing (`:wrapper<U+00A0>.x`: a no-break space is
 * not CSS whitespace), `~` / `+` after it (a neighbor the element does not own), or any parentheses around it
 * (`:is(:wrapper) .a`: the lift would anchor the rest at the wrong compound).
 */
const SIBLING = new RegExp(`^${WS}*[~+]`);
const wrappers = (selector: string): Array<{ start: number; end: number; compound: string; bad: boolean }> => {
  const mask = masked(selector);
  const hits = [];
  for (let start = selector.indexOf(':wrapper'); start >= 0; start = selector.indexOf(':wrapper', start + 1)) {
    if (mask[start] || isNameChar(selector[start + 8])) continue;
    let inside = 0;
    for (let i = 0; i < start; i++) if (!mask[i]) inside += selector[i] === '(' ? 1 : selector[i] === ')' ? -1 : 0;
    let end = start + 8;
    let compound = '';
    const walk = (stop: (ch: string, depth: number) => boolean, open: string, close: string): number => {
      for (let depth = 0; end < selector.length; end++) {
        const ch = selector[end];
        if (mask[end]) continue;
        if (open.includes(ch)) depth++;
        else if (close.includes(ch)) depth--;
        if (stop(ch, depth)) break;
      }
      return end;
    };
    if (selector[end] === '(') {
      compound = trimWs(selector.slice(end + 1, walk((ch, depth) => ch === ')' && !depth, '(', ')')));
      end++;
    }
    const from = end;
    walk((ch, depth) => !depth && (/[ \t\r\n\f>~+,]/.test(ch) || (ch === ':' && selector[end + 1] === ':')), '([', ')]');
    hits.push({
      start,
      end,
      compound: compound + selector.slice(from, end),
      bad:
        inside > 0 ||
        (start > 0 && !/[ \t\r\n\f>~+,]/.test(selector[start - 1])) ||
        (from < selector.length && !/[ \t\r\n\f>~+,:.#[]/.test(selector[from])) ||
        SIBLING.test(selector.slice(end)),
    });
  }
  return hits;
};

/** Every `:wrapper` in `selector` replaced by what `target` makes of its compound. */
const rewriteWrappers = (selector: string, target: (compound: string, more: boolean) => string): string =>
  splice(
    selector,
    wrappers(selector).map(({ start, end, compound }): Edit => [start, end, target(compound, !!trimWs(selector.slice(end)))]),
  );

/**
 * Each style rule naming `:wrapper` (outside every other style rule) lifted out of the scope, inside its enclosing
 * at-rules, as the part form and the no-wrapper form; its other selectors stay where they were. After a `:wrapper`, a
 * selector reaches only the element's own subtree, so the part form anchors any rest at the element's root.
 */
const CONTENTS = new RegExp(`(^|[;{])${WS}*display${WS}*:${WS}*contents${WS}*(?:!important${WS}*)?(?:;|(?=${WS}*$))`, 'gi');
const liftWrappers = (css: string, prefix: string, hash: string): { lifted: string; rest: string; refused: string[] } => {
  if (!css.includes(':wrapper')) return { lifted: '', rest: dropEmpty(css), refused: [] };
  const root = `[data-${prefix}-css="${hash}"]`;
  const part = `[data-${prefix}-part]`;
  const mask = masked(css);
  const stack: Array<{ start: number; open: number; prelude: string }> = [];
  const edits: Edit[] = [];
  const lifted: string[] = [];
  const refused: string[] = [];
  let boundary = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = mask[i] ? '' : css[i];
    if (ch === '{') stack.push({ start: boundary, open: i, prelude: trimWs(uncomment(css.slice(boundary, i))) });
    if (ch === ';' || ch === '{') boundary = i + 1;
    if (ch !== '}') continue;
    boundary = i + 1;
    const rule = stack.pop();
    // A style rule (not an at-rule) whose enclosing blocks are all at-rules: one nested in another style rule is the
    // author's own nesting, carried inside the outer rule's body.
    if (!rule || rule.prelude.startsWith('@') || stack.some(({ prelude }) => !prelude.startsWith('@'))) continue;
    const others: string[] = [];
    const kept: string[] = [];
    const list = selectors(rule.prelude);
    for (const selector of list) {
      const hits = wrappers(selector);
      (!hits.length ? others : hits.some(({ bad }) => bad) ? refused : kept).push(selector);
    }
    if (others.length === list.length) continue;
    const body = css.slice(rule.open + 1, i);
    edits.push([rule.start, i + 1, others.length ? `${others.join(', ')} {${body}}` : '']);
    if (!kept.length) continue;
    const forms = (target: (compound: string, more: boolean) => string): string =>
      kept.map((selector) => rewriteWrappers(selector, target)).join(', ');
    const bare = body.replace(CONTENTS, '$1');
    let out = `${forms((compound, more) => `${part}${compound}:has(> ${root})${more ? ` > ${root}` : ''}`)} {${body}}`;
    if (trimWs(bare)) out += `\n${forms((compound) => `${root}${compound}:not(${part} > *)`)} {${bare}}`;
    for (let n = stack.length; n--; ) out = `${stack[n].prelude} {\n${out}\n}`;
    lifted.push(out);
  }
  return { lifted: lifted.join('\n'), rest: dropEmpty(splice(css, edits)), refused };
};

/**
 * Group at-rules left with an empty body (`@media (…) { }`, comments only counting as empty), removed with the whitespace
 * and comments before them, until none is left.
 */
const EMPTY = new RegExp(`((?:${WS}|/\\*[\\s\\S]*?\\*/)*)@(?:media|container|supports|layer|scope|starting-style)(?![\\w-])[^{};]*\\{(?:${WS}|/\\*[\\s\\S]*?\\*/)*\\}`, 'gi');
const dropEmpty = (css: string): string => {
  if (!css.includes('@')) return css;
  for (let before = ''; before !== css; ) {
    const mask = masked((before = css));
    css = css.replace(EMPTY, (hit, lead: string, at: number) => (mask[at + lead.length] ? hit : ''));
  }
  return css;
};

/** Top-level `@property` blocks, cut out of the text and joined by a space; one nested in an at-rule stays. */
const hoistProperties = (css: string): { hoisted: string; rest: string } => {
  if (!css.includes('@property')) return { hoisted: '', rest: css };
  const mask = masked(css);
  const blocks: Edit[] = [];
  for (let i = 0, depth = 0; i < css.length; i++) {
    const ch = mask[i] ? '' : css[i];
    if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (ch && !depth && css.startsWith('@property', i) && !isNameChar(css[i - 1]) && !isNameChar(css[i + 9])) {
      let j = until(css, mask, i, '{');
      for (let inner = 0; j < css.length; j++) {
        if (mask[j]) continue;
        if (css[j] === '{') inner++;
        else if (css[j] === '}' && !--inner) break;
      }
      blocks.push([i, Math.min(j + 1, css.length), '']);
      i = j;
    }
  }
  return {
    hoisted: blocks.map(([start, end]) => trimWs(css.slice(start, end))).join('\n'),
    rest: splice(css, blocks),
  };
};

/**
 * The sheet as one deliverable string, keyed by its hash: hoisted registrations, lifted `:wrapper` rules, then the
 * `@scope ([data-<prefix>-css="<hash>"])` block. Null when nothing is left to deliver (not a string, empty, or empty
 * once stripped), so an empty sheet gets no marker attribute.
 *
 * @param raw - The authored CSS.
 * @param prefix - Names every attribute and renamed name: `data-<prefix>-css`, `<prefix>-<hash>-name`.
 * @param tokens - Query tokens, each `--name` to a plain length, resolved in `@media` / `@container` preludes.
 * @param reserved - Custom-property namespaces besides the prefix's own whose `@property` registrations are renamed
 *   `--<prefix>-<hash>-name`: names a page's framework already types (another engine passes Tailwind's and WordPress's).
 *   Every other registration stays plain, page-wide once hoisted. A namespace matches the name itself or the name
 *   followed by `-`. Engine configuration, not grammar: each list has its own fixture.
 */
export const scopeCss = (
  raw: unknown,
  prefix: string,
  tokens: Readonly<Record<string, string>> = {},
  reserved: readonly string[] = [],
): { hash: string; css: string; refused: string[] } | null => {
  if (typeof raw !== 'string') return null;
  const sanitized = resolveConditions(sanitizeCss(wellFormed(raw)), tokens);
  if (!trimWs(sanitized)) return null;
  const hash = fnv1a64(sanitized);
  const name = `${prefix}-${hash}-`;
  const css = namespaceProperties(
    namespaceKeyframes(sanitized, (keyframes) => name + keyframes),
    [prefix, ...reserved],
    (property) => `--${name}${property.slice(2)}`,
  );
  const { lifted, rest: scoped, refused } = liftWrappers(css, prefix, hash);
  const { hoisted, rest } = hoistProperties(scoped);
  /**
   * An empty scope is dropped. A sheet with nothing left delivers nothing: null, as an empty sheet, unless it refused
   * something, when its empty css still carries the refusals to report.
   */
  const scope = trimWs(rest) && `@scope ([data-${prefix}-css="${hash}"]) {\n${trimWs(rest)}\n}`;
  const parts = [hoisted, lifted, scope].filter(Boolean);
  if (parts.length) return { hash, css: parts.join('\n'), refused };
  return refused.length ? { hash, css: '', refused } : null;
};
