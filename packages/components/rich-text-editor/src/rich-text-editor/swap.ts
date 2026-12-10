/**
 * **The live rich text editor in the textarea's place**: what `swapField` does for any live editor, with this package's own. Loaded by the
 * package's own bare name, so a bundler makes a lazy chunk of it and a page without one maps it.
 */
import { borrow, borrowStyle, swapField } from '@verajs/components-utils';
import type { Swap } from '@verajs/components-utils';
import type { Live, LiveOptions } from '../live/live.js';

type Given = Omit<LiveOptions, 'field' | 'host' | 'label' | 'lend'> & {
  /** Once it is in the textarea's place. */
  made: (live: Live) => void;
  /** Development says why it did not load; a kept text is told apart by the element. */
  failed: (error: unknown, kept: boolean) => void;
};

export const swapping = (field: HTMLTextAreaElement, host: HTMLElement, { made, failed, ...given }: Given): Swap<Live> => {
  /** Set once the module is in: a load that failed before it can tell no kept text. */
  let isKept: ((error: unknown) => boolean) | null = null;
  return swapField<Live>(host, field, {
    failed: (error) => failed(error, isKept?.(error) === true),
    create: async () => {
      const loaded = await import('@vera-components/rich-text-editor/live');
      isKept = loaded.isKept;
      /** The element's own borrow helpers, which it carries already: the lazy bundle does not carry a second copy. */
      return (label) => loaded.createLive({ ...given, field, host, label, lend: { borrow, borrowStyle } });
    },
    made: (live) => {
      made(live);
      return () => undefined;
    },
  });
};
