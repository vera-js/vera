/**
 * **The live Markdown editor in the textarea's place**: what `swapField` does for any live editor, with this package's own. Loaded by the package's
 * own bare name, so a bundler makes a lazy chunk of it and a page without one maps it.
 */
import type { Extension } from '@codemirror/state';
import { swapField } from '@verajs/components-utils';
import type { Swap } from '@verajs/components-utils';
import type { Live, LiveOptions } from '../live/live.js';

type Given = Pick<LiveOptions, 'onKeyDown' | 'onPaste' | 'onDrop' | 'onMove'> & {
  /** The plugins' own CodeMirror extensions, asked once, as the editor loads. */
  extensions: () => Promise<Extension>;
  /** Development says why it did not load. */
  failed: (error: unknown) => void;
};

export const swapping = (host: HTMLElement, field: HTMLTextAreaElement, { extensions, failed, ...given }: Given): Swap<Live> => {
  const win = field.ownerDocument.defaultView as Window & typeof globalThis;
  return swapField<Live>(host, field, {
    failed,
    create: async () => {
      const { createLive } = await import('@vera-components/markdown-editor/live');
      const added = await extensions();
      return (label) => createLive({ ...given, extensions: added, field, label, symbols: host.hasAttribute('symbols') });
    },
    made: (live) => {
      const shown = new win.MutationObserver(() => live.showSymbols(host.hasAttribute('symbols')));
      shown.observe(host, { attributeFilter: ['symbols'] });
      return () => shown.disconnect();
    },
  });
};
