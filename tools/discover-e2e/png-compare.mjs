/**
 * Minimal deterministic PNG decode/compare/encode for visual regression
 * (task 5.1) without adding a dependency (no pngjs/pixelmatch in package.json;
 * AGENTS.md: every dependency needs a reason + THIRD_PARTY_NOTICES entry).
 *
 * Supports non-interlaced 8-bit PNGs (grayscale, RGB, grayscale+alpha, RGBA)
 * — the formats Playwright emits. Comparison is per-pixel max channel delta
 * (including alpha) against a fixed threshold, and fails only when the ratio
 * of differing pixels exceeds the documented tolerance.
 */
import zlib from "node:zlib";

export const DEFAULT_VISUAL_TOLERANCE = Object.freeze({
  /** Per-channel delta threshold (0..1 of 255); pixels within it count as equal. */
  pixelThreshold: 0.1,
  /** Maximum ratio of differing pixels allowed (0.2%). */
  maxDiffPixelRatio: 0.002,
});

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Decode a PNG buffer into `{ width, height, rgba }` (8-bit RGBA). */
export function decodePng(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("not a PNG buffer");
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat = [];
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
  }
  if (bitDepth !== 8) throw new Error(`unsupported PNG bit depth ${bitDepth}`);
  if (interlace !== 0) throw new Error("interlaced PNGs are not supported");
  const channelsByType = { 0: 1, 2: 3, 4: 2, 6: 4 };
  const channels = channelsByType[colorType];
  if (!channels) throw new Error(`unsupported PNG color type ${colorType}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const rowBytes = width * channels;
  const pixels = Buffer.alloc(rowBytes * height);
  let pos = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[pos];
    pos += 1;
    const rowStart = y * rowBytes;
    const prevStart = (y - 1) * rowBytes;
    for (let x = 0; x < rowBytes; x += 1) {
      const byte = raw[pos + x];
      const left = x >= channels ? pixels[rowStart + x - channels] : 0;
      const up = y > 0 ? pixels[prevStart + x] : 0;
      const upLeft = y > 0 && x >= channels ? pixels[prevStart + x - channels] : 0;
      let value;
      if (filter === 0) value = byte;
      else if (filter === 1) value = (byte + left) & 0xff;
      else if (filter === 2) value = (byte + up) & 0xff;
      else if (filter === 3) value = (byte + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) value = (byte + paeth(left, up, upLeft)) & 0xff;
      else throw new Error(`unsupported PNG filter ${filter}`);
      pixels[rowStart + x] = value;
    }
    pos += rowBytes;
  }
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const src = i * channels;
    const dst = i * 4;
    if (colorType === 6) {
      rgba[dst] = pixels[src];
      rgba[dst + 1] = pixels[src + 1];
      rgba[dst + 2] = pixels[src + 2];
      rgba[dst + 3] = pixels[src + 3];
    } else if (colorType === 2) {
      rgba[dst] = pixels[src];
      rgba[dst + 1] = pixels[src + 1];
      rgba[dst + 2] = pixels[src + 2];
      rgba[dst + 3] = 255;
    } else if (colorType === 4) {
      rgba[dst] = pixels[src];
      rgba[dst + 1] = pixels[src];
      rgba[dst + 2] = pixels[src];
      rgba[dst + 3] = pixels[src + 1];
    } else {
      rgba[dst] = pixels[src];
      rgba[dst + 1] = pixels[src];
      rgba[dst + 2] = pixels[src];
      rgba[dst + 3] = 255;
    }
  }
  return { width, height, rgba };
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crc]);
}

/** Encode an RGBA buffer (used for diff evidence images). */
export function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    PNG_SIGNATURE,
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * Compare two PNG buffers. Returns `{ ok, ratio, diffPixels, totalPixels,
 * width, height, diffPng?, reason? }`. Never throws on dimension mismatch.
 */
export function comparePngBuffers(actualBuf, baselineBuf, tolerance = DEFAULT_VISUAL_TOLERANCE) {
  const pixelThreshold = tolerance.pixelThreshold ?? DEFAULT_VISUAL_TOLERANCE.pixelThreshold;
  const maxRatio = tolerance.maxDiffPixelRatio ?? DEFAULT_VISUAL_TOLERANCE.maxDiffPixelRatio;
  const actual = decodePng(actualBuf);
  const baseline = decodePng(baselineBuf);
  if (actual.width !== baseline.width || actual.height !== baseline.height) {
    return {
      ok: false,
      reason: `dimension mismatch: actual ${actual.width}x${actual.height} vs baseline ${baseline.width}x${baseline.height}`,
      width: actual.width,
      height: actual.height,
      diffPixels: actual.width * actual.height,
      totalPixels: actual.width * actual.height,
      ratio: 1,
    };
  }
  const totalPixels = actual.width * actual.height;
  const maxChannelDelta = pixelThreshold * 255;
  const diff = Buffer.alloc(actual.rgba.length);
  let diffPixels = 0;
  for (let i = 0; i < totalPixels; i += 1) {
    const o = i * 4;
    const dr = Math.abs(actual.rgba[o] - baseline.rgba[o]);
    const dg = Math.abs(actual.rgba[o + 1] - baseline.rgba[o + 1]);
    const db = Math.abs(actual.rgba[o + 2] - baseline.rgba[o + 2]);
    const da = Math.abs(actual.rgba[o + 3] - baseline.rgba[o + 3]);
    const delta = Math.max(dr, dg, db, da);
    if (delta > maxChannelDelta) {
      diffPixels += 1;
      diff[o] = 255;
      diff[o + 1] = 0;
      diff[o + 2] = 0;
      diff[o + 3] = 255;
    } else {
      // Dimmed copy of the baseline for context.
      diff[o] = Math.round(baseline.rgba[o] * 0.35 + 255 * 0.65);
      diff[o + 1] = Math.round(baseline.rgba[o + 1] * 0.35 + 255 * 0.65);
      diff[o + 2] = Math.round(baseline.rgba[o + 2] * 0.35 + 255 * 0.65);
      diff[o + 3] = 255;
    }
  }
  const ratio = totalPixels === 0 ? 0 : diffPixels / totalPixels;
  const ok = ratio <= maxRatio;
  const result = {
    ok,
    width: actual.width,
    height: actual.height,
    diffPixels,
    totalPixels,
    ratio,
    tolerance: { pixelThreshold, maxDiffPixelRatio: maxRatio },
  };
  if (!ok) result.diffPng = encodePng(actual.width, actual.height, diff);
  return result;
}
