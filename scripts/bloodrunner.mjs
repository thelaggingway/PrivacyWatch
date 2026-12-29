// Private sweep state only. Never copy the archive into dist or the watcher manifest.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, renameSync, mkdirSync, readdirSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

const hash = text => createHash('sha256').update(text).digest('hex');
const read = path => JSON.parse(path.endsWith('.gz') ? gunzipSync(readFileSync(path)) : readFileSync(path));

export function inventory(records) {
  const urls = new Set();
  function collect(value) {
    if (typeof value === 'string') {
      for (const match of value.matchAll(/https?:\/\/[^\s<>"'`)\\]+/g)) {
        const url = match[0].replace(/[.,;]+$/, '');
        new URL(url);
        urls.add(url);
      }
    } else if (value && typeof value === 'object') Object.values(value).forEach(collect);
  }
  collect(records);
  return [...urls].sort();
}

function screenedCopy(page) {
  const { url, content, contentHash, batchFinished, engine, representation, hashVersion, mainOnlyUsed } = page;
  if (!page.ok || page.screened !== true || page.qualityState !== 'verified' || page.truncated !== false ||
      !(page.originStatus === 200 || (engine === 'context.dev' && page.originStatus == null && page.request && page.markdownSuccess === true)) ||
      !content?.trim() || hash(content) !== contentHash || !Number.isFinite(Date.parse(batchFinished)) ||
      (engine === 'pdftotext' && !(page.pdfPages > 0 && page.charsPerPage >= 100))) return null;
  return { url, content, contentHash, batchFinished, engine, representation, hashVersion, mainOnlyUsed, finalUrl: page.finalUrl,
    request: page.request, cacheAgeMs: page.age };
}

export function rotate(copies, page) {
  const copy = screenedCopy(page);
  if (!copy) return copies;
  const last = copies[0];
  if (last && (last.contentHash === copy.contentHash || Date.parse(last.batchFinished) >= Date.parse(copy.batchFinished))) return copies;
  return [copy, ...copies.filter(old => old.contentHash !== copy.contentHash).slice(0, 3)];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [action, ...files] = process.argv.slice(2);
  const root = '.amp/in/orb-backup/bloodrunner';
  if (action === 'urls') {
    const { providers } = read('providers.json');
    const dossiers = readdirSync('dossiers').filter(f => f.endsWith('.json')).map(f => read(`dossiers/${f}`));
    console.log(JSON.stringify(inventory([...providers, ...dossiers])));
  } else if (action === 'seed' || action === 'update') {
    mkdirSync(root, { recursive: true, mode: 0o700 });
    const names = Array.from('0123456789abcdef', key => `${root}/${key}.json.gz`);
    if (action === 'seed' && readdirSync(root).length) throw Error('Archive already exists');
    const shards = names.map(name => action === 'seed' ? {} : read(name));
    // Choose one successful extraction per URL before rotating the prior sweep.
    const latest = new Map();
    for (const file of files) {
      for (const page of read(file)) {
        const prior = latest.get(page.url);
        if ((!prior || Date.parse(page.batchFinished) >= Date.parse(prior.batchFinished)) && screenedCopy(page)) {
          latest.set(page.url, page);
        }
      }
    }
    let changed = 0;
    for (const page of latest.values()) {
      const shard = shards[parseInt(hash(page.url)[0], 16)];
      const before = shard[page.url] ?? [];
      const after = rotate(before, page);
      if (after !== before) {
        shard[page.url] = after;
        changed++;
      }
    }
    for (const [i, name] of names.entries()) {
      const data = gzipSync(JSON.stringify(shards[i]));
      if (data.length > 4 * 1024 * 1024) throw Error(`Transfer limit exceeded: ${name}`);
      writeFileSync(name + '.new', data, { mode: 0o600 });
      renameSync(name + '.new', name);
    }
    console.log({ changed, archived: shards.reduce((n, shard) => n + Object.keys(shard).length, 0) });
  } else if (action === 'mirror') {
    if (files[0] !== '2026-12-29T04:50:00Z') throw Error('Unapproved trial start');
    const start = Date.parse(files[0]);
    const end = start + 30 * 86400000;
    if (Date.now() < start) throw Error('R2 trial has not started');
    if (Date.now() >= end) throw Error('R2 trial has ended');
    const { PRIVACYWATCH_R2_ACCESS_KEY_ID: id, PRIVACYWATCH_R2_SECRET_ACCESS_KEY: secret } = process.env;
    if (!/^[a-z0-9]+$/i.test(id ?? '') || !/^[a-z0-9+/=]+$/i.test(secret ?? '')) throw Error('Missing or invalid R2 credentials');
    const account = process.env.CLOUDFLARE_ACCOUNT_ID;
    if (!/^[a-f0-9]{32}$/i.test(account ?? '')) throw Error('Missing or invalid CLOUDFLARE_ACCOUNT_ID');
    const endpoint = `https://${account}.r2.cloudflarestorage.com/privacywatch-snapshots/bloodrunner`;
    const prefix = new Date(start).toISOString().slice(0, 10);
    const args = ['-q', '--silent', '--show-error', '--fail', '--max-time', '60', '--aws-sigv4', 'aws:amz:auto:s3', '--config', '-'];
    const options = { input: `user = "${id}:${secret}"\n`, maxBuffer: 4194304 };
    const uploads = [];
    for (const key of '0123456789abcdef') {
      const file = `${root}/${key}.json.gz`;
      const data = readFileSync(file);
      const entries = Object.entries(JSON.parse(gunzipSync(data)));
      if (entries.some(([url, copies]) => hash(url)[0] !== key || !copies.length || copies.length > 4 ||
          new Set(copies.map(c => c.contentHash)).size !== copies.length || copies.some(c => c.url !== url || hash(c.content) !== c.contentHash))) {
        throw Error(`Invalid archive: ${key}`);
      }
      if (entries.length) uploads.push({ key, file, data, count: entries.length });
    }
    if (!uploads.length) throw Error('Empty archive');
    for (const { key, file, data, count } of uploads) {
      if (Date.now() >= end) throw Error('R2 trial has ended');
      const url = `${endpoint}/${prefix}/${key}.json.gz`;
      execFileSync('curl', [...args, '--upload-file', file, '-H', `x-amz-content-sha256: ${hash(data)}`, url], options);
      const saved = execFileSync('curl', [...args, url], options);
      if (!saved.equals(data)) throw Error(`R2 readback failed: ${key}`);
      console.log(`Verified ${key}: ${count} URLs`);
    }
  } else throw Error('Use urls, seed/update <screened arrays...> or mirror <trial-start-UTC>');
}
