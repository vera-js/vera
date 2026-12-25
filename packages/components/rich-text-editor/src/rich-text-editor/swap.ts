/**
 * **The live rich text editor in the textarea's place**: what `swapField` does for any live editor, with this package's own. Loaded by the
 * package's own bare name, so a bundler makes a lazy chunk of it and a page without one maps it.
 */
import { borrow, borrowStyle, swapField } from '@verajs/components-utils';
import type { Swap, SwapOptions } from '@verajs/components-utils';
import type { LiveOptions } from '../live/live.js';
import type { Live } from '../types.js';

type Given = Omit<LiveOptions, 'field' | 'host' | 'label' | 'lend' | 'plugins' | 'refuse'> & Pick<SwapOptions<Live>, 'eager' | 'left'> & {
  /** Asked as the editor is made. */
  plugins: () => LiveOptions['plugins'];
  /** Once it is in the textarea's place. */
  made: (live: Live) => void;
  /** Development says why it did not load; a kept text is told apart by the element. */
  failed: (error: unknown, kept: boolean) => void;
};

export const swapping = (field: HTMLTextAreaElement, host: HTMLElement, { made, failed, eager, left, plugins, ...given }: Given): Swap<Live> => {
  /** Set once the module is in: a load that failed before it can tell no kept text. */
  let isKept: ((error: unknown) => boolean) | null = null;
  /** Later, by a text the page wrote: as at the load, the textarea is the field, and focus stays where it was. */
  const refuse = (error: unknown): void => {
    /** Released since: the textarea has its place back, and the host is no more this editor's to write on. */
    if (swap.live === null) return;
    const focused = swap.live.view.dom.contains((field.getRootNode() as Document | ShadowRoot).activeElement);
    swap.release();
    failed(error, true);
    if (focused) field.focus();
  };
  const swap = swapField<Live>(host, field, {
    failed: (error) => failed(error, isKept?.(error) === true),
    eager,
    ...(left && { left }),
    create: async () => {
      const loaded = await import('@vera-components/rich-text-editor/live');
      isKept = loaded.isKept;
      /** The element's own borrow helpers, which it carries already: the lazy bundle does not carry a second copy. */
      return (label) => loaded.createLive({ ...given, plugins: plugins(), field, host, label, refuse, lend: { borrow, borrowStyle } });
    },
    made: (live) => {
      made(live);
      return () => undefined;
    },
  });
  return swap;
};
