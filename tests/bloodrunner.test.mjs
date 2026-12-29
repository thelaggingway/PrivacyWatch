import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { inventory, rotate } from '../scripts/bloodrunner.mjs';

test('inventory includes prose, anchors and queries without duplicate citations', () => {
  const url = 'https://example.com/p?a=1#terms';
  assert.deepEqual(inventory([{ sourceUrl: url }, { notes: `See (${url}) and https://example.com/p.` }]), ['https://example.com/p', url]);
});

test('retain four distinct successful versions, including reversions without duplicates', () => {
  const page = (content, day) => ({ url: 'https://example.com/', content, ok: true, screened: true,
    qualityState: 'verified', originStatus: 200, truncated: false, batchFinished: `2026-12-0${day}T00:00:00Z`,
    contentHash: createHash('sha256').update(content).digest('hex') });
  let copies = [];
  for (const p of [page('a',1),page('b',2),page('c',3),page('d',4),page('e',5),page('c',6),page('c',7),page('a',1),
    {...page('error',8), screened:false}, {...page('bad',8), truncated:true}, {...page('wrong',9), content:'altered'}]) {
    copies = rotate(copies, p);
  }
  assert.deepEqual(copies.map(p => p.content), ['c','e','d','b']);
  assert.equal(copies[0].batchFinished, page('c',6).batchFinished);
});

test('changing the mirror argument cannot extend the approved trial', () => {
  const script = fileURLToPath(new URL('../scripts/bloodrunner.mjs', import.meta.url));
  assert.throws(() => execFileSync(process.execPath, [script, 'mirror', '2027-01-28T04:50:00Z'],
    { env: {}, stdio: 'pipe' }), /Unapproved trial start/);
});

test('a browser retry within one sweep is not a previous policy version', t => {
  const root = '.amp/in/orb-backup';
  mkdirSync(root, {recursive: true});
  const cwd = mkdtempSync(`${root}/sweep-`);
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  const url = 'https://example.com/terms';
  const digest = value => createHash('sha256').update(value).digest('hex');
  const rows = ['baseline', 'collapsed', 'expanded'].map((content, i) => ({
    url, content, contentHash: digest(content), batchFinished: `2026-12-0${i+1}T00:00:00Z`,
    ok: true, screened: true, originStatus: 200, qualityState: 'verified', truncated: false,
  }));
  for (const [action, pages] of [['seed', rows.slice(0,1)], ['update', rows.slice(1)]]) {
    writeFileSync(`${cwd}/pages.json`, JSON.stringify(pages));
    execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/bloodrunner.mjs', import.meta.url)), action, 'pages.json'], {cwd});
  }
  const shard = JSON.parse(gunzipSync(readFileSync(`${cwd}/${root}/bloodrunner/${digest(url)[0]}.json.gz`)));
  assert.deepEqual(shard[url].map(p => p.content), ['expanded', 'baseline']);
});
