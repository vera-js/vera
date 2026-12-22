/**
 * **A directive wired after its root is active, in real engines**: its attribute is followed, and the records queued by
 * the task that wires it are kept. Observing a target again replaces the options and keeps the queue; disconnecting first
 * empties it. The counts are in `tests/directives-late-wire.test.mjs`.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, activate, settled, untrusted } from '../../packages/directives/dist/development/vera-directives.js';

const live = new Map();
const follow = (name) => ({
  name,
  value: 'literal',
  setup: (el) => {
    live.set(el, `${name}=${el.getAttribute(`data-vd-${name}`)}`);
    return () => live.delete(el);
  },
});
const now = () => [...live.values()].sort();
wireDirectives(follow('lw-early'));

for (const where of ['the document', 'a shadow root'])
  describe(`wired after ${where} is active`, () => {
    let host;
    let root;
    const add = (name) => {
      const el = document.createElement('p');
      el.setAttribute(`data-vd-${name}`, '1');
      root.append(el);
      return el;
    };
    beforeEach(async () => {
      host = document.createElement('div');
      document.body.append(host);
      root = host;
      if (where === 'a shadow root') activate((root = host.attachShadow({ mode: 'open' })));
      await settled();
    });
    afterEach(async () => {
      root.replaceChildren();
      await settled();
      host.remove();
      /** A row that failed leaves nothing for the next one to read. */
      live.clear();
    });

    it('a new value rebuilds it, and its removal tears it down', async () => {
      const name = `lw-late-${where === 'the document' ? 'doc' : 'shadow'}`;
      wireDirectives(follow(name));
      const el = add(name);
      await settled();
      expect(now(), 'CONTROL: set up when it is added').to.deep.equal([`${name}=1`]);
      el.setAttribute(`data-vd-${name}`, '2');
      await settled();
      expect(now()).to.deep.equal([`${name}=2`]);
      el.removeAttribute(`data-vd-${name}`);
      await settled();
      expect(now()).to.deep.equal([]);
    });

    it('a value, an addition and a removal made in the task that wires a pack are kept', async () => {
      const [written, leaves] = [add('lw-early'), add('lw-early')];
      await settled();
      expect(now(), 'CONTROL: both live').to.deep.equal(['lw-early=1', 'lw-early=1']);
      written.setAttribute('data-vd-lw-early', '2');
      leaves.remove();
      add('lw-early').setAttribute('data-vd-lw-early', '3');
      wireDirectives([follow(`lw-same-${where === 'the document' ? 'doc' : 'shadow'}`), untrusted]);
      await settled();
      expect(now()).to.deep.equal(['lw-early=2', 'lw-early=3']);
    });
  });
