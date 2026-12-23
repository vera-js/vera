import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-tabs>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const tabsSurface = {
  tag: 'vera-tabs',
  description:
    "Tabs over the author's own buttons and panels: a direct child marked slot=\"tabs\" holds the buttons, the host's other children are the panels. Before the script runs they are buttons and sections; after it, the roles, ids and aria wiring are set, the arrow keys move one tab stop, one panel shows, and an indicator under the selected tab follows it by CSS anchor positioning. A user's selection fires a cancelable beforetabchange, then tabchange.",
  attributes: [
    {
      name: 'value',
      description: "The selected tab's key (its value attribute, else its position). Reflects the selection; writing it selects that tab and fires nothing. Observed.",
    },
    {
      name: 'activation',
      description: '"manual": the arrow keys move focus only, and Enter or Space selects. Otherwise an arrow key selects the tab it reaches. Observed, and read at each key.',
    },
    { name: 'orientation', description: '"vertical": the tablist is a column and Up and Down move. Default horizontal. Observed.' },
    {
      name: 'findable',
      description:
        'The word "false", as an attribute or a property: panels that are not shown are hidden from the browser\'s find in page. Otherwise find in page reaches them where the browser can, and selects their tab.',
    },
  ],
  properties: [
    { name: 'value', type: 'string | null', description: 'The value attribute.' },
    { name: 'activation', type: 'string | null', description: 'The activation attribute.' },
    { name: 'orientation', type: 'string | null', description: 'The orientation attribute.' },
    { name: 'findable', type: 'string | null', description: 'The findable attribute: the word "false" turns it off, the value false does not.' },
  ],
  events: [
    {
      name: 'beforetabchange',
      detail: "{ value: string, previous: string | null, reason: 'pointer' | 'keyboard' | 'find' }",
      description: 'Before a user selection, on the host, bubbling. Cancelable, except when find-in-page already revealed the panel.',
    },
    {
      name: 'tabchange',
      detail: "{ value: string, previous: string | null, reason: 'pointer' | 'keyboard' | 'find' | 'disabled' }",
      description: "After a user's selection, or after the selected tab was disabled and the next one took over; on the host, bubbling. A write to value fires nothing.",
    },
  ],
  methods: [],
  slots: [
    {
      name: 'tabs',
      description: "A direct child marked slot=\"tabs\" is the tablist, holding the author's <button>s. Nothing is distributed: it stays where it was written.",
    },
  ],
  parts: [
    {
      name: 'tablist',
      description: "The author's slot=\"tabs\" container, marked data-vera-part=\"tablist\": its ::after is the indicator under the selected tab.",
    },
  ],
  /** The roles are ARIA's own, and not listed as ours: style a tab by its slot and a panel by its key, which stand before the script runs. */
  states: [
    { on: 'a tab', attribute: 'aria-selected', values: ['true', 'false'] },
    { on: 'a panel', attribute: 'hidden', values: ['', 'until-found'] },
    { on: 'tablist', attribute: 'aria-orientation', values: ['vertical'] },
  ],
  markup: [
    { on: 'a tab', name: 'value', description: "The tab's key; without one, its position." },
    { on: 'a tab', name: 'aria-disabled', values: ['true'], description: 'The arrow keys reach the tab, and it cannot be chosen. A disabled one is passed over.' },
    { on: 'a tab', name: 'aria-controls', description: 'The id of its panel, where the two are not paired by key.' },
    { on: 'a panel', name: 'data-value', description: "The key of its tab. Where no pair has a key or an id, tabs and panels are paired in order." },
    { on: 'a panel', name: 'hidden', description: 'On every panel but the first, so one shows before the script runs.' },
  ],
  customStates: [],
  tokens: ['--vera-border', '--vera-fg', '--vera-fg-muted', '--vera-accent', '--vera-focus', '--vera-radius'],
} as const satisfies ComponentSurface;
