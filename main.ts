// News-image entry for make.fun competition news-image-20261203.
// "Sum up 3 December's world news in one image" — the artwork is entry.png
// beside this file, drawn by hand (Python/PIL) from verified 3 Dec 2026 news.
// This program is deterministic and offline: it only copies entry.png into
// the output directory, so two runs produce byte-identical files.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (Node 22, standard library only.)

import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const source = new URL('./entry.png', import.meta.url);
const target = join(outDir, 'entry.png');

if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
copyFileSync(source, target);

// ---- gate limits, checked locally so a bad picture is caught before submit ----
// The gate takes a PNG or JPEG of at most 1 MiB and 1024x1024 px. These helpers
// read the file's size and its dimensions from the PNG IHDR (or a JPEG frame
// header) and report every limit the picture is past, one line each.

import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

const MAX_BYTES = 1_048_576;
const MAX_SIDE = 1024;

function gateProblems(file: URL): string[] {
  const fd = openSync(file, 'r');
  let sizeBytes: number;
  let head: Buffer;
  try {
    sizeBytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(sizeBytes, 4 * 1024 * 1024));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const name = file.pathname.slice(file.pathname.lastIndexOf('/') + 1);
  const dims = pictureDimensions(head);
  const problems: string[] = [];
  if (sizeBytes > MAX_BYTES) {
    problems.push(`picture cap: ${name} is ${sizeBytes.toLocaleString('en-US')} bytes (max ${MAX_BYTES.toLocaleString('en-US')})`);
  }
  if (dims === null) {
    problems.push(`picture: ${name} is neither a PNG nor a JPEG whose size can be read`);
  } else if (dims.width > MAX_SIDE || dims.height > MAX_SIDE) {
    problems.push(`picture cap: ${name} is ${dims.width}x${dims.height} pixels (max ${MAX_SIDE}x${MAX_SIDE})`);
  }
  if (problems.length === 0) return [];
  const facts = dims === null ? `${sizeBytes.toLocaleString('en-US')} bytes` : `${sizeBytes.toLocaleString('en-US')} bytes, ${dims.width}x${dims.height} pixels`;
  return [`main.ts: copied ${name} (${facts}), but the gate refuses it:`, ...problems.map((p) => `  ${p}`)];
}

function pictureDimensions(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length >= 24 && pngMagic.every((v, i) => b[i] === v) && String.fromCharCode(...b.subarray(12, 16)) === 'IHDR') {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: u16(at + 7), height: u16(at + 5) };
    } else if (marker === 0xd9 || marker === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}

for (const problem of gateProblems(source)) console.error(problem);
