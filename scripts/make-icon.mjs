// Draws the Home Screen icons (two speech bubbles, sound bars in the front one)
// with no image dependencies. Run: node scripts/make-icon.mjs
import fs from "node:fs";
import zlib from "node:zlib";

const TOP = [0x2f, 0x7d, 0xf6]; // background gradient, around the app accent #1f6feb
const BOTTOM = [0x17, 0x4e, 0xc4];
const WHITE = [255, 255, 255];
const BACK = [0x8f, 0xb8, 0xfa]; // the other speaker's bubble
const BAR = [0x1b, 0x5f, 0xd6];

const roundRect = (x0, y0, x1, y1, r) => (x, y) =>
  x >= x0 && x <= x1 && y >= y0 && y <= y1 &&
  (x - Math.min(Math.max(x, x0 + r), x1 - r)) ** 2 + (y - Math.min(Math.max(y, y0 + r), y1 - r)) ** 2 <= r * r;

const triangle = (a, b, c) => (x, y) => {
  const side = (p, q) => Math.sign((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]));
  const s = [side(a, b), side(b, c), side(c, a)];
  return s.every((v) => v >= 0) || s.every((v) => v <= 0);
};

// Sound bars in the front bubble, centred on (0.43, 0.43).
const bars = [0.09, 0.2, 0.28, 0.16, 0.1].map((h, i) => {
  const x = 0.25 + i * 0.082;
  return [roundRect(x, 0.43 - h / 2, x + 0.038, 0.43 + h / 2, 0.019), BAR];
});

// Shapes in 0..1 coordinates, painted in order. A `null` colour shows the background.
const SHAPES = [
  [roundRect(0.4, 0.4, 0.87, 0.75, 0.13), BACK],
  [triangle([0.66, 0.72], [0.82, 0.68], [0.82, 0.86]), BACK],
  [roundRect(0.11, 0.19, 0.75, 0.67, 0.165), null], // gap between the bubbles
  [roundRect(0.135, 0.215, 0.725, 0.645, 0.14), WHITE],
  [triangle([0.19, 0.57], [0.36, 0.63], [0.17, 0.79]), WHITE],
  ...bars,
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
          const u = (x + (sx + 0.5) / SS) / size;
          const v = (y + (sy + 0.5) / SS) / size;
          const bg = TOP.map((t, k) => t + (BOTTOM[k] - t) * v);
          let col = bg;
          for (const [inside, c] of SHAPES) if (inside(u, v)) col = c ?? bg;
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
