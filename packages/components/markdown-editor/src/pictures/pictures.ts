/** **The `./images` entry by the name it had**, for this version alone: a page's import goes on, and development names the new one. */
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { images } from '../images/images.js';
export type { ImageOptions as PictureOptions } from '../images/images.js';

export const pictures = (options?: Parameters<typeof images>[0]): ReturnType<typeof images> => {
  if (__DEV__) warnOnce('markdown-editor', 'pictures()', 'markdown-editor-pictures', PROSE['markdown-editor-pictures']());
  return images(options);
};
