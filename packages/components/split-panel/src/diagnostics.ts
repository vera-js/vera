/** **@vera-components/split-panel's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'split-panel-panes': () => [
    'has fewer than two panes (its element children, without the bars), so there is nothing to resize.',
    'Put the panes in it as its own element children, such as two <section>s.',
  ],
  'split-panel-sizes': () => [
    'has a sizes attribute that is not one length or share for each pane, so the panes share the room evenly.',
    'Write one size for each pane: sizes="240px 1fr". A percentage is a share: 30% and 70% are 3fr and 7fr.',
  ],
};
