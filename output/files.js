// CSV, images and downloads.
const cell = (v) => {
  if (v && typeof v === 'object') return Number.isFinite(v.n) ? String(Number(v.n.toPrecision(10))) : '';
  let s = String(v).replace('–', '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
// Phasor rows gain a unit column, because rows mix volts and amps.
export function toCSV(tables) {
  return tables.map((t) => {
    const unitAt = t.csvHeads.indexOf('Unit');
    const rows = t.rows.map((r) => (unitAt < 0 ? r : [...r.slice(0, unitAt), (t.unitBefore ? r[unitAt] : r[unitAt - 1]).unit, ...r.slice(unitAt)]));
    return [t.csvHeads, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  }).join('\r\n\r\n') + '\r\n';
}

export const safeName = (s) => s.replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().replace(/\s+/g, '-') || 'circuit';
export function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function canvasImage(w, h, scale, draw) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale); c.height = Math.round(h * scale);
  const g = c.getContext('2d'); g.scale(scale, scale); draw(g);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("This device couldn't make the image."))), 'image/png'));
}
export async function svgImage(svg, w, h, scale) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image(); img.src = url; await img.decode();
    return await canvasImage(w, h, scale, (g) => { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); });
  } finally { URL.revokeObjectURL(url); }
}
export async function fontCSS() { // a picture can't load files, so put the font inside it
  const one = async (w) => {
    const buf = new Uint8Array(await (await fetch(new URL(`../assets/barlow-${w}.woff2`, import.meta.url))).arrayBuffer());
    let s = ''; for (const b of buf) s += String.fromCharCode(b);
    return `@font-face{font-family:"Barlow Semi Condensed";font-weight:${w};src:url(data:font/woff2;base64,${btoa(s)})}`;
  };
  return (await Promise.all([one(400), one(600)])).join('');
}
