// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Deterministic GIF of a real first-run audit. No dependencies.
import { spawnSync } from 'node:child_process';
import { ROOT, at } from './lib/check.mjs';

const PALETTE = [[15, 23, 42], [248, 250, 252], [56, 189, 248], [74, 222, 128], [248, 113, 113], [250, 204, 21], [30, 41, 59], [148, 163, 184]];
const W = 640, H = 240, S = 2;
const FONT = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0E11101010110E', D: '1E11111111111E', E: '1F10101E10101F',
  F: '1F10101E101010', G: '0E11101711110F', H: '1111111F111111', I: '0E04040404040E', J: '0702020202120C',
  K: '11121418141211', L: '1010101010101F', M: '111B1515111111', N: '11191513111111', O: '0E11111111110E',
  P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404',
  U: '1111111111110E', V: '11111111110A04', W: '1111111515150A', X: '11110A040A1111', Y: '11110A04040404',
  Z: '1F01020408101F', 0: '0E11131519110E', 1: '040C040404040E', 2: '0E11010204081F', 3: '1F02040201110E',
  4: '02060A121F0202', 5: '1F101E0101110E', 6: '0608101E11110E', 7: '1F010204080808', 8: '0E11110E11110E',
  9: '0E11110F01020C', '-': '0000001F000000', ':': '000C0C000C0C00', '.': '00000000000C0C',
  '/': '01010204081010', ' ': '00000000000000', ',': '000000000C0408', '(': '02040808080402',
  ')': '08040202020408',
};

function frame(lines) {
  const px = new Uint8Array(W * H);
  px.fill(6, 0, W * 28);
  lines.forEach(([text, color], row) => {
    [...text.toUpperCase()].forEach((ch, col) => {
      const glyph = FONT[ch] || FONT[' '];
      for (let gy = 0; gy < 7; gy++) {
        const bits = parseInt(glyph.slice(gy * 2, gy * 2 + 2), 16);
        for (let gx = 0; gx < 5; gx++) {
          if (!(bits & (16 >> gx))) continue;
          for (let sy = 0; sy < S; sy++) {
            const x = 16 + col * 6 * S + gx * S, y = 44 + row * 24 + gy * S + sy;
            if (x + S <= W && y < H) px.fill(color, y * W + x, y * W + x + S);
          }
        }
      }
    });
  });
  return px;
}

function lzw(px) {
  const min = 3, clear = 1 << min, end = clear + 1;
  const out = [];
  let acc = 0, nbits = 0, size = min + 1, next = end + 1, dict = new Map();
  const emit = (code) => { acc |= code << nbits; nbits += size; while (nbits >= 8) { out.push(acc & 255); acc >>>= 8; nbits -= 8; } };
  emit(clear);
  let cur = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = px[i], key = cur * 8 + k;
    const hit = dict.get(key);
    if (hit !== undefined) { cur = hit; continue; }
    emit(cur);
    if (next < 4096) {
      dict.set(key, next++);
      if (next > (1 << size) && size < 12) size++;
    } else {
      emit(clear); dict = new Map(); size = min + 1; next = end + 1;
    }
    cur = k;
  }
  emit(cur);
  emit(end);
  if (nbits) out.push(acc & 255);
  const blocks = [min];
  for (let i = 0; i < out.length; i += 255) {
    const part = out.slice(i, i + 255);
    blocks.push(part.length, ...part);
  }
  blocks.push(0);
  return Buffer.from(blocks);
}

const u16 = (n) => [n & 255, n >> 8];

export function demoLines(root = ROOT) {
  const run = spawnSync(process.execPath, [at('dist/cli.js', root), 'audit', 'fixtures/good-ui', '--no-report'], { cwd: root, encoding: 'utf8' });
  const summary = (run.stdout || '').split('\n').find((l) => l.startsWith('Scanned ')) || 'Scanned 0 file(s).';
  return [
    ['$ node dist/cli.js audit fixtures/good-ui', 2],
    [summary.slice(0, 42), run.status === 0 ? 3 : 4],
    [`exit ${run.status}`, run.status === 0 ? 3 : 4],
  ];
}

export function buildDemoGif(root = ROOT) {
  const lines = demoLines(root);
  const head = Buffer.from([...Buffer.from('GIF89a'), ...u16(W), ...u16(H), 0xF2, 0, 0, ...PALETTE.flat(),
    0x21, 0xFF, 0x0B, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0]);
  const frames = lines.map((_, i) => Buffer.concat([
    Buffer.from([0x21, 0xF9, 4, 4, ...u16(i === lines.length - 1 ? 400 : 60), 0, 0, 0x2C, 0, 0, 0, 0, ...u16(W), ...u16(H), 0]),
    lzw(frame(lines.slice(0, i + 1))),
  ]));
  return Buffer.concat([head, ...frames, Buffer.from([0x3B])]);
}
