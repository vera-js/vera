/**
 * The SSR shim, against a real DOM, operation by operation.
 *
 * `CLAUDE.md` names exactly one instrument for this file: *"audit it by differential test, never by
 * reading it. Run the same operation against the shim and against jsdom and compare the answers."*
 * The reason is that the shim's code is individually reasonable and only **collectively** wrong, and
 * the bug class it produces is the worst this package has -- the server and the client disagree about
 * something neither of them renders, so nothing fails until a hydration mismatch appears somewhere
 * else entirely.
 *
 * `ssr-dom-surface` asks whether a member exists and writes through. That is a different question
 * from whether it gives the **same answer** a browser gives, and being the lenient one server-side
 * only moves the failure to the client with the context stripped off.
 *
 * ## Why this exists as a standing test rather than a probe
 *
 * `packages/ssr/src/vera/nodes.ts` was modified 29 times during the 2026-08-26 audit, more than any
 * other file in the repository. Each change was verified on its own; nothing checked what they did
 * together. A matrix is the cheap way to keep asking.
 *
 * ## jsdom's standing here
 *
 * `CLAUDE.md` warns that jsdom is the regression net and never the oracle for *"anything the platform
 * decides"* -- notably `setAttribute` name validation, which this deliberately does not test, since
 * `tests/browser/spread-names.test.js` records the engines' real rule. What is compared here is
 * ordinary reflection and mutation, where jsdom and the engines agree and a divergence means the shim
 * is wrong. A difference the README lists as out of scope would need excluding; none of these are, and
 * there is no allowlist, which is the point.
 */
import { test } from 'node:test';
import { isOneDeclaration } from './css-one-declaration.mjs';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

/** Captured before the shim installs its globals, which is the whole reason for the order here. */
const real = new JSDOM('<!doctype html><body></body>').window.document;
await import('@verajs/ssr');
const shim = globalThis.document;

const OPS = [
  ['setAttribute/getAttribute', "el.setAttribute('data-a','1'); return el.getAttribute('data-a');"],
  /** `[PutForwards=cssText]`: assignment writes through — found refusing a `.style` component-prop delivery. */
  ['style assignment', "el.style = 'color: red'; return el.getAttribute('style');"],
  /** `[LegacyNullToEmptyString]` rides the same IDL attribute. */
  ['style null assignment', "el.style = 'color: red'; el.style = null; return JSON.stringify(el.getAttribute('style'));"],
  /**
   * A value a browser refuses whole sets nothing (2026-12-06): stored unchecked, a `;` in a value became a second
   * declaration on the server only, a fetching `url()` among them. Each row keeps the property set before it.
   */
  ['style setProperty: a second declaration in the value', "el.style.setProperty('color','blue'); el.style.setProperty('color','red; background-image: url(https://x.test/a)'); return JSON.stringify(el.getAttribute('style'));"],
  ['style property: a second declaration in the value', "el.style.color = 'blue'; el.style.color = 'red; background-image: url(https://x.test/a)'; return JSON.stringify(el.getAttribute('style'));"],
  ['style setProperty: a priority in the value', "el.style.setProperty('color','blue'); el.style.setProperty('color','red !important'); return JSON.stringify([el.getAttribute('style'), el.style.getPropertyPriority('color')]);"],
  ['style setProperty: a brace in the value', "el.style.setProperty('color','blue'); el.style.setProperty('color','red}'); return JSON.stringify(el.getAttribute('style'));"],
  /**
   * A priority that is neither empty nor `important` is not here: jsdom (cssstyle 4.1.0) writes the value under it, where
   * CSSOM sets nothing, so only an engine can judge it (tests/browser/ssr-element-names.test.js, STYLE_PRIORITIES).
   */
  ['style setProperty: a declaration in the name', "el.style.setProperty('color','blue'); el.style.setProperty('color: red; background-image','url(https://x.test/a)'); return JSON.stringify(el.getAttribute('style'));"],
  /** CONTROL: a custom property and a vendor-prefixed one are names, and stand. */
  ['style setProperty: custom and vendor names stand', "el.style.setProperty('--gap','2px'); el.style.setProperty('-webkit-line-clamp','2'); return JSON.stringify([el.style.getPropertyValue('--gap'), el.style.getPropertyValue('-webkit-line-clamp')]);"],
  /** CONTROL: a `;` inside quotes is part of the value, and stands. */
  ['style setProperty: a quoted semicolon stands', "el.style.setProperty('content','\"a;b\"'); return JSON.stringify(el.style.getPropertyValue('content'));"],
  /**
   * **A method takes the CSS name as written; a property access is camel-cased** (2026-12-09). The shim dashed both, so
   * `setProperty('backgroundColor')` set `background-color` on the server, where the client sets nothing, and
   * `removeProperty('backgroundColor')` removed it. The row reads the dashed property, not the attribute: a camelCase
   * name folds to `backgroundcolor`, which this DOM writes as it writes any unknown name (it holds no property list),
   * and a browser parsing that served declaration drops it. Upper-case names are the browser layer's (jsdom lower-cases
   * a method's name in `setProperty` only, against CSSOM): `tests/browser/ssr-element-names.test.js`, STYLE_NAMES.
   */
  ['style methods: a camelCase name sets and removes nothing dashed', "el.style.setProperty('color','blue'); el.style.setProperty('backgroundColor','red'); const set = el.style.getPropertyValue('background-color'); el.style.setProperty('background-color','green'); el.style.removeProperty('backgroundColor'); return JSON.stringify([set, el.style.getPropertyValue('background-color'), el.style.backgroundColor, el.style.color]);"],
  ['style property access stays camel-cased', "el.style.backgroundColor = 'red'; el.style.borderTopWidth = '2px'; const read = [el.style.backgroundColor, el.style['background-color']]; el.style.backgroundColor = ''; return JSON.stringify([read, el.getAttribute('style')]);"],
  ['getAttribute missing', "return el.getAttribute('nope');"],
  ['hasAttribute', "el.setAttribute('x','');  return [el.hasAttribute('x'), el.hasAttribute('y')].join(',');"],
  ['removeAttribute', "el.setAttribute('x','1'); el.removeAttribute('x'); return String(el.getAttribute('x'));"],
  ['toggleAttribute on', "return String(el.toggleAttribute('hidden')) + ':' + el.getAttribute('hidden');"],
  ['toggleAttribute off', "el.toggleAttribute('hidden'); return String(el.toggleAttribute('hidden')) + ':' + String(el.getAttribute('hidden'));"],
  ['toggleAttribute force', "return String(el.toggleAttribute('hidden', false)) + ':' + String(el.hasAttribute('hidden'));"],
  ['attribute case', "el.setAttribute('DaTa-B','1'); return el.getAttribute('data-b') + '|' + el.getAttribute('DaTa-B');"],
  ['numeric value', "el.setAttribute('x', 5); return JSON.stringify(el.getAttribute('x'));"],
  ['null value', "el.setAttribute('x', null); return JSON.stringify(el.getAttribute('x'));"],
  ['undefined value', "el.setAttribute('x', undefined); return JSON.stringify(el.getAttribute('x'));"],
  ['attributes length', "el.setAttribute('a','1'); el.setAttribute('b','2'); return String(el.attributes.length);"],
  ['attributes item', "el.setAttribute('a','1'); return el.attributes[0].name + '=' + el.attributes[0].value;"],
  ['getAttributeNames', "el.setAttribute('b','1'); el.setAttribute('a','2'); return el.getAttributeNames().join(',');"],
  ['className get', "el.setAttribute('class','a b'); return el.className;"],
  ['className set', "el.className = 'x y'; return el.getAttribute('class');"],
  ['classList add', "el.classList.add('a','b'); return el.getAttribute('class');"],
  ['classList add dup', "el.classList.add('a'); el.classList.add('a'); return el.getAttribute('class');"],
  ['classList remove', "el.className='a b c'; el.classList.remove('b'); return el.getAttribute('class');"],
  ['classList toggle', "el.className='a'; return String(el.classList.toggle('a')) + ':' + el.getAttribute('class');"],
  ['classList contains', "el.className='a b'; return String(el.classList.contains('b'));"],
  ['classList length', "el.className='  a   b  '; return String(el.classList.length);"],
  ['classList value', "el.className='  a   b  '; return el.classList.value;"],
  ['id reflect', "el.id = 'q'; return el.getAttribute('id') + '|' + el.id;"],
  ['id from attribute', "el.setAttribute('id','r'); return el.id;"],
  ['localName/tagName', "return el.localName + '|' + el.tagName;"],
  ['dataset set', "el.dataset.fooBar = '1'; return el.getAttribute('data-foo-bar');"],
  ['dataset get', "el.setAttribute('data-foo-bar','2'); return String(el.dataset.fooBar);"],
  ['dataset delete', "el.dataset.x='1'; delete el.dataset.x; return String(el.getAttribute('data-x'));"],
  ['textContent', "el.textContent = 'a<b>&'; return el.textContent;"],
  ['children count', "el.innerHTML = '<p>1</p>text<p>2</p>'; return String(el.children.length) + ':' + String(el.childNodes.length);"],
  ['firstElementChild', "el.innerHTML = 'x<p>1</p>'; return String(el.firstElementChild && el.firstElementChild.localName);"],
  ['matches', "el.className='a'; return String(el.matches('.a')) + ':' + String(el.matches('.b'));"],
  ['hidden property', "el.hidden = true; return String(el.getAttribute('hidden')) + '|' + String(el.hidden);"],
  ['title property', "el.title = 'T'; return el.getAttribute('title') + '|' + el.title;"],
  ['tabIndex', "el.setAttribute('tabindex','3'); return String(el.tabIndex);"],
  ['removeAttribute missing', "el.removeAttribute('nope'); return 'ok';"],
  ['empty class', "el.className=''; return JSON.stringify(el.getAttribute('class'));"],
  /** `importNode` must COPY — the shim returned the node itself for a while, and a caller mutating
   *  the "copy" corrupted the original (for the renderer, a template's canonical content). */
  ['importNode is a copy', "const c = el.ownerDocument.importNode(el, false); return String(c !== el) + ':' + c.localName;"],
  ['importNode deep carries children', "el.innerHTML = '<p>x</p>'; const c = el.ownerDocument.importNode(el, true); return String(c.childNodes.length) + ':' + String(c.firstElementChild !== el.firstElementChild);"],
  ['importNode shallow drops children', "el.innerHTML = '<p>x</p>'; return String(el.ownerDocument.importNode(el, false).childNodes.length);"],
  ['importNode copy is detached from the original', "el.setAttribute('a','1'); const c = el.ownerDocument.importNode(el, false); c.setAttribute('a','2'); return el.getAttribute('a') + ':' + c.getAttribute('a');"],
  /** The run-2 extension: traversal, insertion and events — the members the grid never asked
   *  about. insertAdjacentHTML('afterend') on a NESTED element is the one that was refused with a
   *  stale "no parent" claim and took real component code down server-side. */
  ['childNodes walk', "el.innerHTML='a<p>1</p>b<i>2</i>'; return [...el.childNodes].map(n=>n.nodeType).join(',');"],
  ['sibling chains both ways', "el.innerHTML='a<p>1</p>b'; let n=el.firstChild, out=[]; while(n){out.push(n.nodeType); n=n.nextSibling;} let m=el.lastChild; const back=[]; while(m){back.push(m.nodeType); m=m.previousSibling;} return out.join(',')+':'+back.join(',');"],
  ['element siblings', "el.innerHTML='<p>1</p>x<i>2</i>'; return el.firstElementChild.nextElementSibling.localName + ':' + el.lastElementChild.previousElementSibling.localName;"],
  ['parentNode and contains', "el.innerHTML='<p><i>2</i></p>'; const i=el.querySelector('i'); return i.parentNode.localName + ':' + String(el.contains(i)) + ':' + String(i.contains(el));"],
  ['insertBefore middle and null ref', "el.innerHTML='<p>1</p><i>2</i>'; const b=el.ownerDocument.createElement('b'); el.insertBefore(b, el.lastElementChild); const u=el.ownerDocument.createElement('u'); el.insertBefore(u, null); return [...el.children].map(n=>n.localName).join(',');"],
  ['insertBefore foreign ref refuses', "const b=el.ownerDocument.createElement('b'); try { el.insertBefore(b, el.ownerDocument.createElement('u')); return 'accepted'; } catch(e){ return 'THREW ' + e.name; }"],
  ['removeChild foreign refuses', "try { el.removeChild(el.ownerDocument.createElement('u')); return 'accepted'; } catch(e){ return 'THREW ' + e.name; }"],
  ['replaceChild', "el.innerHTML='<p>1</p>'; const b=el.ownerDocument.createElement('b'); b.textContent='n'; el.replaceChild(b, el.firstElementChild); return el.innerHTML;"],
  ['moving a node reparents it', "el.innerHTML='<p><b>x</b></p><i></i>'; el.querySelector('i').appendChild(el.querySelector('b')); return el.innerHTML;"],
  ['replaceChildren', "el.innerHTML='<p>1</p><i>2</i>'; el.replaceChildren(el.ownerDocument.createElement('b')); return el.innerHTML;"],
  ['insertAdjacentHTML inside positions', "el.innerHTML='<p>1</p>'; el.insertAdjacentHTML('afterbegin','<b>0</b>'); el.insertAdjacentHTML('beforeend','<b>2</b>'); return el.innerHTML;"],
  ['insertAdjacentHTML beside a NESTED element', "el.innerHTML='<p>1</p>'; el.firstElementChild.insertAdjacentHTML('afterend','<b>2</b>'); el.firstElementChild.insertAdjacentHTML('beforebegin','<b>0</b>'); return el.innerHTML;"],
  /** Plain text, deliberately: with a `<` in it this compares entity SPELLING (`&#60;` vs `&lt;`,
   *  numeric vs named — same parse, different strings), which ssr-escaping owns; here the question
   *  is placement. */
  ['insertAdjacentText beside a nested element', "el.innerHTML='<p>1</p>'; el.firstElementChild.insertAdjacentText('beforebegin','t1'); return el.innerHTML;"],
  /** The element itself, not a copy of its markup: moved, not doubled, and still the node code holds. */
  ['insertAdjacentElement moves a child', "el.innerHTML='<p>1</p><i>2</i><b>3</b>'; el.insertAdjacentElement('afterbegin', el.lastElementChild); return el.innerHTML;"],
  ['insertAdjacentElement places the node code holds', "el.innerHTML='<p>1</p>'; const b=el.ownerDocument.createElement('b'); el.firstElementChild.insertAdjacentElement('AfterEnd', b); b.textContent='later'; return el.innerHTML + (b.parentNode === el);"],
  ['insertAdjacentElement beside its own next sibling', "el.innerHTML='<p>1</p><i>2</i><b>3</b>'; const [p, i, b]=el.children; p.insertAdjacentElement('afterend', i); b.insertAdjacentElement('beforebegin', b); return el.innerHTML;"],
  ['insertAdjacentElement beside an orphan', "const b=el.ownerDocument.createElement('b'); return [el.insertAdjacentElement('beforebegin', b), el.insertAdjacentElement('afterend', b), b.parentNode].join(',');"],
  ['insertAdjacentElement refusals', "const b=el.ownerDocument.createElement('b'); return [() => el.insertAdjacentElement('inside', b), () => el.insertAdjacentElement('beforeend', null), () => el.insertAdjacentElement('beforeend', el.ownerDocument.createTextNode('t'))].map((f) => { try { f(); return 'accepted'; } catch (e) { return e.name; } }).join(',');"],
  ['webkitMatchesSelector is matches', "el.className='a'; return [el.webkitMatchesSelector('.a'), el.webkitMatchesSelector('.b')].join(',');"],
  /** Upper case for HTML alone, and the collection queries fold a name the same way. */
  ['tagName and nodeName outside HTML', "const n = el.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'linearGradient'); return [n.tagName, n.nodeName, n.localName, el.tagName].join('|');"],
  ['getElementsByTagName, an SVG name', "const NS='http://www.w3.org/2000/svg'; const s=el.ownerDocument.createElementNS(NS,'svg'); s.appendChild(el.ownerDocument.createElementNS(NS,'linearGradient')); el.append(s, el.ownerDocument.createElement('p')); return ['linearGradient','lineargradient','P','svg','*'].map((n) => el.getElementsByTagName(n).length).join(',');"],
  ['getElementsByTagNameNS is exact', "const NS='http://www.w3.org/2000/svg', H='http://www.w3.org/1999/xhtml'; const s=el.ownerDocument.createElementNS(NS,'svg'); s.appendChild(el.ownerDocument.createElementNS(NS,'linearGradient')); el.append(s, el.ownerDocument.createElement('p')); return [[NS,'linearGradient'],[NS,'lineargradient'],[H,'p'],[H,'P'],['*','p'],[NS,'*'],['','p'],[undefined,'p']].map(([a,b]) => el.getElementsByTagNameNS(a,b).length).join(',');"],
  ['cloneNode keeps a name only a parser takes', "el.innerHTML='<p =x a\"b=1>t</p>'; const c=el.cloneNode(true); return c.innerHTML === el.innerHTML ? 'same' : c.innerHTML;"],
  ['insertAdjacentHTML orphan refuses as the platform does', "try { el.insertAdjacentHTML('afterend','<b>x</b>'); return 'accepted'; } catch(e){ return 'THREW ' + e.name; }"],
  /** The run-3 virgin-seed find: prepending an element ALREADY a child of the same parent is a
   *  move-to-front, and the shim's entry swap hid the child from append's detach — [a,b,c]
   *  answered [b,a,b,c]. Same-parent moves through every other op were already right. */
  ['prepend an existing child moves it', "el.innerHTML='<p>a</p><i>b</i><u>c</u>'; el.prepend(el.children[1]); return [...el.children].map(n=>n.localName).join(',');"],
  ['dispatch, bubbling and non-bubbling', "el.innerHTML='<p>1</p>'; let hits=0; el.addEventListener('x',()=>hits++); const E = el.ownerDocument.defaultView?.Event ?? globalThis.Event; el.firstElementChild.dispatchEvent(new E('x',{bubbles:true})); el.firstElementChild.dispatchEvent(new E('x')); return String(hits);"],
  /** What the parser makes of the bytes (2026-10-06): a value read back is the platform's, not the markup's. */
  ['parsed values: a leading line feed taken', "el.innerHTML='<pre>\\nabc</pre><textarea>\\r\\nx</textarea>'; return JSON.stringify([el.children[0].textContent, el.children[1].value]);"],
  ['parsed values: RCDATA decoded, CR normalized', "el.innerHTML='<textarea>a &amp; b</textarea><p title=\"a\\r\\nb\">c\\rd</p>'; return JSON.stringify([el.children[0].value, el.children[1].getAttribute('title'), el.children[1].textContent]);"],
  /** Serialized and parsed BACK by the same side: the value survives, and nothing breaks out of the element. */
  ['a closer written into a textarea stays text', "const d = el.ownerDocument; const t = d.createElement('textarea'); t.textContent = '</textarea><b>x</b>'; const h = d.createElement('div'); h.append(t); const back = d.createElement('div'); back.innerHTML = h.innerHTML; return back.querySelectorAll('b').length + ':' + back.firstChild.value;"],
  /**
   * `document.contains` stops at a shadow boundary (2026-11-21): the server's light styles ask it first, and it answered
   * `true` for every node. Attached first, so the real DOM's `false` is the boundary's, not a detached element's.
   * Only the tags that can host a root; on the others both sides refuse `attachShadow`, which other ops pin.
   */
  ['document.contains stops at a shadow root', "if (!['div', 'span', 'my-widget'].includes(el.localName)) return 'no root'; const d = el.ownerDocument; d.body?.append(el); const r = el.attachShadow({ mode: 'open' }); const c = d.createElement('i'); r.append(c); const answer = String(d.contains(c)) + ':' + String(d.contains(el)); el.remove(); return answer;"],
  /**
   * `labels` (2026-11-21): absent on the server, so a control named by `label[for]` read as unnamed. HTML's rule in
   * every branch: `for` to an id, a nested control, `for` naming a different control (none here), a hidden input
   * (`null`), `for` naming an element that is not labelable (no fallback to the label's own descendant), and a
   * non-labelable element (absent).
   */
  ['labels', "el.innerHTML = '<label for=a>1</label><input id=a><label>2<input id=n></label><label for=b>3<input id=c></label><select id=b></select><label for=h>4</label><input id=h type=hidden><textarea id=t></textarea><label for=t>5</label><meter></meter><label for=d>6<input id=e></label><div id=d></div>'; const q = (s) => el.querySelector(s); const names = (x) => x === null ? 'null' : x === undefined ? 'absent' : [...x].map((l) => l.textContent).join('|') || 'none'; return ['#a', '#n', '#c', '#b', '#h', '#t', 'meter', '#e', 'div'].map((s) => names(q(s).labels)).join(',');"],
  /** An ancestor's query sees what a child's `innerHTML` assigned (its markup is parsed as the walk reaches it), and never a template's content. */
  ['an ancestor query sees a child\'s innerHTML', "const c = el.ownerDocument.createElement('div'); c.innerHTML = '<i class=\"x\"></i><template><b class=\"x\"></b></template>'; el.append(c); return [el.querySelectorAll('.x').length, el.getElementsByTagName('i').length, el.getElementsByTagName('b').length, el.getElementsByClassName('x').length, String(el.querySelector('i') !== null)].join(':');"],
  /** `labels` exists only on the labelable elements' interfaces, as in every engine; it was on every element here. */
  ['labels is on labelable elements only', "return String('labels' in el);"],
  /**
   * **What every engine refuses, refused by name** (2026-11-23). Each returns the error's `name`, so a refusal of the
   * wrong kind is a divergence too. The name row is the engines' relaxed first-character rule, less the two names jsdom
   * still refuses by the older XML rule (`·a`, `a!`): the browser layer's `ssr-element-names` holds those.
   */
  ['createElement names', "const d = el.ownerDocument; return ['1a', '-a', '.a', '_a!', '_a/b', 'éa!', '_a', ':a', 'éa', '_a·', 'a1', 'a.b', ':', '_', 'A'].map((n) => { try { return d.createElement(n).localName; } catch (e) { return 'THREW ' + e.name; } }).join(',');"],
  ['create with no argument', "const d = el.ownerDocument; return ['createElement', 'createTextNode', 'createComment'].map((m) => { try { d[m](); return 'accepted'; } catch (e) { return 'THREW ' + e.name; } }).join(',') + '|' + d.createElement(undefined).localName;"],
  ['attachShadow host', "try { el.attachShadow({ mode: 'open' }); return 'ok'; } catch (e) { return 'THREW ' + e.name; }"],
  ['attachShadow on reserved, SVG and custom-looking names', "const d = el.ownerDocument; return [d.createElement('font-face'), d.createElementNS('http://www.w3.org/2000/svg', 'g'), d.createElement('x-y'), d.createElement('p'), d.createElement('nav')].map((h) => { try { h.attachShadow({ mode: 'open' }); return 'ok'; } catch (e) { return 'THREW ' + e.name; } }).join(',');"],
  ['dataset key with a hyphen before a lowercase letter', "el.setAttribute('data-a-b', '1'); const out = [String(el.dataset['a-b']), String('a-b' in el.dataset), String(delete el.dataset['a-b']), String(el.getAttribute('data-a-b'))]; try { el.dataset['a-b'] = '2'; out.push('accepted'); } catch (e) { out.push('THREW ' + e.name); } return out.join(',') + '|' + String(el.dataset.aB) + '|' + String(el.dataset['a-B']);"],
  ['setAttributeNS name and namespace', "const X = 'http://www.w3.org/2000/xmlns/'; return [[null, 'x:y'], ['urn:n', 'xml:a'], [null, 'xmlns'], ['urn:n', 'xmlns:a'], [X, 'a'], [X, 'xmlns:a'], ['urn:n', 'p:a'], ['', 'b']].map(([ns, n]) => { try { el.setAttributeNS(ns, n, '1'); return 'ok'; } catch (e) { return 'THREW ' + e.name; } }).join(',');"],
  ['a document is not a child', "const d = el.ownerDocument; return [() => el.append(d), () => el.appendChild(d), () => el.insertBefore(d, null)].map((f) => { try { f(); return 'accepted'; } catch (e) { return 'THREW ' + e.name; } }).join(',');"],
  ['text and a comment take no child', "const d = el.ownerDocument; return [d.createTextNode('t'), d.createComment('c')].map((n) => { try { n.appendChild(d.createElement('b')); return 'accepted'; } catch (e) { return 'THREW ' + e.name; } }).join(',');"],
  ['an unreadable selector', "el.innerHTML = '<p></p>'; return [() => el.querySelector('['), () => el.matches('a['), () => el.firstChild.closest(':(')].map((f) => { try { f(); return 'accepted'; } catch (e) { return 'THREW ' + e.name; } }).join(',');"],
  ['remove/once/dedupe listeners', "let hits=0; const f=()=>hits++; const E = el.ownerDocument.defaultView?.Event ?? globalThis.Event; el.addEventListener('x',f); el.addEventListener('x',f); el.dispatchEvent(new E('x')); el.removeEventListener('x',f); el.addEventListener('y',()=>hits+=10,{once:true}); el.dispatchEvent(new E('y')); el.dispatchEvent(new E('y')); return String(hits);"]
];;

const TAGS = ['div', 'span', 'input', 'a', 'my-widget'];

const run = (doc, tag, body) => {
  try {
    const element = doc.createElement(tag);
    return String(new Function('el', body)(element));
  } catch (error) {
    return `THREW ${error.constructor.name}`;
  }
};

/** A harness that threw everywhere would report perfect agreement, so the values are pinned first.
 *  An op where BOTH sides throw is a valid agreed refusal (the foreign-ref and orphan ops exist to
 *  pin exactly that); what this control refuses is an op dead against the shim ALONE. */
test('the comparisons actually run', () => {
  const threw = OPS.filter(
    ([, body]) => run(shim, 'div', body).startsWith('THREW') && !run(real, 'div', body).startsWith('THREW')
  );
  assert.deepEqual(threw.map(([name]) => name), [], 'these did not execute against the shim');

  assert.equal(run(shim, 'div', "el.setAttribute('data-a','1'); return el.getAttribute('data-a');"), '1');
  assert.equal(run(shim, 'div', "el.className='a b c'; el.classList.remove('b'); return el.getAttribute('class');"), 'a c');
});

test('the shim answers every operation the way a real DOM answers it', () => {
  const divergences = [];
  for (const tag of TAGS)
    for (const [name, body] of OPS) {
      const fromShim = run(shim, tag, body);
      const fromReal = run(real, tag, body);
      if (fromShim !== fromReal)
        divergences.push(`<${tag}> ${name}: shim ${JSON.stringify(fromShim)}, real ${JSON.stringify(fromReal)}`);
    }

  assert.deepEqual(
    divergences, [],
    `the server and the client would disagree about these:\n  ${divergences.join('\n  ')}`
  );
});

/**
 * **The one deliberate difference, named and exact** (also in the ssr README). A `<pre>`, `<listing>` or `<textarea>`
 * whose content starts with a line feed serializes with ONE MORE line feed than a browser writes — because a browser's
 * own serialization of it does not round-trip (`<pre>\nabc</pre>` parses back as `"abc"`), and this DOM's serialization
 * is what the server sends. Asserted as exact strings, so any other serialization difference still fails above.
 */
test('the one deliberate difference: a leading line feed is serialized so that it survives', () => {
  for (const tag of ['pre', 'listing', 'textarea']) {
    const ours = shim.createElement(tag);
    const theirs = real.createElement(tag);
    ours.textContent = theirs.textContent = '\nabc';
    assert.equal(theirs.outerHTML, `<${tag}>\nabc</${tag}>`, `${tag}: the platform's (lossy) serialization`);
    assert.equal(ours.outerHTML, `<${tag}>\n\nabc</${tag}>`, `${tag}: one line feed more`);
    const back = real.createElement('div');
    back.innerHTML = ours.outerHTML;
    assert.equal(back.firstChild.textContent, '\nabc', `${tag}: and it parses back to the content`);
  }
});

/**
 * **The style writer sets a property exactly when its name and value checks accept** (2026-12-06's `settableName` and
 * `refusedValue`, pinned 2026-12-07 when a property write began delegating to `setProperty`). The ORACLE is the name
 * check as written in views.ts, copied, and a reader of CSS of the tests' own for the value; the subject is the shim itself: `setProperty(name, value)` on a fresh element
 * writes the attribute exactly when the oracle accepts both. A rewrite of either check (for speed, say) must keep this
 * green. Hand-picked edges (quotes, escapes, brackets, astral and lone surrogates) plus a seeded corpus.
 */
const ORACLE_NAME = (name) => /^--[\w\u00A0-\uFFFF-]+$/u.test(name) || /^-?[a-z][a-z0-9-]*$/.test(name);
const ORACLE_VALUE = (value) => !isOneDeclaration(value);
const NAME_EDGES = ['color', '-webkit-x', '--v', '--', '-', '--a b', '--é', '--\u{1F600}', '--\uD800', '--\uDC00x', '--a\uD83D', 'a:b',
  'a;b', '1a', '-1a', 'a_b', '--A_b-1', 'z9-', '--\u00A0', '--\u009F', ''];
const VALUE_EDGES = ['red', 'red; x: y', 'a!b', '"a;b"', "'a!b'", 'url(a;b)', '(', ')', '[a]', ']', '{', '}', '"open', "a\\;b",
  '"a\\"b"', 'rgb(1 2 3 / .5)', 'a"b\'c"', '\\', 'x(\\))', '"\\', '((;))', '(!)', '"a\nb"', 'a/*"*/', 'url(")'];
test('setProperty writes exactly when the replaced name and value patterns accept', () => {
  let seed = 11;
  const rand = (n) => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) % n);
  const pick = (alphabet, n) => Array.from({ length: n }, () => alphabet[rand(alphabet.length)]).join('');
  const NAME_CHARS = ['a', 'z', '0', '9', '-', '_', ':', ' ', 'é', '\u00A0', '\uD83D', '\uDE00', '\uD800', 'Q'];
  const VALUE_CHARS = ['a', ' ', ';', '!', '(', ')', '[', ']', '{', '}', '"', "'", '\\', '1', '\n', '/*', '*/', 'url('];
  const names = [...NAME_EDGES];
  const values = [...VALUE_EDGES];
  for (let i = 0; i < 400; i++) names.push((rand(2) ? '--' : '') + pick(rand(2) ? NAME_CHARS : NAME_CHARS.filter((c) => c !== 'Q'), 1 + rand(5)));
  for (let i = 0; i < 400; i++) values.push(pick(VALUE_CHARS, 1 + rand(7)));
  const outcomes = { set: 0, refused: 0 };
  const check = (name, value) => {
    /** Standard names are given dashed and lower-case, so the shim's camel-to-dash step leaves them as written. */
    if (!name.startsWith('--') && /[A-Z]/.test(name)) return;
    const el = shim.createElement('div');
    el.style.setProperty(name, value);
    const written = el.getAttribute('style') !== null;
    const expected = ORACLE_NAME(name) && !ORACLE_VALUE(value);
    assert.equal(written, expected, `setProperty(${JSON.stringify(name)}, ${JSON.stringify(value)})`);
    outcomes[written ? 'set' : 'refused']++;
  };
  for (const name of names) check(name, 'red');
  for (const value of values) check('color', value);
  for (const value of values) check('--v', value);
  /** CONTROL: both outcomes, every case read. */
  assert.ok(outcomes.set >= 100 && outcomes.refused >= 100, JSON.stringify(outcomes));
});
