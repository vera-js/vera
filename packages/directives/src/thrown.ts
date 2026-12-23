/**
 * **What a caught value is reported as: its own code when we threw it, else `directive-threw`.** A refusal can travel as a
 * throw, and an author's action, getter or directive can throw anything at all. The two are told apart by marks of our
 * own, not by the code: an author's error often has a string `code` (`ENOENT`, `ERR_NETWORK`), which filed the refusal
 * under a name no page or table has. No `instanceof`, since two bundles hold two classes. A refusal of ours holds
 * either
 *
 * - `refused`, its sentence's arguments (`engine.ts` `refusal`); not `args`, which other libraries' errors have too;
 * - or `at`, the parser's index into the attribute's text (`ValueError`), and only where the caller was parsing one. So
 *   a handler that parsed and then threw is not said to have failed to parse.
 *
 * **It never throws itself**, or the value would leave the `catch` that is reporting it: `null` has no `code` to read,
 * an object with no prototype has no text, and a getter can do anything.
 *
 * In a file of its own because a pack cannot import the engine at run time (`dual.ts` says why), and `interactions`
 * reports a watch's throw as the engine reports a handler's.
 *
 * @param raw The attribute's text, where the caller parses it: a parse failure is said with it
 */
export const thrownRefusal = (error: unknown, raw?: string): [code: string, args: string[]] => {
  /** Said of what gives no text of its own. */
  let text = typeof error as string;
  try {
    const { code, refused, at, message } = Object(error) as { code?: unknown; refused?: unknown; at?: unknown; message?: unknown };
    text = String(message ?? error);
    if (typeof code === 'string') {
      if (Array.isArray(refused)) return [code, refused];
      if (raw !== undefined && typeof at === 'number') return [code, [raw, text]];
      /** The author's own code is worth reading, and many messages already begin with it. */
      if (__DEV__ && !text.includes(code)) text = `${code}: ${text}`;
    }
  } catch {
    /** Reported by its type. */
  }
  return ['directive-threw', [text]];
};
