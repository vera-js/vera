/**
 * **What a caught value is reported as: its own code when it brought one, else the caller's.** A refusal that travels
 * as a throw (`engine.ts` `refusal`, `parse.ts`' `ValueError`) names itself with a string `code` and its `args`. An
 * author's action or directive can throw anything else:
 *
 * - a `DOMException`, whose `code` is a NUMBER (12 for the SyntaxError a bad selector throws): taken as it is, the
 *   refusal was filed under `12`, a code no page or table has;
 * - `null` or `undefined`, whose `code` cannot be read at all: the TypeError left the `catch` that was reporting it.
 *
 * In a file of its own because a pack cannot import the engine at run time (`dual.ts` says why), and `interactions`
 * reports a watch's throw as the engine reports a handler's.
 *
 * @param lead What the caller's own sentence says before the message (an attribute's text)
 */
export const thrownRefusal = (error: unknown, fallback: string, ...lead: string[]): [code: string, args: string[]] => {
  const { code, args, message } = Object(error) as { code?: unknown; args?: string[]; message?: unknown };
  const own = typeof code === 'string';
  return [own ? code : fallback, (own && args) || [...lead, String(message ?? error)]];
};
