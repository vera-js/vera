/**
 * **Two bundles compared modulo ORDER and NAMES**: what a pure move must leave unchanged. Moving code between modules
 * reorders the bundle and can change which short name the minifier gives each binding, so `cmp` fails on a correct move;
 * this reads past exactly those two things and nothing else.
 *
 *   node scripts/bundle-diff.mjs <before.js> <after.js> [--same-program]
 *
 * How: each bundle's top level is cut into units (one per declarator, function, class, statement, and comma operand),
 * and each unit is canonicalized by renaming the bundle's OWN names in order of first appearance (globals, property
 * names, literals, keywords and punctuation kept). The two multisets of units must be equal; a unit on one side only
 * prints as a CHANGE. Matched pairs then map names position by position, and that map must be one-to-one across the
 * whole bundle, so a reference swapped between two bindings is still a change. Units that are structurally identical
 * (several `const x = Symbol()`) are paired the way the rest of the bundle's map agrees with. Exit 0 when the bundles
 * differ only in order and names.
 *
 * `--same-program` is the stricter question, whether both files RUN the same: property names and exports must be equal,
 * not only map one-to-one; every unit that runs something when the module loads must stand in the same order, with all
 * it can reach already defined in both files; the modules it imports or re-exports from must stand in the same order, which
 * is the order they run in; and units no name tells apart are refused, never paired by position.
 *
 * It does not see a function or class that reads its own name (`.name`, `toString()`), which renaming a local changes. None
 * shipped does: every `.name` and `toString` in the 231 production bundles (searched 2026-12-22) reads data, a node, an
 * error or something the page passed in.
 */
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** Is this identifier a NAME (a property or member name), which renaming must keep? */
const isName = (id) => {
  const p = id.parent;
  return (
    (ts.isPropertyAccessExpression(p) && p.name === id) ||
    (ts.isPropertyAssignment(p) && p.name === id) ||
    ((ts.isMethodDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isPropertyDeclaration(p)) && p.name === id) ||
    (ts.isExportSpecifier(p) && p.name === id && p.propertyName !== undefined) ||
    ts.isLabeledStatement(p) ||
    ts.isBreakOrContinueStatement(p)
  );
};

/**
 * The bundle parsed AND bound, as an in-memory JavaScript program with no lib: each identifier resolves to the symbol it
 * names, so a local that SHADOWS a top-level binding (the minifier reuses short names) is a different name, and a global
 * (`Map`, `Reflect`), which resolves to nothing, keeps its text.
 */
const bound = (file) => {
  const text = readFileSync(file, 'utf8');
  const name = '/bundle.js';
  const options = { allowJs: true, noLib: true, noResolve: true, types: [], target: ts.ScriptTarget.Latest, module: ts.ModuleKind.ESNext };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (f, language) => (f === name ? ts.createSourceFile(f, text, language, true, ts.ScriptKind.JS) : undefined);
  host.fileExists = (f) => f === name;
  host.readFile = (f) => (f === name ? text : undefined);
  const program = ts.createProgram([name], options, host);
  return { sf: program.getSourceFile(name), checker: program.getTypeChecker() };
};

/** Defining it runs nothing here: a function, a constant, or no value. An export list names bindings; the modules an import or a re-export loads are compared by their own order. */
const inert = (node) => {
  if (ts.isFunctionDeclaration(node) || ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return true;
  if (!ts.isVariableDeclaration(node) || !ts.isIdentifier(node.name)) return false;
  const value = node.initializer;
  if (value === undefined || ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return true;
  const plain = (v) => ts.isLiteralExpression(v) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(v.kind);
  return plain(value) || ((ts.isPrefixUnaryExpression(value) || ts.isVoidExpression(value)) && plain(value.operand ?? value.expression));
};

/**
 * A unit's canonical key, the names it must share one-to-one with the other bundle, and its text. Two namespaces, each
 * renamed in order of first appearance: bindings, by the SYMBOL they resolve to, and property names (`#`), by text,
 * because the production build mangles properties too, in an order-dependent way. Top-level bindings and every property
 * name must then map one-to-one across the whole bundle (a property renamed in one place only is a change); a local
 * binding is renamed freely inside its unit.
 */
const canonical = (sf, checker, node, prefix, topSymbols, defines = []) => {
  const local = new Map();
  const names = [];
  const binding = (id, symbol) => {
    if (!local.has(symbol)) {
      local.set(symbol, '$' + local.size);
      if (topSymbols.has(symbol)) names.push('b:' + id.text);
    }
    return local.get(symbol);
  };
  const property = (text) => {
    const key = 'p:' + text;
    if (!local.has(key)) {
      local.set(key, '#' + local.size);
      names.push(key);
    }
    return local.get(key);
  };
  const parts = [prefix];
  const walk = (n) => {
    /** A doc comment is a child node in TypeScript's tree: comments are never part of a unit. */
    if (n.kind >= ts.SyntaxKind.FirstJSDocNode && n.kind <= ts.SyntaxKind.LastJSDocNode) return;
    if (ts.isShorthandPropertyAssignment(n)) {
      /** `{x}` is `{x: x}`: the minifier writes either, depending on what x is named. */
      const value = checker.getShorthandAssignmentValueSymbol(n);
      parts.push(property(n.name.text), ':', value ? binding(n.name, value) : n.name.text);
      return;
    }
    if (ts.isExportSpecifier(n) && n.propertyName === undefined) {
      /** `export{x}` is `export{x as x}`: what it exports keeps its name when the binding is renamed. */
      const value = checker.getExportSpecifierLocalTargetSymbol(n);
      parts.push(value ? binding(n.name, value) : n.name.text, 'as', property(n.name.text));
      return;
    }
    if (ts.isIdentifier(n)) {
      if (isName(n)) parts.push(property(n.text));
      else {
        const symbol = checker.getSymbolAtLocation(n);
        parts.push(symbol ? binding(n, symbol) : n.text);
      }
      return;
    }
    if (n.getChildCount(sf) === 0) {
      parts.push(n.getText(sf));
      return;
    }
    for (const c of n.getChildren(sf)) walk(c);
  };
  walk(node);
  return { key: parts.join(' '), names, text: node.getText(sf), inert: inert(node), hoisted: ts.isFunctionDeclaration(node) || ts.isImportDeclaration(node) || ts.isExportDeclaration(node), defines };
};

const units = (file) => {
  const { sf, checker } = bound(file);
  /** The symbols the top level itself binds (declarators, functions, classes, imports). */
  const topSymbols = new Set();
  const top = (nameNode) => {
    if (ts.isIdentifier(nameNode)) {
      const symbol = checker.getSymbolAtLocation(nameNode);
      if (symbol) topSymbols.add(symbol);
    } else if (ts.isObjectBindingPattern(nameNode) || ts.isArrayBindingPattern(nameNode)) for (const e of nameNode.elements) if (!ts.isOmittedExpression(e)) top(e.name);
  };
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) top(d.name);
    else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) top(st.name);
    else if (ts.isImportDeclaration(st) && st.importClause) {
      const c = st.importClause;
      if (c.name) top(c.name);
      if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) top(c.namedBindings.name);
      if (c.namedBindings && ts.isNamedImports(c.namedBindings)) for (const e of c.namedBindings.elements) top(e.name);
    }
  }
  const out = [];
  const add = (node, prefix = '') => {
    const bindings = (name) => (name === undefined ? [] : ts.isIdentifier(name) ? ['b:' + name.text] : name.elements.flatMap((e) => bindings(e.name)));
    out.push(canonical(sf, checker, node, prefix, topSymbols, bindings(node.name)));
  };
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) {
      const kind = st.declarationList.flags & ts.NodeFlags.Const ? 'const' : st.declarationList.flags & ts.NodeFlags.Let ? 'let' : 'var';
      for (const d of st.declarationList.declarations) add(d, kind + ' ');
    } else if (ts.isExpressionStatement(st)) {
      const operands = [];
      const flatten = (e) => (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.CommaToken ? (flatten(e.left), flatten(e.right)) : operands.push(e));
      flatten(st.expression);
      for (const e of operands) add(e, 'expr ');
    } else add(st);
  }
  /** Every module it loads, in the order they are first named: that is the order they run in. */
  const modules = sf.statements.flatMap((st) => ((ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier ? [st.moduleSpecifier.text] : []));
  return { list: out, modules: [...new Set(modules)] };
};

const [a, b, mode] = process.argv.slice(2);
if (!a || !b || (mode !== undefined && mode !== '--same-program')) throw new Error('usage: node scripts/bundle-diff.mjs <before.js> <after.js> [--same-program]');
const strict = mode !== undefined;
const { list: ua, modules: ma } = units(a);
const { list: ub, modules: mb } = units(b);
const group = (list) => {
  const m = new Map();
  for (const u of list) (m.get(u.key) ?? m.set(u.key, []).get(u.key)).push(u);
  return m;
};
const ga = group(ua);
const gb = group(ub);

const forward = new Map();
const backward = new Map();
const conflicts = [];
let matched = 0;
const fits = (x, y) => x.names.every((n, i) => (forward.get(n) ?? y.names[i]) === y.names[i] && (backward.get(y.names[i]) ?? n) === n);
const pair = (x, y) => {
  matched++;
  x.pair = y;
  x.names.forEach((n, i) => {
    const m = y.names[i];
    if (strict && n !== m && n.startsWith('p:')) conflicts.push(`a property name: ${n} → ${m}`);
    if ((forward.has(n) && forward.get(n) !== m) || (backward.has(m) && backward.get(m) !== n)) conflicts.push(`a name maps two ways: ${n} → ${m} (already ${forward.get(n) ?? '?'} ← ${backward.get(m) ?? '?'})`);
    forward.set(n, m);
    backward.set(m, n);
  });
};
/** Phase 1: a key unique on both sides pairs at once and fixes names. */
for (const [key, xs] of ga) {
  const ys = gb.get(key);
  if (xs.length === 1 && ys?.length === 1) {
    pair(xs.pop(), ys.pop());
  }
}
/** Phase 2: an ambiguous group pairs a unit with the ONE candidate the map allows, until nothing more is decided. */
for (let progress = true; progress; ) {
  progress = false;
  for (const [key, xs] of ga) {
    const ys = gb.get(key) ?? [];
    for (const x of [...xs]) {
      const fitting = ys.filter((y) => fits(x, y));
      if (fitting.length === 1) {
        pair(x, fitting[0]);
        xs.splice(xs.indexOf(x), 1);
        ys.splice(ys.indexOf(fitting[0]), 1);
        progress = true;
      }
    }
  }
}
/** Phase 3: what no name constrains pairs in order; anything left over exists on one side only. */
const onlyA = [];
const refused = [];
for (const [key, xs] of ga) {
  const ys = gb.get(key) ?? [];
  if (strict && ys.length > 1 && xs.length > 1) refused.push(`${xs.length} units nothing tells apart: ${xs[0].text.slice(0, 80)}`);
  while (xs.length && ys.length) pair(xs.shift(), ys.shift());
  onlyA.push(...xs);
}
const onlyB = [...gb.values()].flat();

console.log(`${a}: ${ua.length} units; ${b}: ${ub.length} units; ${matched} matched`);
const show = (u) => (u.text.length > 300 ? `${u.text.slice(0, 300)}…` : u.text);
for (const u of onlyA) console.log(`CHANGE, only in ${a}:\n  ${show(u)}`);
for (const u of onlyB) console.log(`CHANGE, only in ${b}:\n  ${show(u)}`);
/** What runs when the module loads, in order; and nothing it can reach may still be undefined at that point. */
const early = (list) => {
  const definer = new Map(list.flatMap((u) => u.defines.map((name) => [name, u])));
  for (const [at, unit] of list.entries()) {
    if (unit.inert) continue;
    const seen = new Set([unit]);
    for (const u of seen) for (const name of u.names) if (definer.has(name)) seen.add(definer.get(name));
    for (const u of seen) if (list.indexOf(u) > at && !u.hoisted) refused.push(`a unit that runs before something it can reach: ${unit.text.slice(0, 80)}`);
  }
};
if (strict && !onlyA.length && !onlyB.length) {
  const runs = ub.filter((u) => !u.inert);
  if (ua.filter((u) => !u.inert).some((u, i) => u.pair !== runs[i])) conflicts.push('what runs at the top level stands in another order');
  if (ma.join('\n') !== mb.join('\n')) conflicts.push(`the modules it loads stand in another order: ${ma.join(', ')} → ${mb.join(', ')}`);
  early(ua);
  early(ub);
}
for (const c of conflicts) console.log(`CHANGE, ${c}`);
for (const each of refused) console.log(`REFUSED, ${each}`);
const clean = !onlyA.length && !onlyB.length && !conflicts.length && !refused.length;
console.log(clean ? (strict ? 'THE SAME PROGRAM' : 'ORDER AND NAMES ONLY') : strict ? 'NOT SHOWN to be the same program' : `NOT a pure move: ${onlyA.length + onlyB.length} unit(s), ${conflicts.length} name conflict(s)`);
process.exit(clean ? 0 : 1);
