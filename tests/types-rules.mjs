/** CODE-PRINCIPLES §1 Types, read off the syntax tree: what breaks a rule, by rule. No types are resolved, so it is quick. */
import { posix } from 'node:path';
import ts from 'typescript';

const packageOf = (file) => file.split('/src/')[0];
const isTypesFile = (file) => file.endsWith('/types.ts');
const isExported = (node) => node.modifiers?.some((one) => one.kind === ts.SyntaxKind.ExportKeyword) ?? false;
const isDocumented = (node) => ts.getJSDocCommentsAndTags(node).length > 0;

/** One file's types, values and links to other files. `files` are all the paths there are. */
const read = (file, text, files) => {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const target = (spec) => {
    if (!spec.startsWith('.')) return null;
    const path = posix.join(posix.dirname(file), spec);
    return [path.replace(/\.js$/, '.ts'), `${path}.ts`].find((one) => files.has(one)) ?? null;
  };
  const types = new Map();
  const values = new Set();
  const links = [];
  for (const node of sf.statements) {
    if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) types.set(node.name.text, node);
    else if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const isImport = ts.isImportDeclaration(node);
      const named = isImport ? node.importClause?.namedBindings : node.exportClause;
      const list = named && (ts.isNamedImports(named) || ts.isNamedExports(named)) ? named.elements : [];
      links.push({
        node,
        isImport,
        /** Its own file for `export { a }`, null for another package. */
        to: node.moduleSpecifier ? target(node.moduleSpecifier.text) : file,
        isType: isImport ? node.importClause?.isTypeOnly === true : node.isTypeOnly,
        isAll: !isImport && node.exportClause === undefined,
        names: list.map((one) => ({ as: one.name.text, was: (one.propertyName ?? one.name).text, isType: one.isTypeOnly })),
      });
    } else if (node.name?.text) values.add(node.name.text);
    else if (ts.isVariableStatement(node)) for (const one of node.declarationList.declarations) if (ts.isIdentifier(one.name)) values.add(one.name.text);
  }
  return { file, text, sf, types, values, links };
};

/** The names a type is written with, and whether it says a value itself: `typeof x`, or a key made at run time. */
const wordsOf = (node) => {
  const names = new Set();
  let isOfValue = false;
  const visit = (one) => {
    if (ts.isTypeReferenceNode(one) && ts.isIdentifier(one.typeName)) names.add(one.typeName.text);
    if (ts.isExpressionWithTypeArguments(one) && ts.isIdentifier(one.expression)) names.add(one.expression.text);
    if (ts.isTypeQueryNode(one) || ts.isComputedPropertyName(one)) isOfValue = true;
    ts.forEachChild(one, visit);
  };
  visit(node);
  return { names, isOfValue };
};

/** The types a file's exported values name as their methods' `this`: the declarations of whatever is made from those values say them. What a body says stays in it. */
const thisTypesOf = (sf) => {
  const names = new Set();
  const visit = (node) => {
    if (ts.isBlock(node)) return;
    if (ts.isParameter(node) && ts.isIdentifier(node.name) && node.name.text === 'this' && node.type && ts.isTypeReferenceNode(node.type) && ts.isIdentifier(node.type.typeName)) names.add(node.type.typeName.text);
    ts.forEachChild(node, visit);
  };
  for (const node of sf.statements) if (ts.isVariableStatement(node) && isExported(node)) visit(node);
  return names;
};

/**
 * What breaks a rule, by rule, each as `file Name`.
 *
 * @param sources Every source file's text by its path (`packages/x/src/y.ts`).
 * @param isEntry Whether a file is built on its own: what it exports is given out.
 */
export const typeFaults = (sources, isEntry) => {
  const all = new Map([...sources].map(([file, text]) => [file, read(file, text, sources)]));
  /** Where a name of a file is declared: `[file, name]`, through imports and re-exports. */
  const settle = (file, name, seen = new Set()) => {
    const here = all.get(file);
    if (here === undefined || seen.has(`${file} ${name}`)) return null;
    seen.add(`${file} ${name}`);
    if (here.types.has(name)) return [file, name];
    for (const { to, isAll, names } of here.links) {
      if (to === null) continue;
      const one = names.find((each) => each.as === name);
      const found = one ? settle(to, one.was, seen) : isAll ? settle(to, name, seen) : null;
      if (found !== null) return found;
    }
    return null;
  };
  const users = new Map();
  const use = (at, by) => { const id = at.join(' '); (users.get(id) ?? users.set(id, new Set()).get(id)).add(by); };
  const faults = { undocumented: [], outside: [], alone: [], hidden: [], unused: [], and: [], enums: [], declarations: [], any: [], bare: [], inside: [], open: [] };

  for (const { file, sf, links } of all.values()) {
    for (const { to, isType, isAll, names } of links) {
      if (to === null || to === file) continue;
      if (isTypesFile(file) && packageOf(to) === packageOf(file)) faults.inside.push(`${file} ${to}`);
      if (isAll) for (const name of all.get(to).types.keys()) use([to, name], file);
      for (const one of names) {
        const at = settle(to, one.was);
        if (at === null) continue;
        use(at, file);
        if (!isType && !one.isType && !all.get(at[0]).values.has(at[1])) faults.bare.push(`${file} ${one.as}`);
      }
    }
    const visit = (node) => {
      if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && node.qualifier && ts.isIdentifier(node.qualifier)) {
        const to = [node.argument.literal.text].filter((one) => one.startsWith('.')).map((one) => posix.join(posix.dirname(file), one).replace(/\.js$/, '.ts'))[0];
        const at = to && settle(to, node.qualifier.text);
        if (at) use(at, file);
      }
      if (ts.isEnumDeclaration(node)) faults.enums.push(`${file} ${node.name.text}`);
      ts.forEachChild(node, visit);
    };
    visit(sf);
    if (file.endsWith('.d.ts')) faults.declarations.push(file);
  }

  /** Is written with a value of its package, itself or in what it is made of: it stays beside that value. */
  const isBesideValue = (file, node, seen = new Set()) => {
    if (seen.has(node)) return false;
    seen.add(node);
    const { names, isOfValue } = wordsOf(node);
    if (isOfValue) return true;
    const { values, links } = all.get(file);
    return [...names].some((name) => {
      const at = settle(file, name);
      if (at !== null) return isBesideValue(at[0], all.get(at[0]).types.get(at[1]), seen);
      return values.has(name) || links.some(({ to, isImport, names: list }) => isImport && to !== null && list.some((one) => one.as === name && all.get(to).values.has(one.was)));
    });
  };

  for (const { file, text, sf, types } of all.values()) {
    const isShared = /^packages\/shared-/.test(file);
    const thisTypes = thisTypesOf(sf);
    for (const [name, node] of types) {
      const at = `${file} ${name}`;
      if (ts.isInterfaceDeclaration(node) && !node.heritageClauses && !text.slice(node.getFullStart(), node.getStart()).includes('eslint-disable')) faults.open.push(at);
      if (ts.isTypeAliasDeclaration(node) && !node.typeParameters && ts.isIntersectionTypeNode(node.type) && node.type.types.some(ts.isTypeReferenceNode) && node.type.types.some(ts.isTypeLiteralNode)) faults.and.push(at);
      if (!isExported(node)) {
        if (thisTypes.has(name)) faults.hidden.push(at);
        continue;
      }
      if (!isDocumented(node)) faults.undocumented.push(at);
      if (isShared) continue;
      const by = users.get(at)?.size ?? 0;
      if (by === 0 && !isEntry(file)) {
        let said = 0;
        const count = (one) => { if (ts.isIdentifier(one) && one.text === name) said++; ts.forEachChild(one, count); };
        count(sf);
        if (said === 1) faults.unused.push(at);
        else if (!isTypesFile(file) && !thisTypes.has(name)) faults.alone.push(at);
      }
      if (by > 0 && !isTypesFile(file) && !name.endsWith('Options') && !isBesideValue(file, node)) faults.outside.push(at);
    }
    /** `any` says why: a disable for its line, with a reason after it or a comment over it. */
    const lines = text.split('\n');
    const visit = (node) => {
      if (node.kind === ts.SyntaxKind.AnyKeyword) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart()).line;
        const near = lines.slice(Math.max(0, line - 3), line + 1).join('\n');
        if (!/eslint-disable(?:-next)?-line/.test(near) || !(/eslint-disable[^\n]*--\s*\S/.test(near) || /\/\*|\*\/|\/\//.test(lines.slice(Math.max(0, line - 4), line - 1).join('\n')))) faults.any.push(`${file} line ${line + 1}`);
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
  return { faults, types: [...all.values()].reduce((sum, one) => sum + one.types.size, 0) };
};
