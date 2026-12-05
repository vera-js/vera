/**
 * Whether the page runs on one of Apple's platforms, where a shortcut's Mod is Meta (⌘) and not Control. By the client
 * hints first (Chromium: "macOS"), else the older name ("MacIntel", "iPhone", "iPad", "iPod"; iPadOS Safari says
 * "MacIntel"). Any case: the hints write "macOS" and the older name "Mac", and none of either's other values (Windows,
 * Linux, Android, Chrome OS, Chromium OS, Win32, Linux x86_64) holds these words.
 */
export const isApple = (win: Window): boolean => {
  const nav = win.navigator as Navigator & { userAgentData?: { platform?: string } };
  return /mac|iphone|ipad|ipod|ios/i.test(nav.userAgentData?.platform || nav.platform || '');
};
