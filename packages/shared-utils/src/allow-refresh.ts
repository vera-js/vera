import { refreshTarget } from './refresh-target.js';
import { diagnostic, quoted } from './diagnostic.js';
import * as SHARED from './diagnostics.js';

/** What a page allows its bound refreshes: every http(s), blob or other ordinary target, or the ones this answers `true` for. */
export type RefreshRule = true | ((url: URL, element: Element) => boolean);
/**
 * **What `allowRefresh()` returns and the `allowRefresh` option takes**: asked at each write of a bound `content` on a
 * `<meta http-equiv>`, whether that text may be written. `$refresh` marks it (a `$` name, which no bundle renames): the
 * option refuses anything without it, because a bare predicate would be handed the content's text and not its URL, and a
 * bare `true` would allow every scheme. `into` is the document an element not yet inserted is rendered into.
 */
export type RefreshGate = ((content: string, element: Element, into?: Document | null) => boolean) & { readonly $refresh: true };

export const isRefreshGate = (given: unknown): given is RefreshGate => typeof given === 'function' && (given as { $refresh?: unknown }).$refresh === true;

/** A server has no page address: an absolute target reads the same against this, and a relative one is no target. */
const NOWHERE = { URL: 'about:blank', baseURI: 'about:blank' } as Document;
/** Schemes that carry their own document or code: refused whatever the page allows. */
const CARRIES_CODE = /^(?:javascript|data|vbscript):$/;

/**
 * **Lets a page bind the target of its own `<meta http-equiv="refresh">`**, which every tier refuses by default: a refresh
 * navigates with no click, so a value from a visitor there sends every reader away. `allowRefresh(true)` allows any target,
 * `allowRefresh((url, element) => …)` those the function answers `true` for; `url` is where the browser will go
 * (`refreshTarget`). A `javascript:` or `data:` target, another `http-equiv`, an answer that is not `true` (a promise
 * included) and a function that throws are refused. A content that navigates nowhere is written under `true` alone.
 * `@verajs/ssr` serves what `true` allows and refuses under a function: it has no page address to resolve the target against.
 *
 * It is an entry of its own, so a page that never binds a refresh carries none of this.
 */
export const allowRefresh = (rule: RefreshRule): RefreshGate => {
  if (rule !== true && typeof rule !== 'function') throw new TypeError(`allowRefresh: ${__DEV__ ? `expected true or a function, got ${String(rule)}. ` : ''}(refresh-rule)`);
  const refused = (content: string, detail: string): false => {
    console.warn(diagnostic('allowRefresh', '<meta>', 'refresh-refused', __DEV__ && SHARED.refreshRefused(quoted(content), detail)));
    return false;
  };
  const gate = (content: string, element: Element, into?: Document | null): boolean => {
    const equiv = element.getAttribute('http-equiv');
    /** No instruction at all: a `<meta name="description">`'s content. */
    if (equiv === null) return true;
    if (equiv.toLowerCase() !== 'refresh') return refused(content, __DEV__ ? `its http-equiv is ${quoted(equiv)}, not a refresh` : '');
    /**
     * The document the target resolves in, or null where `@verajs/ssr` asks: the one the element will navigate. A template's
     * element is first asked about before it is inserted, while it belongs to this page or to the inert document a `<template>`
     * keeps its content in, which has no window and no address; `into` is then where it is going.
     */
    const own = element.ownerDocument as Document | null;
    const near = own === null || element.isConnected ? own : (into ?? own);
    const doc = near !== null && near.defaultView === null ? document : near;
    const url = refreshTarget(content, doc ?? NOWHERE);
    if (url !== null && CARRIES_CODE.test(url.protocol)) return refused(content, __DEV__ ? `a ${url.protocol} target is never allowed` : '');
    if (rule === true) return true;
    if (doc === null) return refused(content, __DEV__ ? 'a server has no page address to resolve the target against, so it serves a refresh under `allowRefresh(true)` alone' : '');
    if (url === null) return refused(content, __DEV__ ? 'it is not a delay and a URL, so there is no target to ask about' : '');
    try {
      return rule(url, element) === true || refused(content, __DEV__ ? 'the page\'s function did not answer true' : '');
    } catch (error) {
      return refused(content, __DEV__ ? `the page's function threw: ${quoted(String((error as Error)?.message ?? error))}` : '');
    }
  };
  return Object.assign(gate, { $refresh: true as const });
};
