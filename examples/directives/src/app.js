/**
 * The directives showcase: every shipped surface, live, each demo displaying the exact markup
 * that produced it — `<demo-block>` renders its children AND prints them, so the code beside a
 * demo structurally cannot drift from the demo.
 *
 * The page is buildless on the PRODUCTION bundles, which makes it a live proof of substrate
 * adoption: `@verajs/directives` bakes its own copy of core's store machinery, `wire()` stamps
 * the page's real core, and the `<mirror-count>` component on the State page subscribes to a
 * DIRECTIVE's store through ordinary component hooks — one registry, two paradigms.
 */
import { wire, html, init, effect } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { initRouter, setBasePath, router } from '@verajs/router';
import { directiveLoader } from '@verajs/autoloader';
import {
  wireDirectives, directives, interactions, expressions, sensors,
  rejections, describeDirectives, settled, stateOf,
} from '@verajs/directives';

setBasePath('/examples/directives');
/** `wire([renderer, router])` is the whole wiring — the router renders through whatever is on
 *  core's `'render'` insert, so `setRouterRenderer` is only for a router used WITHOUT core. */
wire([renderer, router, directives, directiveLoader(import.meta.url, '../directives')]);
wireDirectives([
  expressions,
  interactions,
  sensors,
]);

/* ────────────────────────────────────────────────────────────────────────────
 * <demo-block caption="…">: the honesty device. Children are the demo; their
 * serialized form is the displayed source. One origin, two renderings.
 * ──────────────────────────────────────────────────────────────────────────── */
/**
 * **Serialization adds one escape a reader should never see.**
 *
 * `innerHTML` round-trips an attribute value through the HTML serializer, and every real engine —
 * Chromium, Firefox and WebKit alike — writes `>` as `&gt;` there. So `data-vd-show="taps >= 5"`
 * was displayed as `taps &gt;= 5`: the demo above it worked, and the code beneath it showed a
 * reader an entity they never typed and would not type.
 *
 * Only `>` is undone, and the precision matters. A bare `>` is valid in both attribute values and
 * text, so decoding it leaves markup that still parses if copied. `&quot;` inside a
 * double-quoted attribute, `&lt;` in text and `&amp;` anywhere are all load-bearing — decoding
 * those (the one-line "just unescape everything" fix) turns `value="quote &quot;here&quot;"` into
 * `value="quote "here""`, which is markup a reader cannot paste back.
 *
 * jsdom does NOT escape it, so no fake-DOM test could have found this. It took a real engine.
 */
const readable = (text) => text.replace(/&gt;/g, '>');

const dedent = (text) => {
  const lines = text.replace(/^\n+/, '').replace(/\s+$/, '').split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)[0].length);
  const cut = Math.min(...indents, 99);
  return lines.map((l) => l.slice(cut)).join('\n');
};

customElements.define('demo-block', class extends HTMLElement {
  connectedCallback() {
    if (this.dataset.built) return;
    this.dataset.built = '1';
    const source = readable(dedent(this.innerHTML));
    const make = (tag) => this.ownerDocument.createElement(tag);
    const live = make('div');
    live.className = 'demo-live';
    while (this.firstChild) live.append(this.firstChild);
    const caption = make('div');
    caption.className = 'demo-caption';
    caption.textContent = this.getAttribute('caption') ?? '';
    const details = make('details');
    const summary = make('summary');
    summary.textContent = 'the markup that built this';
    const pre = make('pre');
    const code = make('code');
    code.textContent = source;
    pre.append(code);
    details.append(summary, pre);
    this.append(caption, live, details);
  }
});

/**
 * `<attr-mirror for="#id" attrs="disabled aria-expanded">` — what the DOM actually holds.
 *
 * `bind-*` is the one family whose whole lesson is INVISIBLE: an attribute removed, an attribute
 * present-and-empty, and a value stringified all look identical on screen. The demo showed four
 * controls and asked a reader to take the caption's word for it. This prints the live truth beside
 * them, so "false removes it" and "true is present-empty" are things you watch happen.
 *
 * `value` is read as a PROPERTY, deliberately: that is what `bind-value` writes, and the attribute
 * would go on saying whatever the markup said — which is the distinction worth showing.
 */
customElements.define('attr-mirror', class extends HTMLElement {
  connectedCallback() {
    /** `ownerDocument`, not `document`: a component rendered into another window (a pop-out
     *  editor preview, a printed frame) has a different document, and `document` would silently
     *  resolve against the wrong one — or nothing at all. */
    const target = this.ownerDocument.querySelector(this.getAttribute('for'));
    const names = (this.getAttribute('attrs') ?? '').split(/\s+/).filter(Boolean);
    if (!target) return;
    this.className = 'mirror';
    const render = () => {
      this.innerHTML = names.map((name) => {
        if (name === 'value') return `<b>value</b> <span>(property) "${target.value}"</span>`;
        if (!target.hasAttribute(name)) return `<b>${name}</b> <span class="absent">absent</span>`;
        const raw = target.getAttribute(name);
        return `<b>${name}</b> <span>${raw === '' ? '"" (present, empty)' : `"${raw}"`}</span>`;
      }).join(' · ');
    };
    render();
    this._stop = new MutationObserver(render);
    this._stop.observe(target, { attributes: true, attributeFilter: names });
    /** A property write fires no mutation record, so the live value needs its own signal. */
    this._tick = setInterval(render, 200);
  }
  disconnectedCallback() { this._stop?.disconnect(); clearInterval(this._tick); }
});

/* A vera component subscribing to a DIRECTIVE's store — the adoption interop, live. */
customElements.define('mirror-count', class extends HTMLElement {
  connectedCallback() {
    init(this);
    const carrier = this.closest('[data-vd-state]');
    effect(() => {
      const store = carrier && stateOf(carrier);
      this.textContent = store ? `the component reads ${store.n} through core's hooks` : '…';
    });
  }
});

/* The live vocabulary, straight from describeDirectives() — the GUI story. */
customElements.define('vocab-table', class extends HTMLElement {
  connectedCallback() {
    const rows = describeDirectives()
      .filter((d) => d.summary)
      .map((d) => `<tr><td><code>data-vd-${d.name}</code></td><td>${d.value}</td><td>${d.summary}</td></tr>`)
      .join('');
    this.innerHTML = `<table class="vocab"><thead><tr><th>directive</th><th>value</th><th>does</th></tr></thead><tbody>${rows}</tbody></table>`;
  }
});

/* Every refusal on the page, polled — what a GUI renders instead of a console. */
customElements.define('rejections-panel', class extends HTMLElement {
  connectedCallback() {
    /** Rebuild ONLY when the count moves — the interval is a poll, not a render loop. The
     *  unconditional innerHTML write repainted an unchanged list every 800ms, which read as a
     *  flash and destroyed any text selection the reader had made in it. */
    let shown = -1;
    const render = () => {
      const all = rejections();
      if (all.length === shown) return;
      shown = all.length;
      const rows = all.slice(-14).map((r) =>
        `<li><code>${r.code}</code> ${r.message ? `— ${r.message}` : ''}</li>`).join('');
      this.innerHTML = `<p>${all.length} refusal(s) recorded on this page so far. The engine never throws at markup — it explains:</p><ul class="rejections">${rows}</ul>`;
    };
    render();
    this._timer = setInterval(render, 800);
  }
  disconnectedCallback() { clearInterval(this._timer); }
});

/* Insert/remove churn: the engine activates and tears down whatever appears. */
customElements.define('churn-lab', class extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<button>insert a fully-armed row</button> <button disabled>remove last</button><div></div>`;
    const [addButton, removeButton] = this.querySelectorAll('button');
    const zone = this.querySelector('div');
    addButton.onclick = () => {
      const row = this.ownerDocument.createElement('div');
      row.className = 'card';
      row.innerHTML = `<span data-vd-state="{ n: 0 }">
        <button data-vd-on-click="{ n: n + 1 }">+1</button>
        <b data-vd-text="n"></b> <i data-vd-show="n > 4">— that's plenty</i></span>`;
      zone.append(row);
      removeButton.disabled = false;
    };
    removeButton.onclick = () => {
      zone.lastElementChild?.remove();
      removeButton.disabled = !zone.children.length;
    };
  }
});

/* ──────────────────────────────────────────────────────────────────────────── */

/**
 * Static section text as a real template: the strings array is built once per
 * section and cached, because TEMPLATE IDENTITY IS THE STRINGS ARRAY — a fresh
 * array per render would rebuild the section's DOM on every navigation.
 */
const SECTION_TEMPLATES = new Map();
const section = (text) => {
  let template = SECTION_TEMPLATES.get(text);
  if (!template) {
    template = Object.assign([text], { raw: [text] });
    SECTION_TEMPLATES.set(text, template);
  }
  return html(template);
};

const page = (title, lede, body) => html`
  <h1>${title}</h1>
  <p class="lede">${lede}</p>
  ${section(body)}
`;

const HOME = `
  <h2>What this page is</h2>
  <p>Every directive this system ships, live, organized by purpose — and every demo carries
  <em>the markup that built it</em>, rendered from the same nodes so it cannot lie. No build step:
  the import map points at the production bundles, exactly as a CDN page would.</p>
  <demo-block caption="The entire wiring of this page — nothing else is set up anywhere.">
    <pre><code>import { wire, effect } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { router } from '@verajs/router';
import {
  wireDirectives, directives, interactions, expressions, sensors,
} from '@verajs/directives';

wire([renderer, router, directives, directiveLoader(import.meta.url, '../directives')]);
wireDirectives([
  expressions,
  interactions,
  sensors,
]);</code></pre>
  </demo-block>
  <demo-block caption="Proof of life: state, an expression, a click — the page's hello world.">
    <div data-vd-state="{ taps: 0 }">
      <button data-vd-on-click="{ taps: taps + 1 }">tap</button>
      <span class="pill" data-vd-text="taps"></span>
      <span data-vd-show="taps >= 5">— you may stop now</span>
    </div>
  </demo-block>
  <h2>The live vocabulary</h2>
  <p>Read from <code>describeDirectives()</code> at load — the same introspection a GUI builds
  its panels from. Wire another pack and this table grows by itself.</p>
  <vocab-table></vocab-table>
`;

const STATE = `
  <h2>data-vd-state — the nouns</h2>
  <demo-block caption="A carrier owns keys; descendants read the NEAREST owner. Initials are expressions evaluated in declaration order.">
    <div data-vd-state="{ base: 4, double: base * 2 }">
      <p>base <b data-vd-text="base"></b>, and double was seeded from it:
      <b data-vd-text="double"></b></p>
      <div data-vd-state="{ base: 100 }" class="card">
        an inner carrier shadows <code>base</code>: <b data-vd-text="base"></b> —
        while <code>double</code> still resolves upward: <b data-vd-text="double"></b>
      </div>
    </div>
  </demo-block>
  <demo-block caption="@key is the page-global store — two islands, no shared ancestor, one number.">
    <div class="card" data-vd-state="{ _island: 1 }">
      island one <button data-vd-on-click="{ @tally: (@tally ? @tally : 0) + 1 }">+1</button>
    </div>
    <div class="card" data-vd-state="{ _island: 2 }">
      island two sees <b data-vd-text="@tally ? @tally : 0"></b>
    </div>
  </demo-block>
  <h2>Reflections — text, show, class, style</h2>
  <demo-block caption="One write, four surfaces. show toggles [hidden]; a null style value removes the property.">
    <div data-vd-state="{ open: false, qty: 3, price: 40 }">
      <button data-vd-on-click="{ open: !open }">toggle</button>
      <nav data-vd-show="open" data-vd-class="{ is-open: open }">now you see me</nav>
      <p data-vd-class="{ bulk: qty * price > 100 }">
        order total <b data-vd-text="qty * price"></b>
        <button data-vd-on-click="{ qty: qty + 1 }">more</button>
      </p>
      <p data-vd-style="{ opacity: open ? 1 : 0.35, color: open ? 'seagreen' : null }">styled by state</p>
    </div>
  </demo-block>
  <h2>bind-* — attributes and live form properties</h2>
  <demo-block caption="Watch the mirrors, not the buttons. false/null REMOVES the attribute; true leaves it present and empty; aria-* stringifies to the words true/false; value writes the live PROPERTY, so typing in the field and writing from state both land in the same place. href is refused outright — see Diagnostics.">
    <div data-vd-state="{ open: false, note: 'state wrote this' }">
      <p><button data-vd-on-click="{ open: !open }">toggle — open is <b data-vd-text="open"></b></button></p>

      <p><button id="bind-btn" data-vd-bind-disabled="!open" data-vd-bind-aria-expanded="open">
        clickable only while open is true
      </button></p>
      <attr-mirror for="#bind-btn" attrs="disabled aria-expanded"></attr-mirror>

      <p><label>bound field <input id="bind-input" data-vd-bind-value="note" size="24" /></label>
        <button data-vd-on-click="{ note: 'state wrote this' }">write it from state</button></p>
      <attr-mirror for="#bind-input" attrs="value"></attr-mirror>
    </div>
  </demo-block>
  <h2>Components and directives share one world</h2>
  <demo-block caption="A vera COMPONENT subscribing to a DIRECTIVE's store via core's hooks — substrate adoption, live, on the production bundles.">
    <div data-vd-state="{ n: 10 }">
      <button data-vd-on-click="{ n: n - 1 }">−</button>
      <b data-vd-text="n"></b>
      <button data-vd-on-click="{ n: n + 1 }">+</button>
      <p><mirror-count></mirror-count></p>
    </div>
  </demo-block>
  <h2>Churn is free</h2>
  <demo-block caption="Markup inserted at ANY time activates fully; removal tears down completely. The buttons below are plain JS doing innerHTML — the engine does the rest.">
    <churn-lab></churn-lab>
  </demo-block>
`;

const EVENTS = `
  <h2>The on-* family — one delegated listener per type, page-wide</h2>
  <demo-block caption="A handler is a braced assignments object, re-read at dispatch — swapped-in markup works from its first event.">
    <div data-vd-state="{ n: 0 }">
      <button data-vd-on-click="{ n: n + 1 }">click</button>
      <button data-vd-on-dblclick="{ n: n + 10 }">double-click</button>
      <span class="pill" data-vd-text="n"></span>
    </div>
  </demo-block>
  <demo-block caption="Key guards: -enter fires only on Enter; the bare form fires on everything. Try both keys in each field.">
    <div data-vd-state="{ sent: 0, keys: 0 }">
      <input placeholder="Enter counts here" data-vd-on-keydown-enter="{ sent: sent + 1 }" />
      <input placeholder="every key counts here" data-vd-on-keydown="{ keys: keys + 1 }" />
      <p>enters <b data-vd-text="sent"></b> · keys <b data-vd-text="keys"></b></p>
    </div>
  </demo-block>
  <demo-block caption="outside-click lives on the CONTAINER (composedPath decides in/out); escape listens on the document.">
    <div data-vd-state="{ open: false }">
      <button data-vd-on-click="{ open: true }">open the panel</button>
      <nav class="card" data-vd-show="open" data-vd-on-outside-click="{ open: false }">
        click anywhere OUTSIDE me — or press
        <span data-vd-on-escape="{ open: false }">Escape</span> — to close
      </nav>
    </div>
  </demo-block>
  <demo-block caption="Window and document targets, with the same key grammar. Scroll this page a little.">
    <div data-vd-state="{ scrolls: 0, spaces: 0 }">
      <p data-vd-on-window-scroll="{ scrolls: scrolls + 1 }">
        window scrolls seen: <b data-vd-text="scrolls"></b>
      </p>
      <p data-vd-on-document-keydown-space="{ spaces: spaces + 1 }">
        spacebar presses anywhere: <b data-vd-text="spaces"></b>
      </p>
    </div>
  </demo-block>
  <demo-block caption="init runs AT ACTIVATION — deterministic whether the pack loaded early or late. Route back and forth: it re-runs per activation, and the @ store remembers.">
    <p data-vd-init="{ @visits: (@visits ? @visits : 0) + 1 }">
      this paragraph has been activated <b data-vd-text="@visits ? @visits : 0"></b> time(s)
    </p>
  </demo-block>
  <demo-block caption="submit prevents by default; submit-native is the day-one opt-out.">
    <div data-vd-state="{ guarded: 0 }">
      <form data-vd-on-submit="{ guarded: guarded + 1 }">
        <button>submit (stays on the page)</button>
        <span class="pill" data-vd-text="guarded"></span>
      </form>
    </div>
  </demo-block>
  <h2>$ — what the event carries</h2>
  <demo-block caption="Trigger variables are declared per event base and return PRIMITIVES, never the event: native properties live on prototypes, so handing the object over would expose the whole DOM API to attribute text. An unknown $name refuses the WHOLE handler rather than quietly writing undefined.">
    <div data-vd-state="{ q: '', px: 0, py: 0, key: '' }">
      <label>type here <input data-vd-on-input="{ q: $value }" size="22" /></label>
      <p>captured: <b data-vd-text="q"></b></p>
      <div class="card" data-vd-on-pointermove="{ px: $x, py: $y }">
        move the pointer over me — <b data-vd-text="px"></b> × <b data-vd-text="py"></b>
      </div>
      <p><label>press a key <input data-vd-on-keydown="{ key: $key }" size="10" /></label>
        last key <b data-vd-text="key"></b></p>
    </div>
  </demo-block>
  <p class="lede">One-way by design: <code>$value</code> CAPTURES what the event carried. If
  anything else can write that key — a shared link, a fetch, another component — reach for
  <code>data-vd-sync</code>, which binds both directions.</p>
`;

const EXPRESSIONS = `
  <h2>The expression tier — CSP-safe, deterministic, calm</h2>
  <demo-block caption="No eval, no Function — a thunk compiler with strict equality and JS truthiness.">
    <div data-vd-state="{ a: 7, b: 3, name: 'vera' }">
      <p>arithmetic: <b data-vd-text="a * b + 1"></b> · ternary:
      <b data-vd-text="a > b ? 'a wins' : 'b wins'"></b></p>
      <p>strings: <b data-vd-text="upper(name)"></b> has <b data-vd-text="len(name)"></b> letters</p>
      <p>PURE functions only — <code>round</code>, <code>abs</code>, <code>min</code>,
      <code>max</code>, <code>floor</code>, <code>ceil</code>, <code>len</code>,
      <code>upper</code>, <code>lower</code>: <b data-vd-text="round(a / b)"></b></p>
    </div>
  </demo-block>
  <demo-block caption="CALM MATH: undefined, NaN and division never throw a page. Absence is falsy; !missing is the absence idiom.">
    <div data-vd-state="{ x: 0 }">
      <p>1 / x where x is 0: <b data-vd-text="1 / x"></b> — rendered, not thrown</p>
      <p>an unknown key reads as undefined: <b data-vd-text="ghost"></b>
      <span data-vd-show="!ghost">(and !ghost is how you ask "is it absent")</span></p>
    </div>
  </demo-block>
  <demo-block caption="Comparisons drive everything — the tier upgrades every value class on the page.">
    <div data-vd-state="{ score: 45 }">
      <input type="range" min="0" max="100" data-vd-sync="score" />
      <b data-vd-text="score"></b>
      <p data-vd-class="{ bulk: score >= 80 }"
         data-vd-text="score >= 80 ? 'critical' : score >= 50 ? 'warm' : 'calm'"></p>
    </div>
  </demo-block>
  <p class="lede">Strictness is a feature: <code>==</code> is strict here, and writing
  <code>===</code> is refused with a teaching message — see it live on the Diagnostics page.</p>
`;

const WIDGETS = `
  <h2>Forms that remember — sync and persist</h2>
  <demo-block caption="sync is control-aware two-way binding; persist survives a reload (try one). The literal names the KEY — it is never evaluated.">
    <div data-vd-state="{ draft: 'type, reload, still here', fruit: 'plum', loud: false }"
         data-vd-persist="draft">
      <input size="28" data-vd-sync="draft" />
      <p>echo: <i data-vd-text="draft"></i></p>
      <select data-vd-sync="fruit">
        <option>plum</option><option>fig</option><option>yuzu</option>
      </select>
      <label><input type="checkbox" data-vd-sync="loud" /> loud</label>
      <b data-vd-text="loud ? upper(fruit) : fruit"></b>
    </div>
  </demo-block>
  <h2>Focus, as a policy</h2>
  <demo-block caption="focus-on moves focus when its expression turns true; focus-trap cycles Tab inside; focus-return sends it back on teardown.">
    <div data-vd-state="{ open: false }">
      <button data-vd-focus-return data-vd-on-click="{ open: true }">open the dialog</button>
      <div class="modal" data-vd-show="open">
        <div data-vd-focus-trap>
          <h3>Tab is trapped in here</h3>
          <input placeholder="first" data-vd-focus-on="open" />
          <input placeholder="second" />
          <button data-vd-on-click="{ open: false }">close (focus returns to the opener)</button>
        </div>
      </div>
    </div>
  </demo-block>
  <h2>The document as a surface</h2>
  <demo-block caption="doc-class writes classes on <html> (this page's blur-the-world rule is CSS on html.has-modal); scroll-lock is ref-counted across every locker.">
    <div data-vd-state="{ frozen: false }">
      <label><input type="checkbox" data-vd-sync="frozen" /> freeze page scroll + blur the world</label>
      <i data-vd-doc-class="{ has-modal: frozen }" data-vd-scroll-lock="frozen"></i>
    </div>
  </demo-block>
  <h2>Small utilities that earn their bytes</h2>
  <demo-block caption="copy takes its value (or the element's text) to the clipboard; scroll-to smooth-scrolls to a selector; every runs assignments on intervals — keys are the milliseconds.">
    <div data-vd-state="{ beats: 0, copied: false }">
      <button data-vd-copy="npm i @verajs/directives" data-vd-on-click="{ copied: true }">copy the install line</button>
      <span class="toast" data-vd-show="copied" data-vd-every="{ 1600: { copied: false } }">copied ✓</span>
      <button data-vd-scroll-to="header">back to the top</button>
      <p data-vd-every="{ 1000: { beats: beats + 1 } }">
        alive for <b data-vd-text="beats"></b>s on this visit
      </p>
    </div>
  </demo-block>
`;

const FUN = `
  <h2>Recipes nobody had to build a feature for</h2>
  <demo-block caption="THE THEME LAB — doc-class + sync + persist: a dark mode in three attributes, remembered across reloads. (This whole page obeys it.)">
    <div data-vd-state="{ dark: false }" data-vd-persist="dark">
      <label><input type="checkbox" data-vd-sync="dark" /> night mode</label>
      <i data-vd-doc-class="{ night: dark }"></i>
    </div>
  </demo-block>
  <demo-block caption="DISCO — every + class cycling through a palette. State machines by arithmetic: step wraps with calm math.">
    <div data-vd-state="{ step: 0, on: false }">
      <label><input type="checkbox" data-vd-sync="on" /> disco</label>
      <span data-vd-show="on" data-vd-every="{ 350: { step: (step + 1) - floor((step + 1) / 4) * 4 } }"></span>
      <div class="hero-box"
           data-vd-style="{ background: step == 0 ? '#6246ea' : step == 1 ? '#e63946' : step == 2 ? '#0a7d4f' : '#ff8e6e' }"
           data-vd-text="on ? '♪' : 'off'"></div>
    </div>
  </demo-block>
  <demo-block caption="ARROW HERO — window-level keyed events lighting a row; Escape resets. Press ↑ ↓ ← → anywhere.">
    <div class="konami-row" data-vd-state="{ u: 0, d: 0, l: 0, r: 0 }"
         data-vd-on-window-keydown-arrow-up="{ u: u + 1 }"
         data-vd-on-window-keydown-arrow-down="{ d: d + 1 }"
         data-vd-on-window-keydown-arrow-left="{ l: l + 1 }"
         data-vd-on-window-keydown-arrow-right="{ r: r + 1 }"
         data-vd-on-escape="{ u: 0, d: 0, l: 0, r: 0 }">
      <span data-vd-class="{ hit: u }">↑</span>
      <span data-vd-class="{ hit: d }">↓</span>
      <span data-vd-class="{ hit: l }">←</span>
      <span data-vd-class="{ hit: r }">→</span>
      <b data-vd-show="u > 0 ? d > 0 ? l > 0 ? r > 0 : false : false : false">— full compass! (Esc resets)</b>
    </div>
  </demo-block>
  <demo-block caption="LOADED ON DEMAND — data-vd-sparkle was NOT in this page's JavaScript. The engine asked the 'loader' chain, the autoloader fetched directives/sparkle.js by convention, the module wired itself, and this button activated late. Watch the network tab.">
    <button data-vd-sparkle>click me — my directive arrived over the network</button>
  </demo-block>
  <demo-block caption="THE HONESTY MIRROR — this very block: demo-block renders its children and prints them. The code below built the box above, byte for byte.">
    <div data-vd-state="{ meta: true }">
      <p data-vd-show="meta">you are reading a demo of the thing displaying this demo</p>
    </div>
  </demo-block>
`;

const DIAGNOSTICS = `
  <h2>Refusals are the interface</h2>
  <p class="lede">Nothing on this page throws at markup. Every mistake below is DELIBERATE, alive
  right now, and explained in the registry — the channel a GUI reads. The panel updates as you
  create refusals elsewhere (try the sequence canvas, or write junk in an attribute via devtools).</p>
  <demo-block caption="A gallery of intentional mistakes, each earning a sentence, none taking the page down.">
    <div data-vd-state="{ n: 1 }">
      <p data-vd-nope="x">an unknown directive</p>
      <p data-vd-show="{ broken">a value that cannot parse</p>
      <p data-vd-text="n === 1 ? 'x' : 'y'">=== gets the teaching refusal (== is already strict)</p>
      <a data-vd-bind-href="'javascript:alert(1)'">bind-href is refused wholesale — templates own URLs</a>
    </div>
  </demo-block>
  <rejections-panel></rejections-panel>
`;

customElements.define('app-shell', class extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <header>
        <nav>
          <a route href="/">Overview</a>
          <a route href="/state">State &amp; binding</a>
          <a route href="/events">Events</a>
          <a route href="/expressions">Expressions</a>
          <a route href="/widgets">Widgets</a>
          <a route href="/fun">Fun</a>
          <a route href="/diagnostics">Diagnostics</a>
          <a href="flip-lab.html">Flip lab ↗</a>
          <a href="swap-lab.html">Swap lab ↗</a>
          <a href="stream-lab.html">Stream lab ↗</a>
        </nav>
      </header>
      <main view="main"></main>`;

    const appRouter = initRouter(this, { view: 'main' });
    appRouter.addRoutes([
      /** Static hosts (and the example sweep) open .../index.html — same page, canonical URL. */
      { path: '/index.html', redirect: '/' },
      { path: '/', title: 'VeraJS directives', component: () => page('Every directive, live', 'One engine, three vocabularies, no build step — and every demo shows the markup that made it.', HOME) },
      { path: '/state', title: 'State — vera directives', component: () => page('State, reflections, binding', 'The nouns: data-vd-state seeds context; reads resolve to the nearest owner; @keys are page-global.', STATE) },
      { path: '/events', title: 'Events — vera directives', component: () => page('The on-* family', 'One delegated listener per event type for the whole page — zero per-element listeners, and swapped-in markup just works.', EVENTS) },
      { path: '/expressions', title: 'Expressions — vera directives', component: () => page('The expression tier', 'Optional, additive, CSP-safe. Wire it and every value class on the page learns arithmetic.', EXPRESSIONS) },
      { path: '/widgets', title: 'Widgets — vera directives', component: () => page('Forms, focus, and the document', 'The behaviors that make pages feel finished — each one attribute.', WIDGETS) },
      { path: '/fun', title: 'Fun — vera directives', component: () => page('The fun ones', 'Nothing on this page needed a feature — every toy is the same small grammar, composed.', FUN) },
      { path: '/diagnostics', title: 'Diagnostics — vera directives', component: () => page('Diagnostics', 'The refusal philosophy, live: every mistake is a sentence in a registry, and the page never breaks.', DIAGNOSTICS) },
      { path: '/*rest', title: 'Lost — vera directives', component: (params) => html`<h1>Nothing at /${params.rest}</h1><p><a route href="/">Back to the overview.</a></p>` },
    ]);
  }
});

/** Quietly prove settled() to anyone reading the console. */
await settled();
console.log('[demo] first activation settled —', rejections().length, 'deliberate refusal(s) so far');
