// Zero-dependency generator for assets/daylight.png (256x256) and assets/daylight.ico (16/32/48/256)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const OUT_DIR = path.resolve(process.cwd(), 'assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min = 0, max = 1) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

// Render sleek minimalist Daylight app icon (sky tile + glowing warm sun + serene alpine wave)
function renderRGBA(size) {
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size; // 0..1
      const ny = (y + 0.5) / size; // 0..1

      // Rounded squircle mask
      const pad = 0.04;
      const rad = 0.24;
      const qx = Math.max(Math.abs(nx - 0.5) - (0.5 - pad - rad), 0);
      const qy = Math.max(Math.abs(ny - 0.5) - (0.5 - pad - rad), 0);
      const dist = Math.sqrt(qx * qx + qy * qy) - rad;
      const alphaMask = 1 - smoothstep(-0.008, 0.008, dist);
      if (alphaMask <= 0) continue;

      // Sky gradient (pastel morning blue -> pale blush cream near horizon)
      const skyT = clamp(ny / 0.72);
      let r = lerp(74, 214, skyT);
      let g = lerp(136, 224, skyT);
      let b = lerp(224, 248, skyT);

      // Warm peach glow near horizon
      const glowDist = Math.hypot(nx - 0.5, (ny - 0.58) * 1.15);
      const halo = Math.exp(-glowDist * glowDist * 11);
      r = lerp(r, 255, halo * 0.75);
      g = lerp(g, 220, halo * 0.55);
      b = lerp(b, 165, halo * 0.28);

      // Golden sun disc
      const sunDist = Math.hypot(nx - 0.5, ny - 0.52);
      const sunMask = 1 - smoothstep(0.185, 0.198, sunDist);
      const sunT = clamp((ny - 0.34) / 0.36);
      const sr = lerp(255, 249, sunT);
      const sg = lerp(218, 152, sunT);
      const sb = lerp(112, 74, sunT);
      r = lerp(r, sr, sunMask);
      g = lerp(g, sg, sunMask);
      b = lerp(b, sb, sunMask);

      // Distant soft lavender mountain ridge
      const backRidge = 0.61 + 0.08 * Math.sin(nx * 5.2 + 0.6) - 0.03 * Math.cos(nx * 9);
      const backMask = smoothstep(backRidge - 0.008, backRidge + 0.008, ny);
      r = lerp(r, 128, backMask * 0.85);
      g = lerp(g, 154, backMask * 0.85);
      b = lerp(b, 206, backMask * 0.85);

      // Foreground deep indigo-teal hill curve
      const frontRidge = 0.71 - 0.065 * Math.sin(nx * 4.1 - 0.3) + 0.03 * Math.sin(nx * 7.5 + 1.2);
      const frontMask = smoothstep(frontRidge - 0.008, frontRidge + 0.008, ny);
      const hillT = clamp((ny - 0.66) / 0.34);
      const hr = lerp(42, 24, hillT);
      const hg = lerp(74, 46, hillT);
      const hb = lerp(128, 88, hillT);
      r = lerp(r, hr, frontMask);
      g = lerp(g, hg, frontMask);
      b = lerp(b, hb, frontMask);

      // Subtle glossy top inner highlight
      const rim = Math.max(0, 1 - Math.abs(dist + 0.012) / 0.016) * clamp(1 - ny * 1.4);
      r = lerp(r, 255, rim * 0.35);
      g = lerp(g, 255, rim * 0.35);
      b = lerp(b, 255, rim * 0.35);

      const idx = (y * size + x) * 4;
      buf[idx] = Math.round(clamp(r / 255) * 255);
      buf[idx + 1] = Math.round(clamp(g / 255) * 255);
      buf[idx + 2] = Math.round(clamp(b / 255) * 255);
      buf[idx + 3] = Math.round(clamp(alphaMask) * 255);
    }
  }
  return buf;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePNG(size, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter type 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', compressed), pngChunk('IEND', Buffer.alloc(0))]);
}

function buildICO(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(entries.length, 4);

  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;
  entries.forEach((e, i) => {
    const o = i * 16;
    dir[o] = e.size >= 256 ? 0 : e.size;
    dir[o + 1] = e.size >= 256 ? 0 : e.size;
    dir[o + 2] = 0;
    dir[o + 3] = 0;
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(e.png.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += e.png.length;
  });
  return Buffer.concat([header, dir, ...entries.map((e) => e.png)]);
}

const sizes = [16, 32, 48, 256];
const entries = sizes.map((size) => ({ size, png: encodePNG(size, renderRGBA(size)) }));
const png256 = entries.find((e) => e.size === 256).png;

fs.writeFileSync(path.join(OUT_DIR, 'daylight.png'), png256);
fs.writeFileSync(path.join(OUT_DIR, 'daylight.ico'), buildICO(entries));
console.log('Generated assets/daylight.png and assets/daylight.ico');
