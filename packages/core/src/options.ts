/**
 * **Core's options, call by call — DEVELOPMENT ONLY** (read by the unknown-option warning; production drops it).
 * `scripts/sync-schemas.mjs` publishes the tables as this package's `schema.json`. Every export is a table.
 */
import type { OptionTable } from '@verajs/shared-types';
import type { DeepOption, DefineOptions, EffectOptions, InitOptions, Methods } from './types.js';

/** What `init` and `define` both take. */
const FOREIGN_NODES = { kind: ['string'], values: ['drop', 'preserve'], description: "What a new template does with nodes it did not render. Left out, the app's renderer() setting, else 'drop'." } as const;
const PERSIST = { kind: ['number'], default: 0, description: 'Seconds a removed component is kept paused before it is torn down.' } as const;
const SHADOW = { kind: ['string', 'boolean', 'object'], values: ['open', 'closed'], description: "The component's root: a mode, a ShadowRootInit, or false for light DOM. Left out, the app's renderer() setting, else light DOM." } as const;

/** Core's own keys. A wired module adds its own (`VeraInitOptions`), which development reads from its `'init'` hook. */
export const INIT = {
  call: 'init',
  argument: 0,
  open: true,
  keys: {
    foreignNodes: FOREIGN_NODES,
    host: { kind: ['element'], required: true, description: 'The component: this, in connectedCallback.' },
    persist: PERSIST,
    shadow: SHADOW,
  },
} as const satisfies OptionTable<Omit<InitOptions, keyof VeraInitOptions>>;

/** `define({ tag, … })`, whose three typed records are described here by what they are. */
export const DEFINE = {
  call: 'define',
  argument: 0,
  open: true,
  keys: {
    tag: { kind: ['string'], required: true, description: "The element's name, with a hyphen in it." },
    props: { kind: ['object'], description: 'Properties it declares, by name, each with its default.' },
    attributes: { kind: ['array'], description: 'Attributes it follows; each arrives as a prop, camel-cased.' },
    methods: { kind: ['object'], description: 'Public methods, by name; this is the element.' },
    foreignNodes: FOREIGN_NODES,
    formAssociated: { kind: ['boolean'], default: false, description: 'Take part in a form, as a field of it.' },
    ownsChildren: { kind: ['boolean'], default: false, description: 'It renders no slot, and light slots leave its children alone.' },
    persist: PERSIST,
    register: { kind: ['boolean'], default: true, description: 'Register the tag; false returns the class for you to register.' },
    shadow: SHADOW,
  },
} as const satisfies OptionTable<Omit<DefineOptions, keyof VeraInitOptions> & { props?: object; attributes?: readonly string[]; methods?: Methods }>;

export const EFFECT = {
  call: 'effect',
  argument: 1,
  keys: {
    timing: { kind: ['string'], values: ['layout', 'sync'], description: "'layout' runs it before the effects, 'sync' at once on every write. Left out, it runs after the render." },
    priority: { kind: ['number'], description: 'Its order within a flush, lower first; the render is 50.' },
    owner: { kind: ['object'], description: 'What it belongs to, when that is not the component being set up.' },
  },
} as const satisfies OptionTable<EffectOptions>;

export const SIGNAL = {
  call: 'signal',
  argument: 1,
  keys: {
    deep: { kind: ['boolean'], default: false, description: 'Notify for a change inside the value too.' },
  },
} as const satisfies OptionTable<DeepOption>;
