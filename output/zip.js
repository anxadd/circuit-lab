// A .docx is a ZIP file. This writes one without compression, which Word and
// Google Docs both accept, so no library is needed.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };

// files: [[name, string or Uint8Array]] -> Uint8Array
export function zip(files, when = new Date()) {
  const enc = new TextEncoder(), parts = [], central = [];
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1), date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  let at = 0;
  const put = (b) => { parts.push(b); at += b.length; };
  const record = (sig, fields) => { const b = new Uint8Array(4 + fields.reduce((s, [n]) => s + n, 0)), v = new DataView(b.buffer); v.setUint32(0, sig, true); let o = 4; for (const [n, x] of fields) { if (n === 2) v.setUint16(o, x, true); else v.setUint32(o, x, true); o += n; } return b; };
  for (const [name, body] of files) {
    const n = enc.encode(name), data = typeof body === 'string' ? enc.encode(body) : body, c = crc(data), start = at;
    const common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, c], [4, data.length], [4, data.length], [2, n.length], [2, 0]];
    put(record(0x04034b50, common)); put(n); put(data);
    central.push([record(0x02014b50, [[2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, start]]), n]);
  }
  const dir = at;
  for (const [h, n] of central) { put(h); put(n); }
  put(record(0x06054b50, [[2, 0], [2, 0], [2, central.length], [2, central.length], [4, at - dir], [4, dir], [2, 0]]));
  const out = new Uint8Array(at); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
