import { misuse } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';

/**
 * **The checks both loaders make on their entry, in one home** (`autoloader` and `directiveLoader` each held a copy):
 * the root is required and absolute, and the extension is normalized. Answers the directory
 * every URL must stay inside, and the extension.
 *
 * A configuration error fails at the misconfiguration, not once per element per render.
 *
 * A **relative** `rootDir` throws either way; development says why. The platform's own message (`Failed to construct
 * 'URL': Invalid base URL`) names neither the argument nor the fix. The value has to be absolute because every URL
 * resolves against it, which is why `import.meta.url` is the documented answer.
 *
 * An unknown option is each loader's own to name, beside its call: a table handed in here would stay in production's
 * bundle as an argument nothing reads.
 *
 * The absolute check is `__DEV__`-only, so a production bundle carries neither it nor its text.
 *
 * @param owner The loader's name, the area every line it prints is filed under
 * @return `[base, extension]`: `base` is `new URL('.', rootDir)`, which always ends in `/`, so a prefix test against it
 * cannot be satisfied by a sibling directory whose name merely starts the same way. Every resolved URL must stay inside
 * it: the per-element directory override is free text, and CODE-PRINCIPLES #8 requires bounding anything that turns
 * markup into a module URL. The extension may be given as `ts` or `.ts`.
 */
export const entry = (
  owner: string,
  rootDir: string,
  options: { readonly extension?: string } | undefined
): [base: string, extension: string] => {
  if (!rootDir) throw new Error(misuse(owner, 'loader-root-required', __DEV__ && PROSE['loader-root-required']()));
  if (__DEV__) {
    try {
      new URL('.', rootDir);
    } catch {
      throw new Error(misuse(owner, 'loader-root-not-absolute', __DEV__ && PROSE['loader-root-not-absolute'](rootDir)));
    }
  }
  return [new URL('.', rootDir).href, `.${(options?.extension ?? '.js').replace(/^\./, '')}`];
};
