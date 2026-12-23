/**
 * **The live Markdown editor in the textarea's place**: what `swapField` does for any live editor, with this package's own. Loaded by the package's
 * own bare name, so a bundler makes a lazy chunk of it and a page without one maps it.
 */
import type { Extension } from '@codemirror/state';
import { swapField } from '@verajs/components-utils';
import type { Swap } from '@verajs/components-utils';
import type { Live, LiveOptions, Rules } from '../live/live.js';
import { symbolsOf } from './host-of.js';

type Given = Pick<LiveOptions, 'onKeyDown' | 'onPaste' | 'onDrop' | 'onMove'> & {
  /** The plugins' own CodeMirror extensions, asked once, as the editor loads. */
  extensions: () => Promise<Extension>;
  /** Development says why it did not load. */
  failed: (error: unknown) => void;
};

/** The rules for editing beside signs nobody sees, where that is asked for. */
const rulesOf = async (host: HTMLElement): Promise<Rules> => (symbolsOf(host) === 'never' ? (await import('@vera-components/markdown-editor/unseen')).unseen : null);

export const swapping = (host: HTMLElement, field: HTMLTextAreaElement, { extensions, failed, ...given }: Given): Swap<Live> => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  return swapField<Live>(host, field, {
    failed,
    create: async () => {
      const { createLive } = await import('@vera-components/markdown-editor/live');
      const [added, rules] = [await extensions(), await rulesOf(host)];
      return (label) => createLive({ ...given, extensions: added, field, label, symbols: symbolsOf(host), rules });
    },
    made: (live) => {
      let isGone = false;
      const show = async (): Promise<void> => {
        const rules = await rulesOf(host);
        /** It may have changed again meanwhile. */
        if (!isGone && (rules !== null) === (symbolsOf(host) === 'never')) live.showSymbols(symbolsOf(host), rules);
      };
      const shown = new win.MutationObserver(() => void show());
      shown.observe(host, { attributeFilter: ['symbols'] });
      return () => {
        isGone = true;
        shown.disconnect();
      };
    },
  });
};
