import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-menu>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const menuSurface = {
  tag: 'vera-menu',
  description:
    "An action menu over the author's own markup: a trigger button and a slot=\"menu\" container of buttons, links, separators and groups, wired in place as a menu button and a popover menu placed by CSS anchor positioning. It opens from the keyboard or the pointer with focus by modality, moves by the arrows and typeahead, handles checkbox and radio items, fires a cancelable menuaction, and in context mode opens at the pointer over its target.",
  attributes: [
    { name: 'opener', description: 'Read at connect; Observed, but a later change is not taken. "context": the slot="target" child\'s context menu opens the menu at the pointer, and no trigger is used.' },
  ],
  properties: [{ name: 'opener', type: 'string | null', description: 'The opener attribute.' }],
  events: [
    {
      name: 'beforemenuopen',
      detail: '{ target: Element | null }',
      description: 'Bubbling and cancelable, before the menu shows: set its items here. target is the element whose context menu it is, null for a button\'s. Canceling keeps it closed.',
    },
    {
      name: 'menuaction',
      detail: "{ item: Element, value: string, checked: boolean | null, reason: 'pointer' | 'keyboard', target: Element | null }",
      description: "Bubbling and cancelable, fired after the item's own click. value is the item's value attribute, else its text; checked is a checkbox or radio item's state after the choice. target is as in beforemenuopen. Canceling keeps the menu open; it cannot undo the click.",
    },
  ],
  methods: [
    { name: 'show', description: "show(focus = 'first'): opens the menu as its trigger does, in context mode at the target. focus is 'first', 'last', 'menu' (the menu itself, as a pointer opens it) or 'none' (focus stays where it is). Open already, it moves focus only." },
  ],
  slots: [
    { name: 'trigger', description: 'A direct child <button> that opens the menu (popovertarget). Not used with opener="context".' },
    { name: 'menu', description: 'A direct child container of the items: <button>, <a href>, <hr>, groups (role="group" or <fieldset>), and a <vera-menu> for a submenu.' },
    { name: 'target', description: 'With opener="context": the direct child whose context menu opens the menu.' },
  ],
  parts: [
    { name: 'menu', description: 'The slot="menu" container: role="menu", a popover, anchored to the trigger.' },
    { name: 'point', description: 'The one node of ours the menu can be anchored to, made at the first open that needs it: at the pointer with opener="context", and over the trigger where the trigger or anything above it has a transform.' },
  ],
  states: [
    { on: 'trigger', attribute: 'data-vera-expanded', values: [''] },
    { on: 'an item with role="menuitemcheckbox" or "menuitemradio"', attribute: 'aria-checked', values: ['true', 'false'] },
  ],
  markup: [
    { on: 'an item', name: 'aria-disabled', values: ['true'], description: 'The keys reach the item, and choosing it does nothing. A disabled one is passed over.' },
    { on: 'an item', name: 'data-keep-open', description: 'The menu stays open when the item is chosen.' },
    { on: 'menu', name: 'data-placement', values: ['inline-end', 'block-end'], description: 'On a submenu\'s: where it opens: beside its item, written for you where you wrote none, or always under it.' },
  ],
  customStates: [],
  tokens: ['--vera-border', '--vera-radius', '--vera-surface', '--vera-fg', '--vera-fg-muted', '--vera-hover', '--vera-shadow'],
} as const satisfies ComponentSurface;
