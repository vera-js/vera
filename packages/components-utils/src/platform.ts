/**
 * **The reader's platform, one check for every component**: kbd spells a shortcut by it, and command-palette, menu and
 * markdown-editor take Mod as Meta (⌘) where it is `'apple'`. The hints write "macOS" and the older name "MacIntel", so
 * the test is in any case; it is anchored, so no other platform's name that holds these letters is taken for Apple's.
 */

/** Which spelling: Apple's symbols, Windows' words, or everyone else's words. */
export type Platform = 'apple' | 'windows' | 'other';

/**
 * The reader's platform, from what the browser reports: `userAgentData.platform` where it exists (Chromium), else the
 * deprecated but universally present `navigator.platform`. iOS and iPadOS count as Apple (an iPad's keyboard has ⌘).
 *
 * @param nav The navigator to read (the element passes its window's)
 * @returns The platform whose spelling to use
 */
export const platformOf = (nav: { readonly platform?: string; readonly userAgentData?: { readonly platform?: string } }): Platform => {
  const reported = nav.userAgentData?.platform || nav.platform || '';
  if (/^(mac|iphone|ipad|ipod|ios)/i.test(reported)) return 'apple';
  if (/^win/i.test(reported)) return 'windows';
  return 'other';
};
