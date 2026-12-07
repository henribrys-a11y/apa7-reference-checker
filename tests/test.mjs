// Dependency-free tests for the checker in index.html. Usage: node tests/test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';

const read = p => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const html = read('../index.html');
const code = html.split('// BEGIN CHECKER')[1].split('// END CHECKER')[0];
const ctx = {}; vm.createContext(ctx); vm.runInContext(code + '; this.checkDocument = checkDocument; this.rewriteEntry = rewriteEntry; this.rewriteDocument = rewriteDocument; this.referenceSegments = referenceSegments; this.docxXmlToText = docxXmlToText;', ctx);
const check = text => JSON.parse(JSON.stringify(ctx.checkDocument(text)));
const rewrite = text => JSON.parse(JSON.stringify(ctx.rewriteDocument(text)));
const rewriteEntry = text => JSON.parse(JSON.stringify(ctx.rewriteEntry(text)));
const sample = read('../samples/sample-essay.txt').trim();

let failures = 0;
function test(name, fn) {
  try { const info = fn(); console.log(`PASS ${name}${info ? ': ' + info : ''}`); }
  catch (e) { failures++; console.log(`FAIL ${name}: ${e.message}`); }
}
const labels = r => r.entries.flatMap(e => e.tags.map(t => t.label));
const has = (r, label) => labels(r).some(l => l.startsWith(label));
const refs = (...lines) => 'References\n\n' + lines.join('\n');
const info = r => `${r.entries.length} entries, ${r.summary.missingCount} missing, ${r.summary.checkCount} checks`;

// 1. The sample essay (file and built-in button text) covers every planned error
test('built-in Load sample text matches samples/sample-essay.txt', () => {
  const m = /<script type="text\/plain" id="sample-text">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(m, 'sample-text block exists');
  assert.equal(m[1].trim(), sample);
});
test('sample essay flags every acceptance-checklist error', () => {
  const r = check(sample);
  const byIndex = n => r.entries[n - 1].tags.map(t => t.label);
  assert.equal(r.entries.length, 11);
  assert.ok(byIndex(9).includes('year'), 'missing year (Frank)');
  assert.ok(!byIndex(9).includes('title'), 'Frank title still found');
  assert.ok(byIndex(6).includes('DOI'), 'missing DOI (Brown)');
  assert.ok(byIndex(1).includes('URL'), 'missing URL (Young)');
  assert.ok(byIndex(3).includes('publisher'), 'missing publisher (Turner)');
  assert.ok(byIndex(8).includes('page range or article number'), 'missing pages (Green)');
  assert.ok(byIndex(2).includes('use & before the final author'), '"and" not "&" (Baker)');
  assert.ok(byIndex(2).some(l => l.startsWith('write the DOI')) && !byIndex(2).includes('DOI'), 'doi: prefix flagged once, DOI not "missing"');
  assert.ok(byIndex(10).some(l => l.startsWith('remove “Retrieved from”')), 'Retrieved from (Clark)');
  assert.ok(byIndex(11).includes('publisher location is an APA 6 leftover'), 'APA 6 location (Evans)');
  assert.equal(r.entries[6].type, 'report', 'group author report parsed as its own entry');
  assert.deepEqual(r.unmatchedCitations.map(c => c.author + ' ' + c.year), ['Turner 2019', 'Unknown 2022']);
  assert.ok(r.uncitedEntries.includes(5), 'Adams never cited');
  assert.ok(!r.uncitedEntries.includes(2) && !r.uncitedEntries.includes(7), 'Baker & Chen and Education Group matched');
  assert.ok(r.warnings.some(w => w.includes('alphabetical')));
  return info(r);
});

// 2. Correct references: zero MISSING tags (and no CHECK tags)
const correct = {
  journal: 'Adams, A. B., & Baker, C. (2020). A careful article. Journal of Examples, 12(2), 34–40. https://doi.org/10.1000/a',
  book: 'Brown, B. (2019). A useful book. Example Press.',
  chapter: 'Clark, C. (2021). A chapter title. In D. Editor & E. Other (Eds.), A collected book (pp. 10–20). Example Press.',
  webpage: 'Davis, D. (2022, March 4). A webpage title. Example Site. https://example.org/page',
  report: 'Education Group. (2023). Annual learning report (Report No. 3). Research Office. https://example.org/report',
};
for (const [type, entry] of Object.entries(correct)) test(`correct ${type}`, () => {
  const r = check(refs(entry));
  assert.equal(r.entries[0].type, type);
  assert.deepEqual(r.entries[0].tags, [], JSON.stringify(r.entries[0].tags));
  return info(r);
});
test('correct variants: article number, volume without issue, n.d., group author mid-list', () => {
  const r = check(refs(
    'Allen, A. (n.d.). Undated page. Learning Site. https://example.org/a',
    'Bell, B. (2021). Article numbered. PLOS Examples, 16(4), Article e0249. https://doi.org/10.1000/b',
    'Health Council. (2020). Guidance on study (Report No. 2). Health Council Press.',
    'Irwin, I. (2018). No issue here. Annual Review of Examples, 7, 1–20. https://doi.org/10.1000/c',
  ));
  assert.equal(r.entries.length, 4);
  assert.equal(r.summary.missingCount, 0, JSON.stringify(labels(r)));
  assert.ok(has(r, 'issue number'), 'volume without issue is a warning only');
  assert.ok(!r.warnings.some(w => w.includes('alphabetical')));
  return info(r);
});

test('real-style reference list: no false positives, citations resolved', () => {
  const r = check(read('../samples/real-style-references.txt'));
  assert.equal(r.entries.length, 6);
  assert.equal(r.summary.missingCount + r.summary.checkCount, 0, JSON.stringify(labels(r)));
  assert.equal(r.unmatchedCitations.length, 0);
  assert.deepEqual(r.uncitedEntries, [1]);
  return info(r);
});

// 3. One broken fixture per rule
const broken = [
  ['missing year', 'Nolan, N. A title. Example Press.', 'year'],
  ['missing author', '(2020). A title. Example Press.', 'author'],
  ['missing journal page range', 'Owen, O. (2020). Title. Journal of Things, 3(2). https://doi.org/10.1/x', 'page range or article number'],
  ['missing journal DOI', 'Owen, O. (2020). Title. Journal of Things, 3(2), 4–9.', 'DOI'],
  ['doi: prefix', 'Owen, O. (2020). Title. Journal of Things, 3(2), 4–9. doi:10.1/x', 'write the DOI'],
  ['missing publisher', 'Price, P. (2020). A book title.', 'publisher'],
  ['APA 6 location', 'Price, P. (2020). A book title. New York, NY: Big Press.', 'publisher location'],
  ['chapter missing pages and editors', 'Quinn, Q. (2020). Chapter. In R. Roe (Ed.), A book. Press.', 'page range (pp. x–y)'],
  ['webpage missing URL', 'Reed, R. (2020, May 2). Page title. Site Name.', 'URL'],
  ['Retrieved from', 'Reed, R. (2020). Page title. Site Name. Retrieved from https://example.org', 'remove “Retrieved from”'],
  ['"and" before last author', 'Shaw, S., and Tate, T. (2020). A book title. Press.', 'use & before the final author'],
  ['initials format', 'Shaw, Sam. (2020). A book title. Press.', 'use surname, initials format'],
  ['more than 20 authors', Array.from({ length: 21 }, (_, i) => `Author${String.fromCharCode(65 + i)}, A.`).join(', ') + ' (2020). Big team. Journal of Teams, 1(1), 1–2. https://doi.org/10.1/t', 'more than 20 authors'],
];
for (const [name, entry, label] of broken) test(`broken: ${name}`, () => {
  const r = check(refs(entry));
  assert.equal(r.entries.length, 1, 'one entry');
  assert.ok(has(r, label), `expected "${label}", got ${JSON.stringify(labels(r))}`);
  return labels(r).join('; ');
});
test('broken: list out of alphabetical order', () => {
  const r = check(refs(correct.book, correct.journal));
  assert.ok(r.warnings.some(w => w.includes('alphabetical')));
});

// 4. Citation cross-check
test('citation cross-check: &, and, et al., n.d., group, multiple in one bracket', () => {
  const body = 'One (Nguyen & Patel, 2022). Nguyen and Patel (2022) agree. Many (Ross et al., 2019; Allen, n.d.). Group view (Health Council, 2020). Missing (Solo, 2021).';
  const r = check(body + '\n\n' + refs(
    'Allen, A. (n.d.). Undated page. Learning Site. https://example.org/a',
    'Health Council. (2020). Guidance on study (Report No. 2). Health Council Press.',
    'Nguyen, A., & Patel, B. (2022). Reading well. Journal of Learning, 4(2), 3–9. https://doi.org/10.1/n',
    'Ross, R., Sim, S., & Tan, T. (2019). Team work. Example Press.',
    'Zed, Z. (2018). Never cited. Example Press.',
  ));
  assert.equal(r.citations.length, 6, JSON.stringify(r.citations.map(c => c.author)));
  assert.deepEqual(r.unmatchedCitations.map(c => c.author), ['Solo']);
  assert.deepEqual(r.uncitedEntries, [5]);
  return `${r.citations.length} citations`;
});
test('citation must match author list, not words in a title', () => {
  const r = check('As shown (Learning, 2022).\n\n' + refs('Nguyen, A. (2022). Learning well. Example Press.'));
  assert.equal(r.unmatchedCitations.length, 1);
  assert.deepEqual(r.uncitedEntries, [1]);
});
test('missing heading warning', () => assert.ok(check(correct.journal).warnings.some(w => w.includes('No References heading'))));
test('empty text', () => assert.equal(check('').summary.entryCount, 0));
test('blank-line separated and wrapped entries', () => {
  const r = check(refs('Adams, A. B., & Baker, C. (2020). A careful article.\nJournal of Examples, 12(2), 34–40.\nhttps://doi.org/10.1000/a', '', 'Brown, B. (2019). A useful book. Example Press.'));
  assert.equal(r.entries.length, 2); assert.equal(r.summary.missingCount, 0, JSON.stringify(labels(r)));
});

// --- Rewrite mode
test('rewrite sample: each expected fix, placeholders in place, alphabetical correctedList', () => {
  const r = rewrite(sample), by = p => r.rewrites.find(x => x.original.startsWith(p)).rewritten;
  assert.equal(by('Baker'), 'Baker, J., & Chen, M. (2020). Careful research. Journal of Study, 12(2), 34–40. https://doi.org/10.1000/example');
  assert.equal(by('Clark'), 'Clark, D. (2021). An online resource. Learning Hub. https://example.org/resource');
  assert.equal(by('Young'), 'Young, P. (n.d.). A web article without a link. Example Site. [URL]');
  assert.equal(by('Evans'), 'Evans, E. (2019). Another book. Old Press.', 'title kept, only the location removed');
  assert.equal(by('Frank'), 'Frank, F. ([year]). An undated research note. Journal of Notes, 2(1), 1–3. [DOI or URL]', 'year placeholder after the author');
  assert.equal(by('Brown'), 'Brown, C. (2022). An article missing its DOI. Journal of Methods, 4(1), 10–18. [DOI or URL]');
  assert.equal(by('Turner'), 'Turner, L. (2021). A book with the publisher omitted. [publisher].');
  assert.equal(by('Green'), 'Green, G. (2024). An article without pages. Journal of Gaps, 5(1), [pages]. [DOI or URL]');
  for (const ok of ['Adams', 'Lee', 'Education Group']) assert.equal(by(ok), r.rewrites.find(x => x.original.startsWith(ok)).original, ok + ' unchanged');
  const list = r.correctedList.split('\n');
  assert.equal(list.length, 11);
  assert.deepEqual(list.map(x => x.split(/[,.]/)[0]), ['Adams', 'Baker', 'Brown', 'Clark', 'Education Group', 'Evans', 'Frank', 'Green', 'Lee', 'Turner', 'Young']);
  assert.ok(r.rewrites.find(x => x.original.startsWith('Green')).unresolved.includes('[pages]'));
  return 'sample corrected';
});
test('rewrite never invents digit runs or URLs', () => {
  for (const source of [sample, ...broken.map(x => refs(x[1]))]) for (const r of rewrite(source).rewrites) {
    const plain = r.rewritten.replace(/\(\[year\]\)|\[[^\]]+\]/g, '');
    for (const d of plain.match(/\d{2,}/g) || []) assert.ok(r.original.includes(d), `${d} in ${r.rewritten}`);
    for (const u of plain.match(/https?:\/\/\S+/g) || []) {
      const tail = u.replace(/^https?:\/\/(?:dx\.)?doi\.org\//, '');
      assert.ok(r.original.includes(u) || (u.startsWith('https://doi.org/') && r.original.includes(tail)), u);
    }
  }
  return 'no invented metadata';
});
test('rewrite is a no-op on correct input', () => {
  for (const x of Object.values(correct)) { const r = rewriteEntry(x); assert.equal(r.rewritten, x); assert.deepEqual(r.changes, []); }
  for (const e of check(read('../samples/real-style-references.txt')).entries) { const r = rewriteEntry(e.original); assert.equal(r.rewritten, e.original); assert.deepEqual(r.changes, []); }
  return '5 fixtures + real-style list';
});
test('rewrite is idempotent', () => {
  const inputs = [...rewrite(sample).rewrites.map(r => r.original), ...broken.map(b => b[1])];
  for (const x of inputs) { const once = rewriteEntry(x).rewritten, twice = rewriteEntry(once); assert.equal(twice.rewritten, once, x); assert.deepEqual(twice.changes, []); }
  return `${inputs.length} entries`;
});
test('rewrite individual fixes', () => {
  const cases = [
    ['Shaw, S., and Tate, T. (2020). A book title. Press.', 'Shaw, S., & Tate, T. (2020). A book title. Press.'],
    ['Shaw, S. & Tate, T. (2020). A book title. Press.', 'Shaw, S., & Tate, T. (2020). A book title. Press.'],
    ['Shaw, S., and M. K. Tate. (2020). A book title. Press.', 'Shaw, S., & Tate, M. K. (2020). A book title. Press.'],
    ['Owen, O. (2020). Title. Journal of Things, 3(2), 4–9. doi:10.1/x', 'Owen, O. (2020). Title. Journal of Things, 3(2), 4–9. https://doi.org/10.1/x'],
    ['Owen, O. (2020). Title. Journal of Things, 3(2), 4–9. http://dx.doi.org/10.1/x', 'Owen, O. (2020). Title. Journal of Things, 3(2), 4–9. https://doi.org/10.1/x'],
    ['Reed, R. (2020). Page title. Site Name. Retrieved from https://example.org', 'Reed, R. (2020). Page title. Site Name. https://example.org'],
    ['Price, P. (2020). A book title. New York, NY: Big Press.', 'Price, P. (2020). A book title. Big Press.'],
    ['Adams, A. (2020). A title. London, UK: Press.', 'Adams, A. (2020). A title. Press.'],
    ['Owen, O. (2020). Title. Journal of Things, 3(2), 34-40. https://doi.org/10.1/x', 'Owen, O. (2020). Title. Journal of Things, 3(2), 34–40. https://doi.org/10.1/x'],
    ['Price, P. (2020) A book title. Big Press', 'Price, P. (2020). A book title. Big Press.'],
    ['Education Group (2020). A book title. Big Press.', 'Education Group. (2020). A book title. Big Press.'],
    ['Reed, R. (2020). Page title. Site Name. https://example.org/page.', 'Reed, R. (2020). Page title. Site Name. https://example.org/page'],
    ['Price,  P. (2020). A book title . Big Press.', 'Price, P. (2020). A book title. Big Press.'],
    ['Quinn, Q. (2020). Chapter. In R. Roe (Ed.), A book. Press.', 'Quinn, Q. (2020). Chapter. In R. Roe (Ed.), A book (pp. [pages]). Press.'],
    ['Nolan, N. A title. Example Press.', 'Nolan, N. ([year]). A title. Example Press.'],
  ];
  for (const [input, want] of cases) assert.equal(rewriteEntry(input).rewritten, want, input);
  return `${cases.length} cases`;
});
test('reference segments: italic title/journal, placeholders marked', () => {
  const seg = s => JSON.parse(JSON.stringify(ctx.referenceSegments(s))), ital = s => seg(s).filter(x => x.italic).map(x => x.text).join('');
  assert.equal(ital(correct.journal), 'Journal of Examples, 12');
  assert.equal(ital(correct.book), 'A useful book');
  assert.equal(ital(correct.chapter), 'A collected book');
  assert.equal(ital(correct.report), 'Annual learning report');
  assert.deepEqual(seg('Turner, L. (2021). A book with the publisher omitted. [publisher].').filter(x => x.placeholder).map(x => x.text), ['[publisher]']);
});
test('no alert() in index.html', () => assert.ok(!/\balert\s*\(/.test(html)));
test('docx soft breaks, tabs, hyperlinks and deleted text', () => {
  const xml = '<w:document xmlns:w="x"><w:body><w:p><w:pPr><w:tabs><w:tab w:val="left"/></w:tabs></w:pPr><w:r><w:t>References</w:t></w:r></w:p>'
    + '<w:p><w:r><w:t xml:space="preserve">Adams, A. (2017). Notes on writing. Example Press.</w:t></w:r><w:r><w:br/></w:r>'
    + '<w:hyperlink><w:r><w:t>Brown, B. (2019). A useful book. Example &amp; Co.</w:t></w:r></w:hyperlink><w:del><w:r><w:delText>DELETED</w:delText></w:r></w:del>'
    + '<w:r><w:tab/><w:t>x</w:t></w:r></w:p></w:body></w:document>';
  const text = ctx.docxXmlToText(xml);
  assert.equal(text, 'References\nAdams, A. (2017). Notes on writing. Example Press.\nBrown, B. (2019). A useful book. Example & Co.\tx');
  // Through a real stored/deflated zip, read with the same parser as the browser
  assert.equal(check(text).entries.length, 2);
});

// 5. DOCX sample extracts to the same text and result
test('DOCX sample extracts and matches pasted sample', () => {
  const docx = new Uint8Array(fs.readFileSync(new URL('../samples/sample-essay.docx', import.meta.url)));
  let off = -1;
  for (let i = 0; i < docx.length - 30; i++) if (docx[i] === 80 && docx[i + 1] === 75 && docx[i + 2] === 3 && docx[i + 3] === 4) {
    const n = docx[i + 26] | docx[i + 27] << 8;
    if (new TextDecoder().decode(docx.slice(i + 30, i + 30 + n)) === 'word/document.xml') { off = i; break; }
  }
  assert.ok(off >= 0, 'word/document.xml exists');
  const v = new DataView(docx.buffer), method = v.getUint16(off + 8, true), size = v.getUint32(off + 18, true), n = v.getUint16(off + 26, true), x = v.getUint16(off + 28, true);
  const data = docx.slice(off + 30 + n + x, off + 30 + n + x + size);
  const xml = method === 8 ? inflateRawSync(data).toString('utf8') : new TextDecoder().decode(data);
  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const extracted = [...xml.matchAll(/<w:p>([\s\S]*?)<\/w:p>/g)].map(p => [...p[1].matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)].map(t => unesc(t[1])).join('')).join('\n');
  assert.equal(extracted, sample);
  assert.equal(ctx.docxXmlToText(xml), sample, 'in-page DOCX XML parser gives the same text');
  assert.equal(JSON.stringify(check(extracted)), JSON.stringify(check(sample)));
  assert.ok(html.includes("DecompressionStream('deflate-raw')"));
});

// 6. Static checks: no network, prompt limits, word counts
test('index.html makes no network requests', () => {
  assert.ok(!/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\s*\(/.test(html), 'no request APIs');
  assert.ok(!/<(?:script|link|img|iframe)[^>]+(?:src|href)=["']?https?:/i.test(html), 'no external assets');
  assert.ok(!/@import|url\(\s*["']?https?:/i.test(html), 'no external CSS');
});
test('system instructions under 8,000 characters with four guardrails', () => {
  const sys = read('../gpt/system-instructions.md');
  assert.ok(sys.length < 8000);
  for (const term of ['Do not invent', 'Politely decline', 'ask one concise clarifying question', 'Always provide']) assert.ok(sys.includes(term), term);
  return `${sys.length} characters`;
});
const words = p => read(p).split(/\s+/).filter(Boolean).length;
test('responsible-use.md is 400–500 words', () => { const w = words('../docs/responsible-use.md'); assert.ok(w >= 400 && w <= 500, String(w)); return `${w} words`; });
test('under-the-hood.md is 550–700 words', () => { const w = words('../docs/under-the-hood.md'); assert.ok(w >= 550 && w <= 700, String(w)); return `${w} words`; });

console.log(failures ? `\n${failures} test(s) failed` : '\nAll tests passed');
process.exit(failures ? 1 : 0);
