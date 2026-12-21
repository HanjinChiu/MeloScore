/* Local fflate-compatible subset for MSCZ Viewer, backed by pako 1.0.11.
 * Supports the APIs used by the viewer: ZIP, zlib/gzip and UTF-8 helpers.
 */
const pako = globalThis.pako;
if (!pako) throw new Error("Local pako library is not loaded before fflate-local.js");

const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder("utf-8") : null;

export function strToU8(value) {
  if (value instanceof Uint8Array) return value;
  if (encoder) return encoder.encode(String(value));
  const s = unescape(encodeURIComponent(String(value)));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export function strFromU8(bytes, latin1 = false) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (latin1) return Array.from(data, b => String.fromCharCode(b)).join("");
  if (decoder) return decoder.decode(data);
  let out = "";
  for (let i = 0; i < data.length; i += 0x8000) out += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return decodeURIComponent(escape(out));
}

export function zlibSync(data, options = {}) { return pako.deflate(data, options); }
export function unzlibSync(data, options = {}) { return pako.inflate(data, options); }
export function gunzipSync(data, options = {}) { return pako.ungzip(data, options); }

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(data) {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function concatBytes(chunks, total) {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
  return out;
}
function findEOCD(view) {
  const min = Math.max(0, view.byteLength - 22 - 0xffff);
  for (let p = view.byteLength - 22; p >= min; p--) {
    if (view.getUint32(p, true) === 0x06054b50) return p;
  }
  throw new Error("MSCZ ZIP 中搵唔到 End of Central Directory。");
}

export function unzipSync(input, options = {}) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEOCD(view);
  const disk = view.getUint16(eocd + 4, true);
  const centralDisk = view.getUint16(eocd + 6, true);
  if (disk !== 0 || centralDisk !== 0) throw new Error("MSCZ ZIP 分卷格式唔支援。");
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const result = Object.create(null);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("MSCZ ZIP 中央目錄格式無效。");
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const crc = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const nameBytes = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = (flags & 0x0800) ? strFromU8(nameBytes) : strFromU8(nameBytes, true);
    cursor += 46 + nameLength + extraLength + commentLength;
    if ((flags & 1) !== 0) throw new Error("MSCZ ZIP 使用加密內容，無法開啟。");
    if (name.endsWith("/")) continue;
    if (options.filter && !options.filter({ name, originalSize: uncompressedSize, compressedSize, compression: method })) continue;
    if (view.getUint32(localOffset, true) !== 0x04034b50) throw new Error(`ZIP local header 無效：${name}`);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataOffset, dataOffset + compressedSize);
    let content;
    if (method === 0) content = compressed.slice();
    else if (method === 8) content = pako.inflateRaw(compressed);
    else throw new Error(`不支援 ZIP compression method ${method}：${name}`);
    if (content.length !== uncompressedSize) throw new Error(`ZIP 解壓後大小不符：${name}`);
    if (crc32(content) !== crc) throw new Error(`ZIP CRC 檢查失敗：${name}`);
    result[name] = content;
  }
  return result;
}

export function zipSync(files, options = {}) {
  const names = Object.keys(files);
  const localChunks = [];
  const centralChunks = [];
  let localOffset = 0;
  for (const name of names) {
    const nameBytes = strToU8(name);
    const raw = typeof files[name] === "string" ? strToU8(files[name]) : (files[name] instanceof Uint8Array ? files[name] : new Uint8Array(files[name]));
    const compressed = pako.deflateRaw(raw, { level: options.level ?? 6 });
    const checksum = crc32(raw);
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 8, true); lv.setUint32(14, checksum, true); lv.setUint32(18, compressed.length, true); lv.setUint32(22, raw.length, true);
    lv.setUint16(26, nameBytes.length, true); local.set(nameBytes, 30);
    localChunks.push(local, compressed);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 8, true); cv.setUint32(16, checksum, true);
    cv.setUint32(20, compressed.length, true); cv.setUint32(24, raw.length, true); cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, localOffset, true); central.set(nameBytes, 46);
    centralChunks.push(central);
    localOffset += local.length + compressed.length;
  }
  const centralSize = centralChunks.reduce((n, b) => n + b.length, 0);
  const central = concatBytes(centralChunks, centralSize);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, names.length, true); ev.setUint16(10, names.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, localOffset, true);
  return concatBytes([...localChunks, central, end], localOffset + centralSize + end.length);
}

export class Zlib {
  constructor(options = {}, ondata = () => {}) {
    this.ondata = ondata;
    this._stream = new pako.Deflate(options);
    this._stream.onData = chunk => this.ondata?.(chunk);
  }
  push(data, final = false) {
    this._stream.push(data, final);
    if (this._stream.err) throw new Error(this._stream.msg || "Deflate error");
  }
}
