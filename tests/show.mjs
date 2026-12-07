// Print the checker's annotations for a text file (defaults to the sample essay).
// Usage: node tests/show.mjs [file.txt]
import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = html.split('// BEGIN CHECKER')[1].split('// END CHECKER')[0];
const ctx = {}; vm.createContext(ctx); vm.runInContext(code + ';this.checkDocument = checkDocument;', ctx);
const file = process.argv[2] || new URL('../samples/sample-essay.txt', import.meta.url);
const r = ctx.checkDocument(fs.readFileSync(file, 'utf8'));
for (const e of r.entries) console.log(`${e.index}. (${e.type}, ${e.status}) ${e.annotated}`);
console.log('\nWarnings:', r.warnings.join(' ') || 'none');
console.log('Citations:', r.citations.map(c => `${c.author} (${c.year})${c.matched ? '' : ' [no reference]'}`).join('; ') || 'none');
console.log('Uncited entries:', r.uncitedEntries.join(', ') || 'none');
