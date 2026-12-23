import { expect } from '@esm-bundle/chai';
import { initRouter, navigate, setRouterRenderer } from '../../packages/router/dist/development/vera-router.js';
import { until } from './until.js';

/**
 * **The router lives in its element's window** (tests/router-window.test.mjs holds the rules): here the window is a real
 * iframe with a real session history, the router is started from the page around it, and the page's own URL stays put.
 */
setRouterRenderer((template, container) => {
  container.innerHTML = typeof template === 'string' ? template : '';
});

/** None has a URL a router can move: `location` is `about:…` or `blob:…`. */
for (const [kind, scheme, open] of [
  ["window.open('')", 'about:', () => { const popup = window.open('', '', 'width=300,height=200'); return { inner: popup, close: () => popup.close() }; }],
  ['an iframe with no address', 'about:', () => { const frame = document.body.appendChild(document.createElement('iframe')); return { inner: frame.contentWindow, close: () => frame.remove() }; }],
  ['an iframe of a blob', 'blob:', async () => {
    const frame = document.createElement('iframe');
    const url = URL.createObjectURL(new Blob(['<!doctype html><body>'], { type: 'text/html' }));
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
    frame.src = url;
    document.body.append(frame);
    await loaded;
    return { inner: frame.contentWindow, close: () => (frame.remove(), URL.revokeObjectURL(url)) };
  }],
])
  it(`a router moved into ${kind} keeps the page's URL: navigate and a link both route`, async () => {
    const outside = location.href;
    const element = document.body.appendChild(document.createElement('div'));
    const view = element.appendChild(document.createElement('main'));
    const router = initRouter(element, { view, handleInitial: false, focusView: false });
    router.addRoutes(['/blank/one', '/blank/two'].map((path) => ({ path, component: () => `<h1>${path}</h1><a route href="/blank/two">two</a>` })));
    const { inner, close } = await open();
    try {
      inner.document.body.append(element);
      expect(inner.location.protocol).to.equal(scheme, 'CONTROL: that window has no URL to move');
      expect(await navigate('/blank/one')).to.equal(true);
      expect(location.pathname).to.equal('/blank/one');
      view.querySelector('a').click();
      await until(() => location.pathname === '/blank/two' && view.querySelector('h1').textContent === '/blank/two', 'the link routed', 5000);
      expect(inner.location.protocol).to.equal(scheme);
    } finally {
      router.deleteRouter();
      close();
      element.remove();
      history.replaceState(null, '', outside);
    }
  });

it("a router in an iframe moves the iframe's URL and scroll, follows its Back, and leaves the page alone", async () => {
  const frame = document.createElement('iframe');
  frame.width = '320';
  frame.height = '240';
  frame.src = new URL('./fixtures/blank.html', import.meta.url).href;
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  document.body.append(frame);
  await loaded;
  const inner = frame.contentWindow;
  const outside = location.href;

  const element = inner.document.body.appendChild(inner.document.createElement('div'));
  const view = element.appendChild(inner.document.createElement('main'));
  const router = initRouter(element, { view, handleInitial: false, focusView: false });
  const tall = (name) => `<h1>${name}</h1><a route href="/inside/two">two</a><div style="height:3000px"></div>`;
  router.addRoutes([
    { path: '/inside/one', component: () => tall('one') },
    { path: '/inside/two', component: () => tall('two') },
  ]);
  try {
    await navigate('/inside/one');
    expect(inner.location.pathname).to.equal('/inside/one');
    inner.scrollTo(0, 500);
    expect(Math.round(inner.scrollY)).to.equal(500, 'CONTROL: the iframe scrolls');

    view.querySelector('a').click();
    await until(() => inner.location.pathname === '/inside/two' && view.querySelector('h1').textContent === 'two', 'the link routed inside the iframe', 5000);
    await until(() => inner.scrollY === 0, 'the new view starts at the top of the iframe', 5000);

    inner.history.back();
    await until(() => view.querySelector('h1').textContent === 'one', "the iframe's Back routed", 5000);
    await until(() => Math.round(inner.scrollY) === 500, 'and its scroll came back', 5000);
    expect(location.href).to.equal(outside);

    /** The iframe goes with its router still in it: the page's own router has the page. */
    frame.remove();
    const host = document.body.appendChild(document.createElement('div'));
    const outlet = host.appendChild(document.createElement('main'));
    const page = initRouter(host, { view: outlet, handleInitial: false, focusView: false });
    page.addRoutes([{ path: '/inside/one', component: () => '<h1>page</h1>' }]);
    try {
      await navigate('/inside/one');
      expect(location.pathname).to.equal('/inside/one');
      expect(outlet.textContent).to.equal('page');
    } finally {
      page.deleteRouter();
      host.remove();
      history.replaceState(null, '', outside);
    }
  } finally {
    router.deleteRouter();
    frame.remove();
  }
});
