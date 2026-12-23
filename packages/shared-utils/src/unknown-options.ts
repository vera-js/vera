import { diagnostic } from './diagnostic.js';
import * as SHARED from './diagnostics.js';

/**
 * `__DEV__` only: warns for each option a call does not have, naming the ones it has, read from its `OptionTable`. Given to
 * a call that ignored it, a made-up option is silent and the symptom is the default behavior. Only an object has options:
 * a string's keys are its letters' places, and each was named.
 */
export const warnUnknownOptions = (area: string, subject: string, options: unknown, table: { readonly keys: object }): void => {
  if (typeof options !== 'object' || options === null) return;
  const known = Object.keys(table.keys);
  for (const key of Object.keys(options))
    if (!known.includes(key)) console.warn(diagnostic(area, subject, 'unknown-option', __DEV__ && SHARED.unknownOption(key, known.join(', '))));
};
