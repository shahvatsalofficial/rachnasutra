// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

import { deflateSync, inflateSync } from 'node:zlib';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function crc32(buf: Buffer): number {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), 8 + data.length);
  return out;
}

/** Encode an 8-bit RGBA image. No interlace. */
export function encodePng(width: number, height: number, rgba: Buffer): Buffer {
  if (rgba.length !== width * height * 4) throw new Error('png buffer length does not match width and height');
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const row = y * (1 + width * 4);
    raw[row] = 0;
    rgba.copy(raw, row + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Decode an 8-bit RGBA PNG that uses filter 0. Other filters are expanded. */
export function decodePng(png: Buffer): { width: number; height: number; rgba: Buffer } {
  if (!png.subarray(0, 8).equals(SIG)) throw new Error('not a png');
  let width = 0;
  let height = 0;
  const parts: Buffer[] = [];
  let off = 8;
  while (off + 8 <= png.length) {
    const len = png.readUInt32BE(off);
    const type = png.toString('ascii', off + 4, off + 8);
    const data = png.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 6) throw new Error('only 8-bit rgba png is supported');
    } else if (type === 'IDAT') parts.push(Buffer.from(data));
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const rgba = Buffer.alloc(width * height * 4);
  const stride = width * 4;
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const prev = y === 0 ? Buffer.alloc(stride) : rgba.subarray((y - 1) * stride, y * stride);
    for (let i = 0; i < stride; i++) {
      const left = i >= 4 ? rgba[y * stride + i - 4] : 0;
      const up = prev[i];
      const ul = i >= 4 ? prev[i - 4] : 0;
      let v = row[i];
      if (filter === 1) v = (v + left) & 255;
      else if (filter === 2) v = (v + up) & 255;
      else if (filter === 3) v = (v + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) {
        const p = left + up - ul;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - ul);
        const pr = pa <= pb && pa <= pc ? left : pb <= pc ? up : ul;
        v = (v + pr) & 255;
      }
      rgba[y * stride + i] = v;
    }
  }
  return { width, height, rgba };
}

export interface PixelDiff {
  different: number;
  total: number;
  /** PNG of pixels that differed, painted red. Same size as the inputs. */
  diffPng: Buffer;
}

/**
 * Count pixels whose channel delta is above `tolerance` (0-255).
 * Tolerance 0 still ignores PNG encoding and compares pixels.
 */
export function diffPng(a: Buffer, b: Buffer, tolerance = 0): PixelDiff {
  const left = decodePng(a);
  const right = decodePng(b);
  if (left.width !== right.width || left.height !== right.height) {
    throw new Error(`png size ${left.width}x${left.height} vs ${right.width}x${right.height}`);
  }
  const diff = Buffer.alloc(left.rgba.length);
  let different = 0;
  const total = left.width * left.height;
  for (let i = 0; i < total; i++) {
    const o = i * 4;
    const delta = Math.max(
      Math.abs(left.rgba[o] - right.rgba[o]),
      Math.abs(left.rgba[o + 1] - right.rgba[o + 1]),
      Math.abs(left.rgba[o + 2] - right.rgba[o + 2]),
      Math.abs(left.rgba[o + 3] - right.rgba[o + 3]),
    );
    if (delta > tolerance) {
      different++;
      diff[o] = 255;
      diff[o + 3] = 255;
    } else {
      diff[o] = left.rgba[o];
      diff[o + 1] = left.rgba[o + 1];
      diff[o + 2] = left.rgba[o + 2];
      diff[o + 3] = 255;
    }
  }
  return { different, total, diffPng: encodePng(left.width, left.height, diff) };
}
