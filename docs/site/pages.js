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
    const text = inner.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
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
    return `<div class="code"><button type="button" data-vera-copy-button data-copy-from="${id}">Copy</button><pre id="${id}" tabindex="0">${inner}</pre></div>`;
  });
};

/** The box `search.js` fills: with no text, the pages of the menu are not listed again. */
const search = `<vera-command-palette shortcut="mod+k" filter="none" empty-label="Nothing found"><dialog id="find" class="search" aria-label="Search the docs" closedby="any">
<input type="search" placeholder="Search the docs"><ul></ul><p data-vera-part="empty" hidden>Nothing found.</p></dialog></vera-command-palette>`;

/**
 * The shell every page shares.
 *
 * @param {{ entry: any, site: any, headings: any[], main: string }} page
 */
const shell = ({ entry, site, headings, main }) => {
  const title = entry.title ?? entry.address;
  return `<a class="skip" href="#main">Skip to the page</a>
<header class="top"><a class="brand" href="/docs">Vera</a><span>Docs</span><button class="find" type="button" commandfor="find" command="show-modal">Search <kbd>Ctrl K</kbd></button></header>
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
${search}`;
};

const live = (markup, name) => `<div class="demo" role="group" aria-label="${escaped(name)}">${markup}</div>`;

/** Rows of name and description; a kind of thing the component has none of is not shown. */
const reference = (title, id, rows, code = (name) => name) =>
  rows.length === 0
    ? ''
    : rows.every(({ description }) => !description)
      ? `<h3 id="${id}">${title}</h3><ul class="names">${rows.map(({ name }) => `<li><code>${escaped(code(name))}</code></li>`).join('')}</ul>`
      : `<h3 id="${id}">${title}</h3><div class="table" tabindex="0" role="region" aria-labelledby="${id}"><table><thead><tr><th scope="col">Name</th><th scope="col">What it does</th></tr></thead><tbody>${rows
        .map(({ name, description }) => `<tr><th scope="row"><code>${escaped(code(name))}</code></th><td>${prose(description ?? '')}</td></tr>`)
        .join('')}</tbody></table></div>`;

const install = (name) => `<vera-tabs>
<div slot="tabs"><button type="button" value="npm">npm</button><button type="button" value="page">No build step</button></div>
<section data-value="npm"><pre><code>${escaped(`npm install ${name} @verajs/core @verajs/renderer @verajs/styles`)}</code></pre>
<p>Then, once in your app:</p><pre><code>${escaped(
  `import { wire } from '@verajs/core';\nimport { renderer } from '@verajs/renderer';\nimport { styles } from '@verajs/styles';\nimport '${name}';\n\nwire([renderer, styles]);`,
)}</code></pre></section>
<section data-value="page" hidden><p>Name each module in the page's import map, then use the same imports.</p><pre><code>${escaped(
  `<script type="importmap">\n  {\n    "imports": {\n      "@verajs/core": "https://cdn.jsdelivr.net/npm/@verajs/core/dist/vera.min.js",\n      "@verajs/renderer": "https://cdn.jsdelivr.net/npm/@verajs/renderer/dist/vera-renderer.min.js",\n      "@verajs/styles": "https://cdn.jsdelivr.net/npm/@verajs/styles/dist/vera-styles.min.js",\n      "${name}": "https://cdn.jsdelivr.net/npm/${name}/dist/vera-${name.split('/')[1]}.min.js"\n    }\n  }\n</script>`,
)}</code></pre></section>
</vera-tabs>`;

/**
 * The templates, given what only the repository knows.
 *
 * @param {{ place: (address: string) => any, demos: Record<string, string>, component: (name: string) => any }} known
 */
export const componentsFor = ({ place, demos, component }) => ({
  docs: ({ entry, body: words }) => {
    const { body, headings } = withIds(words);
    return shell({ entry, site: place(entry.address), headings, main: `${entry.data.demo ? live(demos[entry.data.demo], `${entry.title}, running`) : ''}${body}` });
  },

  component: ({ entry, body: words }) => {
    const { body, headings } = withIds(words);
    const { name, states, element } = component(entry.data.package);
    const [first, ...others] = states.filter(({ framed }) => !framed);
    const sections = [{ depth: 2, text: 'Install', id: 'install' }, ...headings, { depth: 2, text: 'More examples', id: 'examples' }, { depth: 2, text: 'Reference', id: 'reference' }];
    return shell({
      entry,
      site: place(entry.address),
      headings: sections,
      main: `${live(first.markup, first.title)}
<h2 id="install">Install</h2>${install(name)}
${body}
<h2 id="examples">More examples</h2>
${others.map(({ title, markup }) => `<h3>${escaped(title)}</h3>${live(markup, title)}`).join('')}
<h2 id="reference">Reference</h2>
${reference('Attributes', 'ref-attributes', element.attributes ?? [])}
${reference('Slots', 'ref-slots', element.slots ?? [])}
${reference('Events', 'ref-events', element.events ?? [])}
${reference('Parts', 'ref-parts', element.cssParts ?? [], (part) => `data-vera-part="${part}"`)}
${reference('Theme tokens', 'ref-tokens', element.cssProperties ?? [])}`,
    });
  },
});
