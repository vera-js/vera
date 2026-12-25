/** The types that more than one file of the package uses, or that it gives out. */

/**
 * **`resource(source)` — async data as a reactive cell** (Brian 2026-10-22; the design: DOCS `resource`).
 *
 * ```js
 * define('x-user', (host) => {
 *   const user = resource((signal) => fetchUser(host.id, { signal }));
 *   return () => user.loading ? html`<p>loading…</p>` : user.error ? html`<p>couldn't load</p>` : html`<h2>${user.value.name}</h2>`;
 * });
 * ```
 *
 * - **One cell:** `loading`, `value`, `error`, `refreshing`. A store, so a render that reads it repaints when it
 *   settles. First load: `loading` true. A refetch keeps the previous `value` visible with `refreshing` true. An error
 *   after a value keeps the value (stale-while-error) and sets `error`.
 * - **The races are inside it.** The source runs TRACKED for its synchronous part (up to its first `await`); when what it
 *   read changes, the previous request's `AbortSignal` fires and the source runs again, and only the LATEST request
 *   ever writes. An aborted request's rejection is not an error. A source that throws synchronously is an `error`; one
 *   that returns a plain value settles at once.
 * - **Owned by its component:** created in a setup (a hook, so it throws by code outside one — in a render too). Its
 *   first request starts as the component sets up (its first pass), not a frame later. Removal aborts the request in
 *   flight and drops a late result.
 * - **On a server it does not fetch** (`$ss(0)`, the server turn): it renders `loading`, and the client fetches. The
 *   server handoff — waiting, the data in the page, hydration seeded from it — comes later and will use `key`, reserved
 *   for it today.
 * - **Not a thenable**, on purpose: an async setup that returned or awaited it would otherwise be joined as the setup,
 *   and a server would wait for it.
 * - Its hook runs at priority 76, after effects: a cross-window move re-runs effects and skips 76, so it never refetches.
 */
export type State<T> =
  | { readonly loading: true; readonly refreshing: false; readonly value: undefined; readonly error: undefined }
  | { readonly loading: false; readonly refreshing: boolean; readonly value: T; readonly error: undefined }
  | { readonly loading: false; readonly refreshing: boolean; readonly value: T | undefined; readonly error: NonNullable<unknown> };

/** What `resource()` answers: the store's own state of it. */
export type Resource<T> = State<T>;
