/**
 * **A component's sheet as a person reads and edits it** (`scripts/component-kit.mjs`): the guard of the look off, the component's own mark as `:host`, one
 * declaration a line, and `:where()` off wherever the same rule still wins. A shipped sheet has no weight, so its rules win by their order; written plainly
 * they have some, and a rule that would then win or lose against another it shares a property with keeps its `:where()`.
 */
const GUARD = '[data-vera-look="none"]';

/** Calls `see(character, index)` for each character that stands outside quotes, with the depth of brackets there. */
const scan = (text, see) => {
  let depth = 0;
  let quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote !== '') {
      if (c === '\\') i++;
      else if (c === quote) quote = '';
    } else if (c === '"' || c === "'") quote = c;
    else {
      if (c === ')' || c === ']') depth--;
      if (see(c, i, depth) === true) return;
      if (c === '(' || c === '[') depth++;
    }
  }
  if (depth !== 0 || quote !== '') throw new Error(`unbalanced: ${text.slice(0, 120)}`);
};
/** `text` cut at each `at` outside brackets and quotes. */
export const split = (text, at) => {
  const cuts = [];
  scan(text, (c, i, depth) => void (c === at && depth === 0 && cuts.push(i)));
  return [...cuts, text.length].map((end, i) => text.slice(i === 0 ? 0 : cuts[i - 1] + 1, end));
};
/** Where the bracket at `open` ends. */
const closeOf = (text, open) => {
  let end = -1;
  scan(text.slice(open), (c, i, depth) => c === ')' && depth === 0 && i > 0 && ((end = open + i), true));
  if (end < 0) throw new Error(`unclosed: ${text}`);
  return end;
};

const GROUP = /^@(media|supports|container|layer|keyframes|starting-style)\b/;
/** Those that hold declarations and no selector. */
const NAMED = /^@(?:keyframes|font-face|property|position-try)\b/;
/** The text as rules, `{ head, body }`: a body is declarations (texts), or rules, or null for a statement. */
export const parse = (text) => {
  const rules = [];
  for (let i = 0; i < text.length; ) {
    const rest = text.slice(i);
    let at = -1;
    scan(rest.slice(0, rest.search(/[{;]/) < 0 ? 0 : rest.length), (c, index, depth) => depth === 0 && (c === '{' || c === ';') && ((at = index), true));
    if (at < 0) {
      if (rest.trim() !== '') throw new Error(`no body: ${rest.slice(0, 80)}`);
      break;
    }
    const head = rest.slice(0, at).trim();
    if (rest[at] === ';') {
      rules.push({ head, body: null });
      i += at + 1;
      continue;
    }
    let braces = 0;
    let end = -1;
    scan(rest.slice(at), (c, index) => (c === '{' ? void braces++ : c === '}' && --braces === 0 && ((end = at + index), true)));
    if (end < 0) throw new Error(`unclosed: ${head}`);
    const inner = rest.slice(at + 1, end);
    rules.push({ head, body: GROUP.test(head) ? parse(inner) : split(inner, ';').map((each) => each.trim()).filter(Boolean) });
    i += end + 1;
  }
  return rules;
};

/** A selector with the look's guard out of every `:not()`, and what else stood in it kept. */
const unguarded = (selector) => {
  let s = selector;
  for (let at = 0; (at = s.indexOf(':not(', at)) >= 0; ) {
    const end = closeOf(s, at + 4);
    const list = split(s.slice(at + 5, end), ',').map((each) => each.trim());
    const kept = list.filter((each) => !each.includes(GUARD));
    if (kept.length === list.length) at += 5;
    else s = `${s.slice(0, at)}${kept.length > 0 ? `:not(${kept.join(',')})` : ''}${s.slice(end + 1)}`;
  }
  return s.replace(/\s+/g, ' ').trim();
};
/** A selector's compounds and the combinators between them, in their order. */
const steps = (selector) => {
  const cuts = [];
  scan(selector, (c, i, depth) => void (depth === 0 && ' >+~'.includes(c) && cuts.push(i)));
  const out = [];
  let from = 0;
  for (const cut of [...cuts, selector.length]) {
    if (cut > from) out.push(selector.slice(from, cut));
    if (cut < selector.length && selector[cut] !== ' ') out.push(selector[cut]);
    else if (cut < selector.length && !/[>+~]\s*$/.test(selector.slice(0, cut)) && !/^\s*[>+~]/.test(selector.slice(cut))) out.push(' ');
    from = cut + 1;
  }
  return out;
};
const isCompound = (step) => !/^[ >+~]$/.test(step);
const joined = (list) => list.map((step) => (step === ' ' ? ' ' : isCompound(step) ? step : ` ${step} `)).join('').trim();
const outside = (compound) => {
  let text = '';
  scan(compound, (c, i, depth) => void (depth === 0 && c !== '(' && c !== ')' && (text += c)));
  return text;
};

/** One compound with the component's mark as `:host`. Beside a part's name the mark says nothing more; on a native control it is that control's own. */
const hosted = (compound, marks, within) => {
  const always = new Set(marks.filter((each) => !each.endsWith('?')).map((each) => `[${each}]`));
  const names = marks.map((each) => each.replace('?', ''));
  /** One of several values of the mark: all of it is said of the tag. */
  if (!within && compound.startsWith(':is(') && closeOf(compound, 3) === compound.length - 1 && split(compound.slice(4, -1), ',').every((each) => names.some((name) => each.trim().startsWith(`[${name}=`)))) return `:host(${compound})`;
  /** With a value it says more than that it is there: `[data-vera-otp-input-host="lit"]`. */
  const mark = names.map((each) => new RegExp(`\\[${each}(?:[~|^$*]?="[^"]*")?\\]`).exec(compound)?.[0]).find((each) => each !== undefined);
  if (mark === undefined) return compound;
  let bracketed = '';
  scan(compound, (c, i, depth) => void (c === '[' && depth === 0 && (bracketed += compound.slice(i, compound.indexOf(']', i) + 1))));
  if (bracketed.includes('[data-vera-part=')) return bracketed.includes(mark) ? compound.replace(mark, '') : compound;
  if (within || !compound.startsWith(mark)) return compound;
  const rest = `${always.has(mark) ? '' : mark}${compound.slice(mark.length)}`;
  const drawn = rest.indexOf('::');
  const said = drawn < 0 ? rest : rest.slice(0, drawn);
  return `:host${said === '' ? '' : `(${said})`}${drawn < 0 ? '' : rest.slice(drawn)}`;
};
/**
 * The same through every `:where()` of a selector, which stay. Only the first is the tag: a mark after it stands on a node inside, as a submenu's in its
 * menu. Written `:host` there too, it never matches, and Chromium 159 hangs on `:scope[popover] :where(:scope > …)::after` once three are nested.
 */
const kept = (selector, marks, within = false) => {
  let inside = within;
  return joined(
    steps(selector).map((step) => {
      if (!isCompound(step)) return step;
      let s = hosted(step, marks, inside);
      for (let at = 0; (at = s.indexOf(':where(', at)) >= 0; ) {
        const end = closeOf(s, at + 6);
        const inner = split(s.slice(at + 7, end), ',').map((each) => kept(each.trim(), marks, inside)).join(', ');
        s = `${s.slice(0, at + 7)}${inner}${s.slice(end)}`;
        at += 8 + inner.length;
      }
      inside ||= s.includes(':host');
      return s;
    }),
  );
};
/** The selector with `:where()` off: around the opening of a compound, or around what only narrows it; one that holds a list stays. */
const opened = (selector) => {
  let s = selector;
  for (let at = 0; (at = s.indexOf(':where(', at)) >= 0; ) {
    const end = closeOf(s, at + 6);
    const inner = s.slice(at + 7, end).trim();
    const before = s.slice(0, at).replace(/"[^"]*"/g, '');
    const deep = before.split('(').length - before.split(')').length;
    const opens = at === 0 || /[\s>+~]/.test(s[at - 1]);
    const one = split(inner, ',').length === 1;
    const narrows = /^[[:.#]/.test(inner) && steps(inner).length === 1;
    if (deep === 0 && one && (opens || narrows)) s = s.slice(0, at) + inner + s.slice(end + 1);
    else at += 7;
  }
  return s;
};
/**
 * Every selector begins at the tag: where an engine has no `@scope`, a rule that names it nowhere would style the page.
 * @param both The mark, where it stands on the tag and on nodes in it: the rule is written for each. A `?` as in `marks`.
 */
const fromHost = (selector, marks, both, prefix) => {
  const own = (list) => { const text = kept(list, marks); return text.includes(':host') ? text : under(text); };
  const under = (text) => (prefix !== ':host' && text.startsWith(':where(') && split(text.slice(7, closeOf(text, 6)), ',').length === 1 ? `:where(:host ${text.slice(7)}` : `${prefix} ${text}`);
  return both !== undefined && selector.includes(`[${both.replace('?', '')}]`) ? [kept(selector, [both, ...marks]), under(kept(selector, marks))] : [own(selector)];
};

/** The guard of what is hidden, at a selector's end: inside the brackets of `:where()` and of the tag's own mark alone. */
const SHOWN = /(?::is\(:not\(\[hidden\]\), ?\[hidden="until-found"\]\)|:not\(\[hidden\]\))(\)*)$/;
const HIDDEN = '[hidden]:not([hidden="until-found"])';
/**
 * `[usual, hides]`: a part's rule with nothing said of `hidden`, and the selector that says it. A person looks for the part's one plain rule, and a panel
 * that writes one beside a longer selector loses to it. Null where the selector ends otherwise.
 */
export const usual = (selector) => {
  const found = SHOWN.exec(selector);
  if (found === null) return null;
  const open = [];
  for (let i = 0; i < found.index; i++) if (selector[i] === '(') open.push(/:?[\w-]*$/.exec(selector.slice(0, i))[0]);
    else if (selector[i] === ')') open.pop();
  if (open.some((each) => each !== ':where')) return null;
  const before = selector.slice(0, found.index);
  return /[\s>+~(]$|^$/.test(before) ? null : [before + found[1], before + HIDDEN + found[1]];
};

/** `:where(a, b)` as `:where(a)` and `:where(b)` where one of them says what is hidden: each has its own usual look. */
const apartIn = (selector) => {
  if (!selector.startsWith(':where(') || closeOf(selector, 6) !== selector.length - 1) return [selector];
  const each = split(selector.slice(7, -1), ',').map((one) => one.trim());
  return each.some((one) => SHOWN.test(one)) ? each.map((one) => `:where(${one})`) : [selector];
};

/** A selector's weight as one number: ids, then classes, attributes and states, then names. */
const weight = (selector) => {
  let sum = 0;
  let s = selector.replace(/"[^"]*"/g, '""');
  for (let m; (m = /:(where|is|not|has|host|nth-child|nth-last-child|dir|lang|state)\(/.exec(s)); ) {
    const end = closeOf(s, m.index + m[0].length - 1);
    const inner = s.slice(m.index + m[0].length, end);
    if (/is|not|has|host/.test(m[1])) sum += Math.max(...split(inner, ',').map(weight));
    if (!/where|is|not|has/.test(m[1]) || m[1] === 'host') sum += 1e3;
    s = `${s.slice(0, m.index)}${s.slice(end + 1)}`;
  }
  sum += 1e6 * (s.match(/#[\w-]+/g) ?? []).length;
  s = s.replace(/::[\w-]+(\([^)]*\))?/g, () => ((sum += 1), ' '));
  sum += 1e3 * (s.match(/\[[^\]]*\]|\.[\w-]+|:[\w-]+/g) ?? []).length;
  return sum + (s.replace(/\[[^\]]*\]|\.[\w-]+|:[\w-]+/g, ' ').match(/[a-z][\w-]*/gi) ?? []).length;
};

/** What a selector's last compound says of its node: what it draws, its element's name, its attributes with a value. */
const subject = (selector) => {
  const last = steps(opened(selector)).at(-1);
  const flat = outside(last);
  return {
    drawn: /::[\w-]+/.exec(last)?.[0] ?? '',
    name: /^[a-z][\w-]*/i.exec(last)?.[0] ?? '',
    values: new Map([...(flat.match(/\[/g) ? last.replace(/\([^]*\)/g, '') : '').matchAll(/\[([\w-]+)="([^"]*)"\]/g)].map(([, name, value]) => [name, value])),
  };
};
/** How far under the tag a selector's node is, and whether it may be further: `:host > ul > li` is two, `:host li` one or more. */
const depthOf = (selector) => {
  const list = steps(selector);
  if (!list[0].startsWith(':host')) return { least: 0, more: true };
  return { least: list.filter((step) => step === ' ' || step === '>').length, more: list.includes(' ') };
};
/** Whether one node may be both. */
const meet = (a, b, from, to) => (from === undefined || !(from.least < to.least ? !from.more : to.least < from.least && !to.more)) && a.drawn === b.drawn && (a.name === '' || b.name === '' || a.name === b.name) && [...a.values].every(([name, value]) => !b.values.has(name) || b.values.get(name) === value);
const nameOf = (declaration) => declaration.slice(0, declaration.indexOf(':')).trim();
const SIDES = /-(?:block|inline)(?:-(?:start|end))?|-(?:top|right|bottom|left)|-(?:start|end)-(?:start|end)/g;
/** Properties that set others whose names don't begin with theirs. */
const SETS = new Map([
  ['font', ['line-height']],
  ['place-items', ['align-items', 'justify-items']],
  ['place-content', ['align-content', 'justify-content']],
  ['place-self', ['align-self', 'justify-self']],
  ['gap', ['row-gap', 'column-gap']],
  ['columns', ['column-width', 'column-count']],
  ['flex-flow', ['flex-direction', 'flex-wrap']],
  ['grid-area', ['grid-row', 'grid-column']],
  ['white-space', ['text-wrap']],
]);
/** One name for the names of one thing: a side or a size said by the page or by the writing, an engine's own prefix, an old name. */
const plainly = (name) =>
  name
    .replace(/^-(?:webkit|moz)-/, '')
    .replace(/^grid-(?=(?:row-|column-)?gap$)/, '')
    .replace(/^word-wrap$/, 'overflow-wrap')
    .replace(SIDES, '')
    .replace(/^(min-|max-|contain-intrinsic-)?(?:inline-size|block-size|width|height)$/, (_, of = '') => `${of}size`)
    .replace(/^(?:top|right|bottom|left)$/, 'inset');
/** Whether two properties may set the same thing: the same one, one that sets the other, or two names of one. */
const share = (a, b) => {
  if (a === b) return true;
  if (a.startsWith('--') || b.startsWith('--')) return false;
  const [x, y] = [plainly(a), plainly(b)];
  const sets = (one, other) => one === other || one === 'all' || other.startsWith(`${one}-`) || (SETS.get(one) ?? []).some((each) => other === each || other.startsWith(`${each}-`));
  return sets(x, y) || sets(y, x);
};

/** A value every engine served knows: numbers in the oldest units, and a few words. */
const KNOWN = /^(?:[+-]?(?:\d+|\d*\.\d+)(?:em|rem|px|%)?|auto|none|normal|solid|transparent|currentcolor)$/i;
/**
 * A rule that says a property twice says the first for an engine that doesn't know the second. Where every one knows the second, the first is never
 * read, and a person who edits it sees nothing change: it goes. `text` is whole rules, with no brace inside a string.
 */
export const lastValues = (text) =>
  text.replace(/\{([^{}]*)\}/g, (_, inner) => {
    const all = split(inner, ';');
    const named = all.map((each) => (each.includes(':') ? nameOf(each.trim()) : null));
    const isKnown = (each) => each.slice(each.indexOf(':') + 1).trim().split(/\s+/).every((word) => KNOWN.test(word));
    return `{${all.filter((each, i) => named[i] === null || /!important/.test(each) || !all.some((later, j) => j > i && named[j] === named[i] && isKnown(later))).join(';')}}`;
  });

/**
 * Joins the rules of one list that say the same selectors: the later one's declarations go up to the first, or the
 * first's down to the later. Neither may pass a rule of the same weight that can match the same node and says one of the
 * properties that move, so nothing on the page changes. Two that can't be joined stay, and are given to `apart`.
 */
const join = (list, all, weighs, nameFor, apart) => {
  const said = (body) => body.map((d) => `${nameOf(d)}${/!important/.test(d) ? '!' : ''}`);
  const clash = (xs, ys) => xs.some((x) => ys.some((y) => x.endsWith('!') === y.endsWith('!') && share(x.replace('!', ''), y.replace('!', ''))));
  const passes = (rule, from, to) =>
    all.slice(from, to).every((each) => rule.selectors.every((one) => weighs(one) !== weighs(each) || !meet(one.about, each.about, one.depth, each.depth) || !clash(said(rule.body), said(each.rule.body))));
  const leave = (from, to) => {
    for (const one of from.selectors) {
      if (one.shows) for (const each of to.selectors) each.shows = true;
      all.splice(all.indexOf(one), 1);
    }
  };
  const out = [];
  for (const rule of list) {
    if (rule.selectors === undefined) {
      out.push(rule);
      continue;
    }
    const name = nameFor(rule);
    const at = out.findIndex((other) => other.selectors !== undefined && nameFor(other) === name);
    const first = out[at];
    if (first === undefined) {
      out.push(rule);
      continue;
    }
    const from = all.indexOf(first.selectors.at(-1)) + 1;
    const to = all.indexOf(rule.selectors[0]);
    /** A declaration both say alike is said once. Two values of one property both stay, in their order: the first may be for an engine that doesn't know the second. */
    const merged = [...first.body.filter((d) => !rule.body.includes(d)), ...rule.body];
    if (passes(rule, from, to)) {
      first.body = merged;
      leave(rule, first);
      continue;
    } else if (passes(first, from, to)) {
      rule.body = merged;
      out.splice(at, 1);
      leave(first, rule);
    } else apart?.(name);
    out.push(rule);
  }
  return out;
};

/** `rules` as text; `marks`: the attributes the component writes on its own tag, each read as `:host`, and one with a `?` that it writes only sometimes. */
export const write = (rules, marks, both, pad = '', apart = undefined) => {
  const all = [];
  const hides = new Set();
  const collect = (list) => {
    for (const rule of list) {
      if (rule.body === null || NAMED.test(rule.head)) continue;
      if (GROUP.test(rule.head)) collect(rule.body);
      /** Read as a selector it would stand behind `:host`, where a browser drops it. */
      else if (rule.head.startsWith('@')) throw new Error(`an at-rule this script doesn't know: ${rule.head}`);
      else
        rule.selectors = split(rule.head, ',').flatMap((each) => apartIn(each.trim())).flatMap((each) => {
          const [selector, hide] = usual(unguarded(each.trim())) ?? [unguarded(each.trim())];
          if (hide !== undefined && rule.body.some((d) => nameOf(d) === 'display')) for (const one of fromHost(opened(hide), marks, both, ':host')) hides.add(one);
          const opens = fromHost(opened(selector), marks, both, ':host');
          const keeps = fromHost(selector, marks, both, ':where(:host)');
          return opens.map((text, i) => {
            const one = { was: weight(each.trim()), plain: text, kept: keeps[i], about: subject(selector), names: rule.body.filter((d) => !/!important/.test(d)).map(nameOf), shows: rule.body.some((d) => /^display\s*:(?!\s*none)/.test(d)), open: true, rule };
            one.weighs = weight(one.plain);
            one.depth = depthOf(one.plain);
            all.push(one);
            return one;
          });
        });
    }
  };
  collect(rules);
  const weighs = (one) => (one.open ? one.weighs : one.was);
  for (let again = true; again; ) {
    again = false;
    for (let j = 1; j < all.length; j++)
      for (let i = 0; i < j; i++) {
        const [a, b] = [all[i], all[j]];
        if ((!a.open && !b.open) || a.was > b.was === weighs(a) > weighs(b)) continue;
        if (!meet(a.about, b.about, a.depth, b.depth) || !a.names.some((x) => b.names.some((y) => share(x, y)))) continue;
        a.open = b.open = false;
        again = true;
      }
  }
  const nameFor = (rule) => [...new Set(rule.selectors.map((one) => (one.open ? one.plain : one.kept)))].join(',\n');
  const joinIn = (list) => {
    for (const rule of list) if (rule.selectors === undefined && rule.body !== null && typeof rule.body[0] === 'object' && GROUP.test(rule.head)) rule.body = joinIn(rule.body);
    return join(list, all, weighs, nameFor, apart);
  };
  rules = joinIn(rules);
  const value = (declaration) => {
    const at = declaration.indexOf(':');
    return `${declaration.slice(0, at).trim()}: ${split(declaration.slice(at + 1), ',').map((each) => each.trim()).join(', ').replace(/\s*!important$/, ' !important')}`;
  };
  const print = (list, pad) =>
    list
      .map(({ head, body, selectors }) => {
        if (body === null) return `${pad}${head};`;
        const name = selectors === undefined ? head.replace(/(\([\w-]+):(?=\S)/g, '$1: ') : nameFor({ selectors }).replaceAll('\n', `\n${pad}`);
        return `${pad}${name} {\n${typeof body[0] === 'object' ? print(body, `${pad}  `) : body.map((d) => `${pad}  ${value(d)};`).join('\n')}\n${pad}}`;
      })
      .join('\n');
  if (hides.size === 0) return print(rules, pad);
  /** Last, so it needs the weight of what it hides and no more: a rule that would show it again stops the script. */
  const isTag = (selector) => steps(selector).at(-1).startsWith(':host');
  const last = [...hides].filter((one) => ![...hides].some((other) => other !== one && split(one, '[').length > split(other, '[').length && one.startsWith(other.slice(0, other.indexOf(HIDDEN))) && !/[ >+~]/.test(one.slice(other.indexOf(HIDDEN), one.indexOf(HIDDEN)))));
  for (const one of last)
    for (const each of all) if (each.shows && isTag(one) === isTag(each.plain) && meet(subject(one), each.about) && weighs(each) > weight(one)) throw new Error(`${one} would lose to ${each.plain}`);
  return `${print(rules, pad)}\n${pad}${last.join(`,\n${pad}`)} {\n${pad}  display: none;\n${pad}}`;
};
