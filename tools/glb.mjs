import zlib from 'node:zlib';

// A binary glTF, read and written with node alone. Only what the model of a fighter needs (docs/model.md).
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const GET = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' };
const FULL = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

export function readGlb(file) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) throw new Error('not a binary glTF 2.0');
  let json = null, bin = null;
  for (let at = 12; at < view.getUint32(8, true);) {
    const length = view.getUint32(at, true), type = view.getUint32(at + 4, true), body = file.subarray(at + 8, at + 8 + length);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(body)); else if (type === 0x004e4942) bin = body;
    at += 8 + length;
  }
  // the rows of an accessor, as numbers
  const rows = (index) => {
    const a = json.accessors[index], v = json.bufferViews[a.bufferView], n = PARTS[a.type], step = v.byteStride || n * SIZE[a.componentType];
    const from = (v.byteOffset || 0) + (a.byteOffset || 0), data = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), full = a.normalized ? FULL[a.componentType] : 1;
    return Array.from({ length: a.count }, (_, i) => Array.from({ length: n }, (_, j) => data[GET[a.componentType]](from + i * step + j * SIZE[a.componentType], true) / full));
  };
  const image = (i) => { const v = json.bufferViews[json.images[i].bufferView]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };
  return { json, rows, image };
}

// `json` without buffers, and a function that puts bytes in the only one.
export function createGlb(json) {
  const parts = []; let size = 0;
  json.bufferViews = []; json.accessors = [];
  const put = (bytes) => {
    json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.byteLength });
    const pad = (4 - (bytes.byteLength % 4)) % 4; parts.push(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), Buffer.alloc(pad)); size += bytes.byteLength + pad;
    return json.bufferViews.length - 1;
  };
  const type = new Map([[Uint8Array, 5121], [Uint16Array, 5123], [Uint32Array, 5125], [Float32Array, 5126]]);
  return {
    put,
    accessor(data, kind, more = {}) {
      json.accessors.push({ bufferView: put(data), componentType: type.get(data.constructor), count: data.length / PARTS[kind], type: kind, ...more });
      return json.accessors.length - 1;
    },
    bytes() {
      json.buffers = [{ byteLength: size }];
      let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
      const head = (n, id) => { const b = Buffer.alloc(8); b.writeUInt32LE(n, 0); b.writeUInt32LE(id, 4); return b; };
      const top = Buffer.alloc(12); top.writeUInt32LE(0x46546c67, 0); top.writeUInt32LE(2, 4); top.writeUInt32LE(12 + 8 + text.length + 8 + size, 8);
      return Buffer.concat([top, head(text.length, 0x4e4f534a), text, head(size, 0x004e4942), ...parts]);
    },
  };
}

// The width and the height of a PNG, a JPEG or a WebP.
export function sizeOf(b) {
  if (b[0] === 0x89) { const v = new DataView(b.buffer, b.byteOffset); return [v.getUint32(16), v.getUint32(20)]; }
  if (b[0] === 0xff) {
    for (let at = 2; at < b.length;) {
      const kind = b[at + 1], long = (b[at + 2] << 8) | b[at + 3];
      if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) return [(b[at + 7] << 8) | b[at + 8], (b[at + 5] << 8) | b[at + 6]];
      at += 2 + long;
    }
  }
  if (String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') {
    const kind = String.fromCharCode(...b.subarray(12, 16));
    if (kind === 'VP8X') return [1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16))];
    if (kind === 'VP8L') return [1 + (b[21] | ((b[22] & 63) << 8)), 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 15) << 10))];
    return [(b[26] | (b[27] << 8)) & 0x3fff, (b[28] | (b[29] << 8)) & 0x3fff];
  }
  return null;
}

// Is every pixel what it was when the picture was saved? A PNG, or a WebP without loss.
export function lossless(b) {
  if (b[0] === 0x89) return true;
  if (String.fromCharCode(...b.subarray(8, 12)) !== 'WEBP') return false;
  for (let at = 12; at + 8 <= b.length;) { if (String.fromCharCode(...b.subarray(at, at + 4)) === 'VP8L') return true; const size = b[at + 4] | (b[at + 5] << 8) | (b[at + 6] << 16) | (b[at + 7] << 24); at += 8 + size + (size & 1); }
  return false;
}

const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name), data]), out = Buffer.alloc(body.length + 8);
  let c = 0xffffffff; for (const x of body) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
// A PNG of `side` x `side`, `at(x, y)` gives [r, g, b].
export function png(side, at) {
  const raw = Buffer.alloc(side * (1 + 3 * side));
  for (let y = 0; y < side; y++) {
    raw[y * (1 + 3 * side)] = 1; // each byte against the one on its left
    let was = [0, 0, 0];
    for (let x = 0; x < side; x++) { const c = at(x, y); for (let i = 0; i < 3; i++) raw[y * (1 + 3 * side) + 1 + 3 * x + i] = (c[i] - was[i]) & 255; was = c; }
  }
  const head = Buffer.alloc(13); head.writeUInt32BE(side, 0); head.writeUInt32BE(side, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
