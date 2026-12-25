/**
 * **What each page of the docs is drawn with**: functions that give back markup, with no build step. A template is handed
 * `entry` (the page's row, whose values are text and are escaped here) and `body` (its words, already markup).
 */
const escaped = (text) => String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
/** Text whose `backticked` parts are code, as the packages' own descriptions are written. */
const prose = (text) => escaped(text).replace(/`([^`]+)`/g, '<code>$1</code>');

const linkTo = ({ address, title }, current) =>
  `<a href="${escaped(encodeURI(address))}"${address === current ? ' aria-current="page"' : ''}>${escaped(title)}</a>`;

const menu = (pages, current) =>
  pages.length === 0 ? '' : `<ul>${pages.map((page) => `<li>${linkTo(page, current)}${menu(page.children, current)}</li>`).join('')}</ul>`;

const breadcrumb = (trail) =>
  trail.length === 0 ? '' : `<nav class="trail" aria-label="Breadcrumb"><ol>${trail.map((page) => `<li>${linkTo(page)}</li>`).join('')}</ol></nav>`;

/** The page's sections. A list of one says nothing, so it is left out. */
const onThisPage = (headings) => {
  const sections = headings.filter(({ depth }) => depth === 2);
  if (sections.length < 2) return '';
  return `<vera-toc class="toc"><nav aria-label="On this page"><p>On this page</p><ol>${sections
    .map(({ text, id }) => `<li><a href="#${escaped(encodeURIComponent(id))}">${escaped(text)}</a></li>`)
    .join('')}</ol></nav></vera-toc>`;
};

const neighbors = ({ previous, next }) =>
  previous || next
    ? `<nav class="neighbors" aria-label="Previous and next">${previous ? `<p>Previous<br>${linkTo(previous)}</p>` : '<p></p>'}${next ? `<p class="next">Next<br>${linkTo(next)}</p>` : ''}</nav>`
    : '';

const SIGNS = { amp: '&', gt: '>', lt: '<', quot: '"' };
/**
 * An id on each heading, by GitHub's rule, and the list of them: what Vera CMS does itself after 0.2.1 (`headingIds`).
 *
 * @param {string} body
 * @returns {{ body: string, headings: { depth: number, text: string, id: string }[] }}
 */
const withIds = (body) => {
  const headings = [];
  const seen = new Map();
  const marked = body.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_, depth, inner) => {
    const text = inner.replace(/<[^>]+>/g, '').replace(/&(?:#(\d+)|(\w+));/g, (whole, code, name) => (code ? String.fromCodePoint(Number(code)) : (SIGNS[name] ?? whole)));
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-') || 'section';
    const times = seen.get(base) ?? 0;
    seen.set(base, times + 1);
    const id = times ? `${base}-${times}` : base;
    headings.push({ depth: Number(depth), text, id });
    return `<h${depth} id="${id}">${inner}</h${depth}>`;
  });
  return { body: marked, headings };
};

/** Every block of code gets a button that copies it. */
const withCopy = (body) => {
  let count = 0;
  return body.replace(/<pre>([\s\S]*?)<\/pre>/g, (_, inner) => {
    const id = `code-${++count}`;
    return `<div class="code"><button type="button" data-vera-copy-button data-vera-copy-from="${id}">Copy</button><pre id="${id}" tabindex="0">${inner}</pre></div>`;
  });
};

/** Without its shortcut on the palette's own page, whose example answers to it. The box `search.js` fills: with no text, the pages of the menu are not listed again. */
const search = `<vera-command-palette shortcut="mod+k" filter="none" empty-label="Nothing found"><dialog id="find" class="search" aria-label="Search the docs" closedby="any">
<input type="search" placeholder="Search the docs"><ul></ul><p data-vera-part="empty" hidden>Nothing found.</p></dialog></vera-command-palette>`;

/**
 * The shell every page shares.
 *
 * @param {{ entry: any, site: any, headings: any[], main: string }} page
 */
const shellWith = (usedIn) => ({ entry, site, headings, main }) => {
  const title = entry.title ?? entry.address;
  const page = `<a class="skip" href="#main">Skip to the page</a>
<header class="top"><a class="brand" href="/">Vera</a><a href="/docs">Docs</a><button class="find" type="button" commandfor="find" command="show-modal">Search <kbd>Ctrl K</kbd></button></header>
<div class="columns">
<nav class="menu" aria-label="Docs">${menu(site.menu, entry.address)}</nav>
<main id="main" tabindex="-1">
${breadcrumb(site.trail)}
<h1>${escaped(title)}</h1>
${entry.data.summary ? `<p class="summary">${escaped(entry.data.summary)}</p>` : ''}
${withCopy(main)}
${neighbors(site)}
</main>
${onThisPage(headings)}
</div>
${main.includes('<vera-command-palette') ? search.replace(' shortcut="mod+k"', '') : search}`;
  /** `page.js` loads these, and nothing else. */
  return `${page}<script type="application/json" id="uses">${JSON.stringify(usedIn(page))}</script>`;
};

/** A section's own pages, each a card that is one link. */
const cards = (pages) =>
  pages.length === 0
    ? ''
    : `<ul class="cards">${pages
        .map((page) => `<li data-vera-card><h2 data-vera-part="title"><a data-vera-part="link" href="${escaped(encodeURI(page.address))}">${escaped(page.title)}</a></h2>${page.summary ? `<p data-vera-part="description">${escaped(page.summary)}</p>` : ''}</li>`)
        .join('')}</ul>`;

const COMPONENTS = '/docs/components';
/** Other people's words for a component, A to Z: whoever wants a segmented control does not know that it is a radio group. */
const byName = ({ words, apart }) =>
  `<h2 id="by-another-name">By another name</h2><dl class="words">${words
    .map(({ word, names }) => `<div><dt>${escaped(word)}</dt><dd>${names.map((name) => `<a href="${COMPONENTS}/${escaped(name)}">${escaped(name)}</a>${apart[word] ? ` ${escaped(apart[word][name])}` : ''}`).join(apart[word] ? '<br>' : ', ')}</dd></div>`)
    .join('')}</dl>`;

/**
 * An example, running. `wires`: modules the example adds to the page's own wiring, as `from#name`. `script`: the lines of
 * a module that has the example's box as `root`; it waits for `page.js`, so the wiring and the components are there.
 */
const live = ({ markup, title, wires = [], script }, id = 'live-1') =>
  `<div class="demo"${script ? ` id="${id}"` : ''} role="group" aria-label="${escaped(title)}"${wires.length ? ` data-wires="${escaped(wires.map(({ from, name }) => `${from}#${name}`).join(' '))}"` : ''}>${markup}</div>${script ? `<script type="module">await import('/assets/page.js');\nconst root = document.getElementById('${id}');\n${script.replace(/<\/(?=script)/gi, '<\\/')}</script>` : ''}`;
const pre = (code) => `<pre><code>${escaped(code)}</code></pre>`;
/** What an author writes to have an example: the modules it wires, its markup, then its script. */
const source = ({ markup, wires = [], script }) =>
  pre([...wires.map(({ from, name }) => `import { ${name} } from '${from}'; // wire([${name}])`), markup, ...(script ? [`\n// root: the element around the markup above\n${script}`] : [])].join('\n'));

/** Rows of name and description; a kind of thing the component has none of is not shown. */
const reference = (title, id, rows, code = (name) => name) =>
  rows.length === 0
    ? ''
    : rows.every(({ description }) => !description)
      ? `<h3 id="${id}">${title}</h3><ul class="names">${rows.map(({ name }) => `<li><code>${escaped(code(name))}</code></li>`).join('')}</ul>`
      : `<h3 id="${id}">${title}</h3><div class="table" tabindex="0" role="region" aria-labelledby="${id}"><table><thead><tr><th scope="col">Name</th><th scope="col">What it does</th></tr></thead><tbody>${rows
        .map(({ name, description }) => `<tr><th scope="row"><code>${escaped(code(name))}</code></th><td>${prose(description ?? '')}</td></tr>`)
        .join('')}</tbody></table></div>`;

const MODULE = { '@verajs/renderer': 'renderer', '@verajs/styles': 'styles' };
/**
 * How to have the component, with npm and without. **One that draws is imported after the wiring has run**: an `import`
 * runs before every line of its own module, so the wiring goes in a module of its own, or the component is asked for later.
 */
const install = ({ name, wired, map, hasCore }) => {
  const wiring = `import { wire } from '@verajs/core';\n${wired.map((from) => `import { ${MODULE[from]} } from '${from}';\n`).join('')}\nwire([${wired.map((from) => MODULE[from]).join(', ')}]);`;
  const npm = `npm install ${[name, ...(hasCore ? ['@verajs/core'] : []), ...wired].join(' ')}`;
  const inPage = (wired.length ? `${wiring}\nawait import('${name}');` : `import '${name}';`).replace(/^(?=.)/gm, '  ');
  return `<vera-tabs>
<div slot="tabs"><button type="button" value="npm">npm</button><button type="button" value="page">No build step</button></div>
<section data-value="npm">${pre(npm)}
${
  wired.length
    ? `<p>Wire the renderer once, in a file of its own such as <code>wire.js</code>:</p>${pre(wiring)}
<p>Import that file first, then the component:</p>${pre(`import './wire.js';\nimport '${name}';`)}`
    : `<p>Then, once in your app:</p>${pre(`import '${name}';`)}`
}</section>
<section data-value="page" hidden><p>Put both scripts in the page.</p>${pre(
    `<script type="importmap">\n${JSON.stringify({ imports: map }, null, 2).replace(/^/gm, '  ')}\n</script>\n\n<script type="module">\n${inPage}\n</script>`,
  )}</section>
</vera-tabs>`;
};

/**
 * The markup of a named example; a name with no file is an error, not an empty box.
 *
 * @param {Record<string, string>} demos
 * @param {string} name A file of `demos/`
 */
const demoOf = (demos, name) => {
  if (demos[name] === undefined) throw new Error(`demos/${name}.html is not there`);
  return demos[name];
};

/**
 * The templates, given what only the repository knows.
 *
 * @param {{ place: (address: string) => any, demos: Record<string, string>, component: (name: string) => any, usedIn: (markup: string) => string[], words: { words: { word: string, names: string[] }[], apart: Record<string, Record<string, string>> } }} known
 */
export const componentsFor = ({ place, demos, component, usedIn, words: others }) => {
const shell = shellWith(usedIn);
return {
  docs: ({ entry, body: words }) => {
    const { body, headings } = withIds(words);
    const demo = entry.data.demo ? live({ markup: demoOf(demos, entry.data.demo), title: `${entry.title}, running` }) : '';
    const site = place(entry.address);
    return shell({ entry, site, headings, main: `${demo}${body}${cards(site.children)}${entry.address === COMPONENTS ? byName(others) : ''}` });
  },

  component: ({ entry, body: words }) => {
    const { body, headings } = withIds(words);
    const known = component(entry.data.package);
    const { states, names } = known;
    /** A page's own demo stands for the package's: a toast's states would fill the corners of the page they are shown on. */
    const [first, ...others] = entry.data.demo ? [{ markup: demoOf(demos, entry.data.demo), title: `${entry.title}, running` }] : states.filter(({ framed }) => !framed);
    const sections = [{ depth: 2, text: 'Install', id: 'install' }, ...headings];
    if (others.length) sections.push({ depth: 2, text: 'More examples', id: 'examples' });
    if (names) sections.push({ depth: 2, text: 'Reference', id: 'reference' });
    return shell({
      entry,
      site: place(entry.address),
      headings: sections,
      main: `${live(first)}
<h2 id="install">Install</h2>${install(known)}
${body}
${
  others.length
    ? `<h2 id="examples">More examples</h2>${others
        .map((state, i) => `<h3>${escaped(state.title)}</h3>${state.note ? `<p>${prose(state.note)}</p>` : ''}${live(state, `live-${i + 2}`)}<details class="source"><summary>Code</summary>${source(state)}</details>`)
        .join('')}`
    : ''
}
${
  names
    ? `<h2 id="reference">Reference</h2>
${reference('Attributes', 'ref-attributes', names.attributes ?? [])}
${reference('Slots', 'ref-slots', names.slots ?? [])}
${reference('Events', 'ref-events', names.events ?? [])}
${reference('Parts', 'ref-parts', names.cssParts ?? [], (part) => `data-vera-part="${part}"`)}
${reference('Set for you', 'ref-states', names.states ?? [])}
${reference('Functions', 'ref-functions', names.functions ?? [])}
${reference('Theme tokens', 'ref-tokens', names.cssProperties ?? [])}`
    : ''
}`,
    });
  },
};
};

/**
 * The site's first page as a whole file, with the head Vera CMS writes for the others.
 *
 * @param {{ entry: any, body: string, head: string, url: string, draw: (page: { entry: any, body: string }) => string }} page
 */
export const homePage = ({ entry, body, head, url, draw }) => {
  const [title, summary] = [entry.title, entry.data.summary].map(escaped);
  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<link rel="canonical" href="${escaped(url)}/">
<meta name="description" content="${summary}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${summary}">
<meta property="og:url" content="${escaped(url)}/">
<meta name="twitter:card" content="summary">
${head}
</head>
<body>
${draw({ entry, body })}
</body>
</html>
`;
};
