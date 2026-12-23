/**
 * **Texts for a `when` that end open, and ones that only look it.** An engine's `querySelector` takes every one of them: it
 * closes at the end of the text whatever is open. Inside a rule an open one swallows what follows it.
 */
export const OPEN = ['.a:is(.b', '.a[x="b', ".a[x='b", '.a[x=b', '.a /*', '.a:not(.b, :is(.c', ':is(.a, .b', '.a\\'];
/** None of them matches a plain element. */
export const CLOSED = ['.a:is(.b)', '[x="("]', '[x="]"]', `[x='a"b']`, '.a\\(b', '.md\\:w-\\[1px', '[x="a\\"b"]', '[x="a\\\\"]', '.a/* ( */.b', '.a/* " */', ':is(.a, .b:not(.c))', '.a:nth-child(2n + 1)', '.\\31 a', '.a\\28 '];
/** A value with this gate, in the quotes it does not hold, or bare where it holds both: motion's grammar has no escape for them. */
export const gatedBy = (when, start) => {
  const quote = !when.includes("'") ? "'" : !when.includes('"') ? '"' : '';
  return `{ play: 0.2, when: ${quote}${when}${quote}, keyframes: { opacity: '${start}, 1' } }`;
};
