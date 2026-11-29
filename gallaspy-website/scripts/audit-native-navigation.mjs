#!/usr/bin/env node
/**
 * Read-only native navigation audit.
 * Run from gallaspy-website: node scripts/audit-native-navigation.mjs
 * This is a static review aid, not proof that every app interaction is native.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const native = join(root, 'native-app');
const patterns = [
  ['Window/browser navigation', /\b(?:window\.)?open\s*\(|\bBrowser\s*\.\s*open\s*\(|\bwindow\.location\b|\blocation\.(?:href|assign|replace)\b|\bCapacitorBrowser\b/i],
  ['External link or web URL', /\bhttps?:\/\/(?!thegallaspy\.com\/api\/)[^\s'"`<>]+|<a\b[^>]*\bhref\s*=|\btarget\s*=\s*['"]_blank/i],
  ['Web fallback / native route', /\bopenClubRoute\s*\(|\bdata-gallaspy-web-route\b/i],
];

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'generated') continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (/\.(js|html|ts|tsx)$/.test(entry.name)) yield path;
  }
}

const counts = Object.fromEntries(patterns.map(([label]) => [label, 0]));
for (const path of walk(native)) {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    for (const [label, rx] of patterns) {
      if (!rx.test(lines[i])) continue;
      counts[label]++;
      console.log(`[${label}] ${relative(root, path)}:${i + 1}: ${lines[i].trim().slice(0, 180)}`);
    }
  }
}
console.log('\nNative routing static audit summary:');
for (const [label, count] of Object.entries(counts)) console.log(`  ${label}: ${count}`);
console.log('Review each result. API calls and image downloads are allowed; website screens must stay in the native app.');
