/**
 * **An option table is held to its option type**: each `@ts-expect-error` below is a way a table could drift from the type
 * it describes, and the compiler refuses it. An error that stops happening fails the pass, as an unused expectation.
 * Never run; see `public-api.ts`.
 */
import type { OptionTable } from '@verajs/shared-types';

type Options = { root: HTMLElement | string; quiet?: boolean; each?: string[]; done?: () => void };
type Worded = { when?: 'lazy' | 'eager' | false };

const root = { kind: ['element', 'string'], required: true, description: 'Where.' } as const;
const quiet = { kind: ['boolean'], default: false, description: 'Say nothing.' } as const;
const each = { kind: ['array'], description: 'Which.' } as const;
const done = { kind: ['function'], description: 'Called last.' } as const;
const call = { call: 'start', argument: 0 } as const;

/** CONTROL: the right table, with a union's kinds in either order. */
({ ...call, keys: { root, quiet, each, done } }) satisfies OptionTable<Options>;
({ ...call, keys: { root: { kind: ['string', 'element'], required: true, description: 'Where.' }, quiet, each, done } }) as const satisfies OptionTable<Options>;

// @ts-expect-error a key of the type is missing
({ ...call, keys: { root, quiet, each } }) satisfies OptionTable<Options>;
// @ts-expect-error a key the type does not have
({ ...call, keys: { root, quiet, each, done, routes: done } }) satisfies OptionTable<Options>;
// @ts-expect-error a kind the type does not allow
({ ...call, keys: { root, quiet: { kind: ['string'], description: '' }, each, done } }) as const satisfies OptionTable<Options>;
// @ts-expect-error a kind of the union is left out
({ ...call, keys: { root: { kind: ['element'], required: true, description: '' }, quiet, each, done } }) as const satisfies OptionTable<Options>;
// @ts-expect-error a required option not said to be
({ ...call, keys: { root: { kind: ['element', 'string'], description: '' }, quiet, each, done } }) as const satisfies OptionTable<Options>;
// @ts-expect-error an optional one said to be required
({ ...call, keys: { root, quiet: { kind: ['boolean'], required: true, description: '' }, each, done } }) as const satisfies OptionTable<Options>;
// @ts-expect-error a default of another type
({ ...call, keys: { root, quiet: { kind: ['boolean'], default: 'no', description: '' }, each, done } }) as const satisfies OptionTable<Options>;

/** CONTROL: an option limited to a few words lists them. */
({ ...call, keys: { when: { kind: ['boolean', 'string'], values: ['eager', 'lazy'], default: 'lazy', description: '' } } }) as const satisfies OptionTable<Worded>;
// @ts-expect-error a word is left out
({ ...call, keys: { when: { kind: ['boolean', 'string'], values: ['eager'], description: '' } } }) as const satisfies OptionTable<Worded>;
// @ts-expect-error the words are not listed
({ ...call, keys: { when: { kind: ['boolean', 'string'], description: '' } } }) as const satisfies OptionTable<Worded>;
// @ts-expect-error a default that is none of the words
({ ...call, keys: { when: { kind: ['boolean', 'string'], values: ['eager', 'lazy'], default: 'soon', description: '' } } }) as const satisfies OptionTable<Worded>;
// @ts-expect-error words for an option that takes any string
({ ...call, keys: { root: { ...root, values: ['a'] }, quiet, each, done } }) as const satisfies OptionTable<Options>;
