// Genera i client TypeScript (Kit) dei programmi JAR dagli IDL di Anchor (target/idl).
// Uso: npm run codegen (dopo `anchor build`). L'output è versionato in src/clients.
import { readFileSync, rmSync } from 'node:fs';
import { createFromRoot } from 'codama';
import { rootNodeFromAnchor } from '@codama/nodes-from-anchor';
import { renderVisitor } from '@codama/renderers-js';

const PROGRAMS = ['jar_governance', 'jar_vault', 'jar_factory', 'jar_tax_engine', 'jar_launchpad'];
const root = new URL('..', import.meta.url).pathname;

for (const name of PROGRAMS) {
  const idl = JSON.parse(readFileSync(`${root}../target/idl/${name}.json`, 'utf8'));
  const out = `${root}src/clients/${name}`;
  rmSync(out, { recursive: true, force: true });
  const codama = createFromRoot(rootNodeFromAnchor(idl));
  await codama.accept(renderVisitor(out, { generatedFolder: '.', syncPackageJson: false, formatCode: false }));
  console.log(`client generato: src/clients/${name}`);
}
