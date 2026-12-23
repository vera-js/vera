/**
 * **The `shortcut` attribute read** ("mod+k"): whether a key press is it. Pure.
 */
import { shortcutPress, type Shortcut } from '@verajs/components-utils';

/** The text's shortcut, or null when it is none, a key with no Ctrl, Alt or Meta among them: the palette is heard while somebody types. */
export const parseShortcut = (written: string, apple: boolean): Shortcut | null => shortcutPress(written, apple);
