/** A module's own imports, and the calls it makes to what it imported. `open`: an `import()` of a computed name, which may load anything. `tags`: the elements it defines, by a name written out. */
export type Source = { imports: Import[]; calls: Call[]; open: boolean; tags: string[] };
/** One `import`, `import()` or re-export of a module. */
export type Import = {
  from: string;
  /** Where the statement or the `import()` starts. */
  at: number;
  /** `import('…')`: run when the line is, where a static one runs before the module. */
  dynamic: boolean;
  /** `*` for a whole namespace, `default` for the default. None for a re-export, or an import for its effect alone. */
  names: Name[];
};
/** `onlyCalled`: the file does nothing with it but call it, so its calls are all there is. */
export type Name = { imported: string; local: string; onlyCalled: boolean };
/** `init(this, { mode: 'open' })`, by what it was imported as and from where. `list`: where the first argument is an array of imported names alone, each as it is or called with nothing but objects written there, what each is. */
export type Call = { from: string; name: string; at: number; args: (Options | undefined)[]; list: { from: string; name: string }[] | undefined };
/** An object literal passed to a call. `open`: it also holds a spread or a computed key, which cannot be read. */
export type Options = { at: number; open: boolean; keys: { name: string; at: number }[] };
/** Reads one module's text, or throws what the parser throws. */
export type Read = (text: string, file: string) => Source;

type Node = { type: string; start: number; [key: string]: unknown };
type Parser = { parse(text: string, options: object): unknown };

const isNode = (value: unknown): value is Node => typeof (value as Node | null)?.type === 'string';
/** A specifier or a key written as text: `'a'`, or a template with no holes. */
const textOf = (node: unknown): string | undefined => {
  if (!isNode(node)) return undefined;
  if (node.type === 'StringLiteral') return node['value'] as string;
  const quasis = node.type === 'TemplateLiteral' ? (node['quasis'] as { value: { cooked: string } }[]) : [];
  return quasis.length === 1 ? quasis[0]!.value.cooked : undefined;
};
const nameOf = (node: unknown): string => ((node as Node)['name'] as string | undefined) ?? textOf(node) ?? '';
/** `x as T`, `x satisfies T`, `x!` and `(x)` are `x`. */
const bare = (node: unknown): unknown => {
  let inner = node;
  while (isNode(inner) && /^(?:TS(?:As|Satisfies|NonNull)Expression|ParenthesizedExpression)$/.test(inner.type)) inner = inner['expression'];
  return inner;
};

const optionsOf = (argument: unknown): Options | undefined => {
  const node = bare(argument);
  if (!isNode(node) || node.type !== 'ObjectExpression') return undefined;
  const options: Options = { at: node.start, open: false, keys: [] };
  for (const property of node['properties'] as Node[]) {
    const name = property['computed'] || property.type === 'SpreadElement' ? '' : nameOf(property['key']);
    if (name) options.keys.push({ name, at: property.start });
    else options.open = true;
  }
  return options;
};

/** The names a parameter or a declaration binds. */
const bound = (pattern: unknown, into: Set<string>): void => {
  if (!isNode(pattern)) return;
  if (pattern.type === 'Identifier') into.add(pattern['name'] as string);
  for (const key of ['left', 'argument', 'value', 'parameter']) bound(pattern[key], into);
  for (const key of ['properties', 'elements']) for (const each of (pattern[key] as unknown[] | undefined) ?? []) bound(each, into);
};

const reader = ({ parse }: Parser): Read => (text, file) => {
  const typed = /\.[cm]?tsx?$/.test(file);
  const plugins = [...(typed ? ['typescript'] : []), ...(/\.[cm]?ts$/.test(file) ? [] : ['jsx']), 'decorators', 'decoratorAutoAccessors'];
  const root = parse(text, { sourceType: 'unambiguous', errorRecovery: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, plugins });
  const imports: Import[] = [];
  let open = false;
  const tags: string[] = [];
  const called: { callee: Node; node: Node }[] = [];
  /** **Every name declared in the file, in any scope**: a call of one that is also an import may be either, so it is not read. */
  const declared = new Set<string>();
  /** How often each name is written outside an import, and how often as what is called. */
  const written = new Map<string, number>();
  const rest: unknown[] = [root];
  while (rest.length > 0) {
    const node = rest.pop();
    if (Array.isArray(node)) rest.push(...node);
    if (!isNode(node)) continue;
    if (node.type === 'Identifier') written.set(nameOf(node), (written.get(nameOf(node)) ?? 0) + 1);
    const source = textOf(node['source']);
    if (node.type === 'ImportDeclaration' && source !== undefined) {
      if (node['importKind'] === 'type' || node['importKind'] === 'typeof') continue;
      const names = (node['specifiers'] as Node[])
        .filter((each) => each['importKind'] !== 'type' && each['importKind'] !== 'typeof')
        .map((each) => ({ imported: each.type === 'ImportNamespaceSpecifier' ? '*' : each.type === 'ImportDefaultSpecifier' ? 'default' : nameOf(each['imported']), local: nameOf(each['local']), onlyCalled: false }));
      imports.push({ from: source, at: node.start, dynamic: false, names });
      continue;
    }
    if (/^Export(?:Named|All)Declaration$/.test(node.type) && source !== undefined && node['exportKind'] !== 'type') imports.push({ from: source, at: node.start, dynamic: false, names: [] });
    /** Version 8's node, and version 7's call of `import`. */
    const callee = bare(node['callee']);
    const isImport = node.type === 'ImportExpression' || (isNode(callee) && callee.type === 'Import');
    const asked = isImport ? textOf(node['source'] ?? (node['arguments'] as unknown[])[0]) : undefined;
    if (asked !== undefined) imports.push({ from: asked, at: node.start, dynamic: true, names: [] });
    else if (isImport) open = true;
    if (node.type === 'CallExpression' && isNode(callee)) {
      called.push({ callee, node });
      const [first] = node['arguments'] as unknown[];
      /** `customElements.define('x-a', …)`, `window.` before it or not, and core's `define({ tag: 'x-a' })`. */
      const isRegistry = callee.type === 'MemberExpression' && nameOf(callee['property']) === 'define' && [callee['object'], (callee['object'] as Node)['property']].some((each) => isNode(each) && each['name'] === 'customElements');
      const literal = bare(first);
      const named = isNode(literal) && literal.type === 'ObjectExpression' ? (literal['properties'] as Node[]).find((each) => !each['computed'] && isNode(each['key']) && nameOf(each['key']) === 'tag')?.['value'] : undefined;
      const tag = isRegistry ? textOf(first) : textOf(named);
      if (tag) tags.push(tag.toLowerCase());
    }
    if (node.type === 'VariableDeclarator') bound(node['id'], declared);
    else if (/^(?:Function|Class|TSEnum)/.test(node.type) && node['id']) bound(node['id'], declared);
    if (node.type === 'CatchClause') bound(node['param'], declared);
    for (const each of (node['params'] as unknown[] | undefined) ?? []) bound(each, declared);
    for (const key in node) if (!/^(?:loc|extra|tokens|errors|comments|leadingComments|trailingComments|innerComments)$/.test(key)) rest.push(node[key]);
  }

  const known = new Map<string, { from: string; imported: string }>();
  for (const { from, names } of imports) for (const { imported, local } of names) if (!declared.has(local)) known.set(local, { from, imported });
  for (const { names } of imports) for (const name of names) name.onlyCalled = written.get(name.local) === called.filter(({ callee }) => callee.type === 'Identifier' && nameOf(callee) === name.local).length;
  const listOf = (node: unknown): Call['list'] => {
    if (!isNode(node) || node.type !== 'ArrayExpression') return undefined;
    const list: Call['list'] = [];
    for (const each of node['elements'] as unknown[]) {
      const isMade = isNode(each) && each.type === 'CallExpression' && (each['arguments'] as unknown[]).every((given) => isNode(given) && given.type === 'ObjectExpression');
      const item = isMade ? each['callee'] : each;
      const origin = isNode(item) && item.type === 'Identifier' ? known.get(nameOf(item)) : undefined;
      if (!origin || origin.imported === '*') return undefined;
      list.push({ from: origin.from, name: origin.imported });
    }
    return list;
  };
  const calls: Call[] = [];
  for (const { callee, node } of called) {
    const isMember = callee.type === 'MemberExpression' && !callee['computed'];
    const origin = known.get(nameOf(isMember ? callee['object'] : callee));
    /** `core.init()` of a namespace, `init()` of a name, and never a method of what was imported. */
    if (!origin || isMember !== (origin.imported === '*')) continue;
    calls.push({ from: origin.from, name: isMember ? nameOf(callee['property']) : origin.imported, at: node.start, args: (node['arguments'] as unknown[]).map(optionsOf), list: listOf((node['arguments'] as unknown[])[0]) });
  }
  const inOrder = (a: { at: number }, b: { at: number }): number => a.at - b.at;
  return { imports: imports.sort(inOrder), calls: calls.sort(inOrder), open, tags };
};

/**
 * **What reads source, when the project has it.** The parser is an optional peer: without it a run still reads pages, import
 * maps and the lockfile, and lists the modules it did not read. Any other failure to load it is thrown.
 */
export const sourceReader = async (load: () => Promise<unknown> = () => import('@babel/parser' as string)): Promise<Read | undefined> => {
  try {
    return reader((await load()) as Parser);
  } catch (error) {
    if ((error as { code?: string }).code === 'ERR_MODULE_NOT_FOUND') return undefined;
    throw error;
  }
};
