/** **@vera-components/command-palette's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'command-palette-missing': (what) => [
    `has ${what}, so it finds and runs nothing.`,
    'Write a <dialog> inside it (or put it in one, or in an element with popover), and in it a text input and a list of links and buttons: <vera-command-palette><dialog aria-label="Commands"><input type="search"><ul><li><a href="/settings">Settings</a></li></ul></dialog></vera-command-palette>. A list with a role other than listbox is left alone.',
  ],
  'command-palette-no-name': (what) => [
    `has ${what} with no name.`,
    "Give the dialog an aria-label (a popover a role too, as role=\"dialog\"), the input a placeholder, a <label> or an aria-label, and each list inside a row an element before it with the group's name, or an aria-label.",
  ],
  'command-palette-shortcut': (written) => [
    `cannot hear the shortcut ${written}.`,
    'Write modifiers and one key, joined by "+": "mod+k", "ctrl+shift+p", "alt+j". One of mod, ctrl, meta or alt is needed.',
  ],
  'command-palette-english-words': (language, names) => [
    `is in a page written in ${language}, and some of what it says is in English.`,
    `Give it ${names} in that language.`,
  ],
};
