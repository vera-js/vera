/**
 * **One id counter for every copy of the library.** Each component's bundle inlines this module, so the counter is
 * the one global every copy reads (`Symbol.for('vera.uid')`, as `@verajs/hooks/labeled` and the SSR package do): two
 * copies on one page never mint the same id. Taken once at load, so an id costs one increment. In a module of its own,
 * so a bundle that mints no id carries none of it.
 */
const counter = ((globalThis as Record<symbol, unknown>)[Symbol.for('vera.uid')] ??= { n: 0 }) as { n: number };

/** The next id: the prefix, then the shared count. */
export const nextId = (prefix: string): string => prefix + ++counter.n;
