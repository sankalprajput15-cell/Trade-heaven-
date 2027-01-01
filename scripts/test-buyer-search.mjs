#!/usr/bin/env node
// Static search test for the seeded verified-capability buyer dataset.
// Parses ROWS out of src/data/verifiedCapabilityBuyers.ts (no TS toolchain needed)
// and asserts common product searches return real seeded matches, never zero.
import { readFileSync } from 'node:fs';
const src = readFileSync('src/data/verifiedCapabilityBuyers.ts', 'utf8');
const m = src.match(/\/\*ROWS_START\*\/[\s\S]*?=\s*(\[[\s\S]*?\]);\s*\/\*ROWS_END\*\//);
if (!m) { console.error('FAIL: ROWS block not found'); process.exit(1); }
const rows = JSON.parse(m[1]);
const SYNONYMS = {
  jam: ['jam','marmalade','preserves','fruit spread','jelly'],
  germanium: ['germanium','geo2','gecl4','germanium dioxide','germanium oxide'],
  sugar: ['sugar','icumsa','sucrose','cane sugar','refined sugar'],
  coffee: ['coffee','arabica','robusta','green coffee'],
  urea: ['urea'],
  berries: ['berries','berry','strawberry','blueberry','raspberry'],
};
const hay = (r) => {
  const base = [r.category,r.company,r.country,r.product,r.capability,r.website].join(' ').toLowerCase();
  const extra = Object.entries(SYNONYMS).filter(([k])=>base.includes(k)).flatMap(([,v])=>v).join(' ');
  return `${base} ${extra}`;
};
const matches = (term) => rows.filter(r => hay(r).includes(term));
let fail = 0;
console.log(`seeded rows: ${rows.length}`);
for (const term of ['jam','germanium','sugar','urea','coffee']) {
  const n = matches(term).length;
  console.log(`${term}: ${n} seeded matches`);
  if (n === 0) { console.error(`FAIL: ${term} returned 0`); fail++; }
}
for (const cat of ['Germanium','Sugar','Coffee']) {
  const n = rows.filter(r => r.category === cat).length;
  console.log(`${cat} category rows: ${n}`);
  if (n < 4) { console.error(`FAIL: ${cat} has <4 rows`); fail++; }
}
for (const r of rows) {
  if (!/^https?:\/\//.test(r.source || '')) { console.error('FAIL: missing exact source_url', r.company); fail++; }
  if (/volza/i.test(JSON.stringify(r))) { console.error('FAIL: volza source present', r.company); fail++; }
  if (!r.company || !r.country || !r.product) { console.error('FAIL: incomplete row', r.company); fail++; }
}
if (!src.includes('Capability checked') || !src.includes('Not a live RFQ')) { console.error('FAIL: honest badge missing'); fail++; }
if (/paid_client|fit_score/.test(src)) { console.error('FAIL: internal CRM fields leaked into seed'); fail++; }
console.log(fail ? `test-buyer-search: ${fail} failure(s)` : 'test-buyer-search: PASS');
process.exit(fail ? 1 : 0);
