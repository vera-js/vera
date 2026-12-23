import { diagnostic } from './diagnostic.js';
import * as SHARED from './diagnostics.js';

/**
 * `__DEV__` only: warns for each option a call does not have, naming the ones it has, read from its `OptionTable`. Given to
 * a call that ignored it, a made-up option is silent and the symptom is the default behavior.
 */
export const warnUnknownOptions = (area: string, subject: string, options: object | null | undefined, table: { readonly keys: object }): void => {
  const known = Object.keys(table.keys);
  for (const key of Object.keys(options ?? {}))
    if (!known.includes(key)) console.warn(diagnostic(area, subject, 'unknown-option', __DEV__ && SHARED.unknownOption(key, known.join(', '))));
};
