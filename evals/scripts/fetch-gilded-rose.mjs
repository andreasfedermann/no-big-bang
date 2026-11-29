// Fetches the pinned Gilded Rose kata and writes the public eval variant.
// Run: node evals/scripts/fetch-gilded-rose.mjs [out-dir]

import { existsSync } from 'node:fs';
import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildVariant, sha256, UPSTREAM, VARIANT_SHA256 } from './gilded-rose-variant.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = resolve(here, '../scenarios/gilded-rose');
const DEFAULT_OUT = resolve(here, '../repos/gilded-rose');

export async function fetchFromGitHub(path) {
  const url = `https://raw.githubusercontent.com/${UPSTREAM.repo}/${UPSTREAM.commit}/${path}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} failed: ${res.status}`);
  return res.text();
}

export async function fetchUpstream(fetchFile = fetchFromGitHub) {
  const files = {};
  for (const [path, expected] of Object.entries(UPSTREAM.files)) {
    const text = await fetchFile(path);
    const actual = sha256(text);
    if (actual !== expected) {
      throw new Error(`checksum mismatch for ${path}: expected ${expected}, got ${actual}`);
    }
    files[path] = text;
  }
  return files;
}

export async function writeVariant(outDir, fetchFile = fetchFromGitHub) {
  if (existsSync(outDir)) {
    throw new Error(`${outDir} already exists; delete it to fetch again`);
  }
  const upstream = await fetchUpstream(fetchFile);
  const variant = buildVariant(upstream['js-jest/src/gilded_rose.js']);
  if (sha256(variant) !== VARIANT_SHA256) {
    throw new Error(`variant checksum mismatch: got ${sha256(variant)}`);
  }
  await cp(TEMPLATE, outDir, { recursive: true });
  await mkdir(join(outDir, 'src'), { recursive: true });
  await writeFile(join(outDir, 'src/stockroom.js'), variant);
  await writeFile(join(outDir, 'LICENSE'), upstream['license.txt']);
}

// Stryker disable next-line all: entry-point guard; a mutant would run main() inside the test process.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const outDir = resolve(process.argv[2] ?? DEFAULT_OUT);
  await writeVariant(outDir);
  console.log(`wrote ${outDir}; run npm ci there`);
}
