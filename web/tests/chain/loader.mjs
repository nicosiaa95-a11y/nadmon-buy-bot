// Resolver minimo (nessuna dipendenza): `@/x` → `src/x`; import relativi senza estensione →
// `.ts` o `index.ts`, come fa il bundler di Next.
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');

export async function resolve(spec, ctx, next) {
  let base = null;
  if (spec.startsWith('@/')) base = path.join(SRC, spec.slice(2));
  else if ((spec === '.' || spec === '..' || spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL?.startsWith('file:'))
    base = path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), spec);
  if (base) {
    for (const f of [base, `${base}.ts`, path.join(base, 'index.ts')]) {
      if (existsSync(f) && statSync(f).isFile()) return next(pathToFileURL(f).href, ctx);
    }
  }
  return next(spec, ctx);
}
