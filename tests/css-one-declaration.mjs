/**
 * Whether a CSS text, written as one property's value with other declarations after it, stays that one value: read character by
 * character by CSS Syntax's own steps (strings, comments, escapes, names, `url(`), and shared by the tests that ask it of the server's
 * style writer. It is not the writer's code: a copy of that could only agree with it.
 *
 * Stricter than an engine where the server is, on purpose: a quote, a comment or a bracket left open at the end, a brace anywhere, `<!--` outside brackets,
 * a function's name with an escape in it, and a name that only ends in `url`.
 */
const isSpace = (c) => c === ' ' || c === '\t' || c === '\n';
const isHex = (c) => c !== undefined && /[0-9a-f]/i.test(c);
const isName = (c) => c !== undefined && (/[\w-]/.test(c) || c >= '\x80');

export const isOneDeclaration = (value) => {
  const text = value.replace(/\r\n?|\f/g, '\n').replace(/\0/g, '\uFFFD');
  const open = [];
  let i = 0;
  /** Past the escape at `i`; false where the backslash starts none. */
  const escape = () => {
    if (text[i + 1] === undefined || text[i + 1] === '\n') return false;
    i++;
    if (!isHex(text[i])) return i++, true;
    for (let digits = 0; digits < 6 && isHex(text[i]); digits++) i++;
    if (isSpace(text[i])) i++;
    return true;
  };
  while (i < text.length) {
    const c = text[i];
    if (text.startsWith('/*', i)) {
      i = text.indexOf('*/', i + 2) + 2;
      if (i === 1) return false;
    } else if (text.startsWith('<!--', i)) {
      if (!open.length) return false;
      i += 4;
    } else if (c === '"' || c === "'") {
      for (i++; text[i] !== c; ) {
        if (text[i] === undefined || text[i] === '\n') return false;
        if (text[i] !== '\\') i++;
        else if (text[i + 1] === '\n') i += 2;
        else if (!escape()) return false;
      }
      i++;
    } else if (isName(c) || c === '\\') {
      const start = i;
      let escaped = false;
      while (isName(text[i]) || text[i] === '\\') {
        if (text[i] !== '\\') i++;
        else if (escape()) escaped = true;
        else return false;
      }
      if (text[i] !== '(') continue;
      const name = text.slice(start, i++).toLowerCase();
      const marked = start > 0 && '#@'.includes(text[start - 1]);
      if (escaped || (name.endsWith('url') && (marked || (name !== 'url' && !/^--[\w-]+$/.test(name))))) return false;
      let at = i;
      while (isSpace(text[at])) at++;
      if (name !== 'url' || text[at] === '"' || text[at] === "'") {
        open.push(')');
        continue;
      }
      for (i = at; text[i] !== ')'; ) {
        if (isSpace(text[i])) {
          while (isSpace(text[i])) i++;
          if (text[i] !== ')') return false;
        } else if (text[i] === '\\') {
          if (!escape()) return false;
        } else if (text[i] === undefined || text[i] < ' ' || '"\'(\x7F'.includes(text[i])) return false;
        else i++;
      }
      i++;
    } else {
      if (c === '(') open.push(')');
      else if (c === '[') open.push(']');
      else if (c === ')' || c === ']') {
        if (open.pop() !== c) return false;
      } else if (c === '{' || c === '}' || (!open.length && (c === ';' || c === '!'))) return false;
      i++;
    }
  }
  return open.length === 0;
};
