/** **Development: what is wrong with a shortcut as it is written**, on the tag or on a `<kbd>` of the page's own, each under the names it has there. */
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { isPlatform } from './spell.js';

export const warn = (subject: string, keys: string, keysName: string, platform: string | null, platformName: string): void => {
  if (keys.trim() === '') console.warn(diagnostic('kbd', subject, 'kbd-no-keys', __DEV__ && PROSE['kbd-no-keys'](keysName)));
  if (platform !== null && !isPlatform(platform))
    console.warn(diagnostic('kbd', subject, 'kbd-unknown-platform', __DEV__ && PROSE['kbd-unknown-platform'](platformName, quoted(platform))));
};
