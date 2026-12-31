// Draws the Home Screen icons (two speech bubbles on the accent blue) with no
// image dependencies. Run: node scripts/make-icon.mjs
import fs from "node:fs";
import zlib from "node:zlib";

const BLUE = [0x1f, 0x6f, 0xeb];
const WHITE = [255, 255, 255];
const PALE = [0xb9, 0xd3, 0xfa];

const roundRect = (x0, y0, x1, y1, r) => (x, y) =>
  x >= x0 && x <= x1 && y >= y0 && y <= y1 &&
  (x - Math.min(Math.max(x, x0 + r), x1 - r)) ** 2 + (y - Math.min(Math.max(y, y0 + r), y1 - r)) ** 2 <= r * r;

// Shapes in 0..1 coordinates, painted in order.
const SHAPES = [
  [roundRect(0.18, 0.22, 0.64, 0.52, 0.11), WHITE],
  [roundRect(0.18, 0.42, 0.3, 0.6, 0.015), WHITE],
  [roundRect(0.36, 0.48, 0.82, 0.76, 0.11), PALE],
  [roundRect(0.7, 0.66, 0.82, 0.84, 0.015), PALE],
];

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let c = ~0;
  for (const b of body) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(~c >>> 0, out.length - 4);
  return out;
}

function png(size) {
  const SS = 3; // supersampling for smooth edges
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          let col = BLUE;
          for (const [inside, c] of SHAPES) if (inside((x + (sx + 0.5) / SS) / size, (y + (sy + 0.5) / SS) / size)) col = c;
          for (let k = 0; k < 3; k++) sum[k] += col[k];
        }
      for (let k = 0; k < 3; k++) raw[y * (size * 3 + 1) + 1 + x * 3 + k] = Math.round(sum[k] / (SS * SS));
    }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const [name, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]]) {
  fs.writeFileSync(new URL(`../frontend/public/${name}`, import.meta.url), png(size));
}
