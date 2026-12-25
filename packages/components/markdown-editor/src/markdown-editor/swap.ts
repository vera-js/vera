/**
 * **The live Markdown editor in the textarea's place**: what `swapField` does for any live editor, with this package's own. Loaded by the package's
 * own bare name, so a bundler makes a lazy chunk of it and a page without one maps it.
 */
import type { Extension } from '@codemirror/state';
import { swapField } from '@verajs/components-utils';
import type { Swap, SwapOptions } from '@verajs/components-utils';
import type { Live, LiveOptions, Rules } from '../live/live.js';
import { symbolsOf } from './host-of.js';

type Given = Pick<LiveOptions, 'onKeyDown' | 'onPaste' | 'onDrop' | 'onMove'> & Pick<SwapOptions<Live>, 'eager' | 'left'> & {
  /** The plugins' own CodeMirror extensions, asked once, as the editor loads. */
  extensions: () => Promise<Extension>;
  /** Development says why it did not load. */
  failed: (error: unknown) => void;
};

/** The rules for editing beside signs nobody sees, where that is asked for. */
const rulesOf = async (shown: ReturnType<typeof symbolsOf>): Promise<Rules> => (shown === 'never' ? (await import('@vera-components/markdown-editor/unseen')).unseen : null);

export const swapping = (host: HTMLElement, field: HTMLTextAreaElement, prefix: '' | 'data-vera-', { extensions, failed, eager, left, ...given }: Given): Swap<Live> => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  const symbols = () => symbolsOf(host, prefix);
  return swapField<Live>(host, field, {
    failed,
    eager,
    ...(left && { left }),
    create: async () => {
      const { createLive } = await import('@vera-components/markdown-editor/live');
      const [added, rules] = [await extensions(), await rulesOf(symbols())];
      return (label) => createLive({ ...given, extensions: added, field, label, symbols: symbols(), rules });
    },
    made: (live) => {
      let isGone = false;
      const show = async (): Promise<void> => {
        const rules = await rulesOf(symbols());
        /** It may have changed again meanwhile. */
        if (!isGone && (rules !== null) === (symbols() === 'never')) live.showSymbols(symbols(), rules);
      };
      const shown = new win.MutationObserver(() => void show());
      shown.observe(host, { attributeFilter: [`${prefix}symbols`] });
      return () => {
        isGone = true;
        shown.disconnect();
      };
    },
  });
};
