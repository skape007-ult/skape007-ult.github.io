// Generates the static brand assets in public/: favicon.svg, favicon.ico,
// apple-touch-icon.png and the grain tile noise.png. Run with `npm run assets`.
import { readFile, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import satori from 'satori';
import sharp from 'sharp';

const BG = '#0A0B0D';
const ACCENT = '#C8F560';
const root = new URL('..', import.meta.url);
const out = (name) => new URL(`public/${name}`, root);

const font = await readFile(new URL('src/assets/og/Geist-600.woff', root));

/** SP monogram as outlined paths, so it renders the same everywhere. */
async function monogram(size, radius, fontSize) {
  return satori(
    {
      type: 'div',
      props: {
        style: {
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: BG,
          borderRadius: radius,
          color: ACCENT,
          fontFamily: 'Geist',
          fontWeight: 600,
          fontSize,
          letterSpacing: -fontSize * 0.04,
        },
        children: 'SP',
      },
    },
    { width: size, height: size, fonts: [{ name: 'Geist', data: font, weight: 600, style: 'normal' }] },
  );
}

const png = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

/** Minimal ICO container holding PNG images. */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + images.length * 16;
  const entries = images.map(({ size, data }) => {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size === 256 ? 0 : size, 0);
    entry.writeUInt8(size === 256 ? 0 : size, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += data.length;
    return entry;
  });
  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

/** 1-bit greyscale PNG written by hand: 128x128 of noise in about 2 kB. */
function noise(size) {
  let seed = 0x9e3779b9;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0xffffffff;
  };
  const stride = Math.ceil(size / 8) + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (random() > 0.5) raw[y * stride + 1 + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  const table = new Int32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c;
  });
  const crc = (buffer) => {
    let c = -1;
    for (const byte of buffer) c = table[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([length, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.writeUInt8(1, 8); // bit depth
  ihdr.writeUInt8(0, 9); // greyscale
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const square = await monogram(64, 14, 34);
const full = await monogram(180, 0, 92);

await writeFile(out('favicon.svg'), square);
await writeFile(
  out('favicon.ico'),
  ico([
    { size: 16, data: await png(square, 16) },
    { size: 32, data: await png(square, 32) },
    { size: 48, data: await png(square, 48) },
  ]),
);
await writeFile(out('apple-touch-icon.png'), await png(full, 180));
const grain = noise(128);
await writeFile(out('noise.png'), grain);

console.log(`favicon.svg, favicon.ico, apple-touch-icon.png, noise.png (${grain.length} bytes)`);
