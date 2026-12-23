import type { ComponentSurface } from '@verajs/shared-types';

/**
 * **<vera-input>'s declared surface: every name a consumer can depend on, as data.** `custom-elements.json` is generated
 * from it (`scripts/generate-cem.mjs`; the gate's `--check` refuses a manifest that disagrees), so a name added to
 * the element is added here in the same change, and renaming one is a breaking change.
 */
export const inputSurface = {
  tag: 'vera-input',
  description:
    "Wraps the user's own <input> (the form participant: autofill, validity, reset and disabled stay the platform's), with optional prefix and suffix parts of the user's. With no <input> inside it renders one, server-side too, from its name, type, placeholder and autocomplete, which it follows, with the value attribute as its default text. The value property is the current text of the input inside, yours or the rendered one. Options add a clear button that keeps the input's undo history, a password reveal, a caps-lock hint (shown and announced), a loading mark with aria-busy on the input, and a key that moves focus to it. It never labels: put it in a <label> or a <vera-field>.",
  attributes: [
    {
      name: 'clearable',
      description:
        'Shows a clear button while the input has a value it may clear (not disabled or read-only, and not while a composite\'s list is open: aria-expanded="true"). The button is out of the tab order; Escape clears a type="search" input, and select-all then Delete clears any. Observed.',
    },
    { name: 'clear-label', description: 'The clear button\'s accessible name. Default "Clear". Observed.' },
    { name: 'loading', description: 'Sets aria-busy="true" on the input and shows the aria-hidden loading mark. Observed.' },
    {
      name: 'reveal',
      description:
        'On a type="password" input: a show/hide button after it (aria-pressed), in the tab order. The input is a password again on submit, on pagehide and when reveal is removed, so form history, the save-password prompt and the back-forward cache never keep it as text. Observed.',
    },
    { name: 'reveal-label', description: 'The reveal button\'s accessible name. Default "Show password". Observed.' },
    {
      name: 'caps-lock-hint',
      description: 'Shows the caps-lock part while Caps Lock is on in the input, and announces it once per focus. Observed.',
    },
    { name: 'caps-lock-message', description: 'What the hint shows and says. Default "Caps Lock is on". Observed.' },
    { name: 'scale', description: 'sm, md or lg: the box\'s font size, which the input and its parts follow, md the page\'s and sm and lg around it; none is the page\'s too (never size, which <input size> already means).' },
    {
      name: 'shortcut',
      description:
        'A key that moves focus to the input: "/", "Mod+K" (Mod is Command on Apple systems and Control elsewhere). Never taken while somebody types in a field or in editable text, nor where the input can take no focus. Said by aria-keyshortcuts on the input. Observed.',
    },
    { name: 'name', description: "The rendered input's name, the form field's. Observed. An input you wrote is never written with it." },
    { name: 'type', description: "The rendered input's type. Observed. An input you wrote is never written with it." },
    {
      name: 'value',
      description:
        "The rendered input's default text, as on a plain input: it is what a form reset returns to, and a change of it moves the text only until the user has typed. An input you wrote is never written with it.",
    },
    { name: 'placeholder', description: "The rendered input's placeholder. Observed. An input you wrote is never written with it." },
    { name: 'autocomplete', description: "The rendered input's autocomplete. Observed. An input you wrote is never written with it." },
  ],
  properties: [
    {
      name: 'value',
      type: 'string',
      description:
        "The current text of the input inside, yours or the rendered one, '' with none. A write fires no event. Given before the first draw, it is the rendered input's default text too.",
    },
    { name: 'name', type: 'string | null', description: "The name attribute's value." },
    { name: 'type', type: 'string | null', description: "The type attribute's value." },
    { name: 'placeholder', type: 'string | null', description: "The placeholder attribute's value." },
    { name: 'autocomplete', type: 'string | null', description: "The autocomplete attribute's value." },
  ],
  events: [],
  methods: [],
  slots: [],
  parts: [
    { name: 'input', description: 'The default input, rendered only when the user wrote none.' },
    { name: 'prefix', description: "The user's own content before the input." },
    { name: 'suffix', description: "The user's own content after the input." },
    { name: 'clear', description: 'The clear button, with clearable; hidden while there is nothing to clear.' },
    { name: 'loading', description: 'The loading mark, with loading; aria-hidden (aria-busy on the input carries it).' },
    { name: 'reveal', description: 'The show/hide button, with reveal on a password input.' },
    { name: 'caps-lock', description: 'The caps-lock hint, with caps-lock-hint; hidden while Caps Lock is off.' },
    { name: 'shortcut', description: 'Yours, with shortcut: a <kbd> that shows the key. Write it hidden; the element shows it. aria-hidden: the input says the key itself.' },
    { name: 'stepper', description: "With @vera-components/input/stepper wired, on a number input: the aria-hidden holder of step-down and step-up; the engine's own spinner is hidden in that box." },
    { name: 'step-down', description: "With the stepper wired: steps a number input down by its step, repeating while held; a pointer's way only (the keyboard's is ArrowDown)." },
    { name: 'step-up', description: "With the stepper wired: steps a number input up by its step, repeating while held; a pointer's way only (the keyboard's is ArrowUp)." },
  ],
  states: [
    { on: 'the input', attribute: 'aria-busy', values: ['true'] },
    { on: 'reveal', attribute: 'aria-pressed', values: ['true', 'false'] },
    { on: 'step-down', attribute: 'data-limit', values: [''] },
    { on: 'step-up', attribute: 'data-limit', values: [''] },
  ],
  markup: [
    { on: 'the input', name: 'aria-invalid', values: ['true'], description: "The box is drawn as one with an error, as it is for an input the user has left invalid." },
  ],
  customStates: [],
  tokens: ['--vera-border-control', '--vera-danger', '--vera-fg', '--vera-fg-muted', '--vera-focus', '--vera-hover', '--vera-radius', '--vera-surface'],
} as const satisfies ComponentSurface;
