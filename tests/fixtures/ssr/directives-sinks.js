/** SSR fixture: `data-vd-text` and `data-vd-bind-*` on the elements whose text or value a browser runs or reads raw. */
import { init, html, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { wireDirectives, directives, interactions, expressions } from '@verajs/directives';

if (!globalThis._$ssr$) wire([renderer]);
wire([directives]);
wireDirectives([expressions, interactions]);

export default class DirectivesSinks extends HTMLElement {
  connectedCallback() {
    init({ host: this, shadow: 'open' }, () => () => html`
      <div data-vd-state="{ plain: 'ok', out: '</script></style></iframe><b id=out>x</b>', code: 'window.ran = 1', url: 'javascript:void(0)', nav: '0;url=https://example.com/', to: '#b', js: 'text/javascript', seen: 'a & b <i>', key: 'code' }">
        <p id="control" data-vd-text="plain"></p>
        <meta id="refresh" http-equiv="refresh" data-vd-bind-content="nav">
        <meta id="refresh-after" data-vd-bind-content="nav" HTTP-EQUIV="refresh">
        <meta id="policy" http-equiv="content-security-policy" data-vd-bind-content="nav">
        <meta id="description" name="description" data-vd-bind-content="plain">
        <p id="config" data-vd-bind-data-vd-text="key" data-vd-bind-data-id="key"></p>
        <script id="json" type="application/json" data-vd-text="out"></script>
        <style id="style" data-vd-text="out"></style>
        <script id="plain" data-vd-text="code"></script>
        <script id="typed" type="application/json" data-vd-bind-type="js" data-vd-text="code"></script>
        <noscript id="none" data-vd-text="seen"></noscript>
        <iframe id="frame" data-vd-text="out"></iframe>
        <svg><a id="link" xlink:href="#" data-vd-bind-xlink:href="url"><text>t</text></a>
        <a><set id="good" attributeName="href" data-vd-bind-to="to" data-vd-bind-lang="to"></set><set id="bad" attributeName="href" data-vd-bind-to="url"></set></a></svg>
      </div>`);
  }
}
customElements.define('directives-sinks', DirectivesSinks);
