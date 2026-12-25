import { createStore, effect, inserts, untrack } from '@verajs/core';
import type { Resource } from './types.js';
export type { Resource } from './types.js';

type Writable<T> = { loading: boolean; refreshing: boolean; value: T | undefined; error: unknown };

/** The options of `resource()`. */
export type ResourceOptions = {
  /**
   * **Reserved**: accepted and not read yet, so passing it changes nothing today. It will name this resource for the
   * server-to-client data handoff (planned with the rebuilt SSR pipeline), where a conditional resource could shift the
   * order the server and the client meet resources in.
   */
  key?: string;
};

export const resource = <T>(source: (signal: AbortSignal) => T | PromiseLike<T>, options?: ResourceOptions): Resource<T> => {
  const cell = createStore<Writable<T>>({ loading: true, refreshing: false, value: undefined, error: undefined });
  /** Accepted, not read yet: reserved for keying server data in a server-to-client handoff that is not built. */
  void options;
  /** A server turn starts no request nobody waits for (the turn's depth is truthy inside one). */
  if ((inserts as unknown as { $ss?: (delta: number) => unknown }).$ss?.(0)) return cell as Resource<T>;
  effect(() => {
    const controller = new AbortController();
    /** This run's request is current until its cleanup — the next run, or the component's removal. */
    let current = true;
    const settle = (ok: boolean, value: unknown) => {
      if (!current) return;
      cell.loading = false;
      cell.refreshing = false;
      if (ok) {
        cell.value = value as T;
        cell.error = undefined;
      } else cell.error = value;
    };
    /** Untracked: a read of its own cell here would subscribe the source to its own result — a refetch loop. */
    untrack(() => {
      if (!cell.loading) cell.refreshing = true;
    });
    let out: T | PromiseLike<T>;
    try {
      out = source(controller.signal);
    } catch (error) {
      untrack(() => settle(false, error));
      return () => { current = false; };
    }
    if (out !== null && typeof (out as PromiseLike<T> | undefined)?.then === 'function')
      (out as PromiseLike<T>).then((value) => settle(true, value), (error) => settle(false, error));
    else untrack(() => settle(true, out));
    return () => {
      current = false;
      controller.abort();
    };
  }, { priority: 76 });
  return cell as Resource<T>;
};
