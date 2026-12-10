/**
 * **The live rich text editor in the textarea's place**: what `swapField` does for any live editor, with this package's own. Loaded by the
 * package's own bare name, so a bundler makes a lazy chunk of it and a page without one maps it.
 */
import { swapField } from '@verajs/components-utils';
import type { Swap } from '@verajs/components-utils';
import type { Live, LiveOptions } from '../live/live.js';

type Given = Omit<LiveOptions, 'field' | 'host' | 'label'> & {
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
      return (label) => loaded.createLive({ ...given, field, host, label });
    },
    made: (live) => {
      made(live);
      return () => undefined;
    },
  });
};
