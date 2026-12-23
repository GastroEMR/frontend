/**
 * Writes `src/dummy-data/shapes.json`: every SDK endpoint with its response
 * type and status, and the fields of each of those types. The dummy API fills a record
 * from it, so a screen never meets a missing field.
 *
 * Rerun after `npm run sdk:gen`: node scripts/dummy-shapes.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const SDK = 'src/sdk';
const OUT = 'src/dummy-data/shapes.json';
const files = fs.readdirSync(SDK).filter((f) => f.endsWith('.ts')).map((f) => path.join(SDK, f));
const program = ts.createProgram(files, {
  strict: true, skipLibCheck: true, noEmit: true, jsx: ts.JsxEmit.ReactJSX, types: ['vite/client'],
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
});
const checker = program.getTypeChecker();
const types = {};

/** 's' | 'n' | 'b' | '*' | { e: enum values } | { a: item } | { r: type name } | { o: fields } | { m: map value }; `null: 1` when nullable. */
function shapeOf(type) {
  const parts = type.isUnion() ? type.types : [type];
  const solid = parts.filter((t) => !(t.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined)));
  const nullable = parts.some((t) => t.flags & ts.TypeFlags.Null);
  const shape = solidShape(solid);
  if (!nullable) return shape;
  return typeof shape === 'string' ? { t: shape, null: 1 } : { ...shape, null: 1 };
}

function solidShape(parts) {
  if (parts.length === 0) return '*';
  if (parts.every((t) => t.flags & ts.TypeFlags.BooleanLike)) return 'b';
  if (parts.every((t) => t.isStringLiteral() || t.isNumberLiteral())) return { e: parts.map((t) => t.value) };
  const [t] = parts;
  if (t.flags & ts.TypeFlags.StringLike) return 's';
  if (t.flags & ts.TypeFlags.NumberLike) return 'n';
  if (checker.isArrayType(t)) return { a: shapeOf(checker.getTypeArguments(t)[0]) };
  if (!(t.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection))) return '*';
  const name = (t.aliasSymbol ?? t.symbol)?.name;
  if (name === 'Blob') return 'blob';
  if (name && !name.startsWith('__')) {
    if (!(name in types)) {
      types[name] = null; // reserved first: types refer to each other
      types[name] = fieldsOf(t);
    }
    return { r: name };
  }
  return fieldsOf(t);
}

function fieldsOf(type) {
  const index = type.getStringIndexType();
  const props = type.getProperties();
  if (index && props.length === 0) return { m: shapeOf(index) };
  return { o: Object.fromEntries(props.map((p) => [p.name, shapeOf(checker.getTypeOfSymbol(p))])) };
}

const endpoints = [];
for (const file of files) {
  const source = program.getSourceFile(file);
  const text = source.getFullText();
  const exported = new Map(checker.getExportsOfModule(checker.getSymbolAtLocation(source)).map((s) => [s.name, s]));
  for (const [, name, method] of text.matchAll(/export const (\w+) = async \([\s\S]*?method: '(\w+)'/g)) {
    const cap = name[0].toUpperCase() + name.slice(1);
    const urlFn = text.slice(text.indexOf(`export const get${cap}Url = `));
    const url = urlFn.slice(0, urlFn.indexOf('\n}\n')).match(/`(\/api[^`?]*)`/)?.[1].replace(/\$\{(\w+)\}/g, ':$1');
    const success = [...exported.keys()].find((k) => new RegExp(`^${name}Response2\\d\\d$`).test(k));
    if (!url || !success) { console.warn('skipped', name); continue; }
    const response = checker.getDeclaredTypeOfSymbol(exported.get(success));
    endpoints.push([method, url, shapeOf(checker.getTypeOfSymbol(response.getProperty('data'))), Number(success.slice(-3))]);
  }
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify({ endpoints, types })}\n`);
console.log(`${endpoints.length} endpoints, ${Object.keys(types).length} types -> ${OUT}`);
