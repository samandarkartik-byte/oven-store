// ============================================================
//  OVÉN — 3D phone & case engine (Three.js)
//  Builds phones + cases procedurally (no model files):
//  · brand-specific camera islands (iPhone / Galaxy / OnePlus / Pixel)
//  · case constructions: shell, slim, rugged armour + kickstand,
//    clear hybrid + bumper, card-pocket wallet, book folio
//  · procedural leather / suede / linen / tweed / carbon / geometric /
//    soft-touch / tortoiseshell / clear materials, MagSafe rings
//  · live gold-foil monogram, tempered-glass screen guards
//  Smoothness: frame-rate independent damping, adaptive resolution,
//  shader pre-compilation before swaps, idle-time thumbnail rendering
//  with an IndexedDB cache.
// ============================================================
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const W = 7.8, H = 16.2;                     // case outer footprint
const CORNER = 1.15;                         // corner radius
const PX = 640 / W;                          // texture pixels per world unit
const THUMB_VERSION = 'oven-v3';             // bump to invalidate cached thumbnails

// per-construction thickness
const STYLE = {
  shell: { D: 1.0, bevel: 0.24 },
  slim: { D: 0.8, bevel: 0.18 },
  armor: { D: 1.3, bevel: 0.3 },
  hybrid: { D: 1.08, bevel: 0.26 },
  wallet: { D: 1.0, bevel: 0.24 },
  folio: { D: 1.0, bevel: 0.24 },
};

// ---------- helpers ----------
const rand = mulberry32(7);
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function roundedRectShape(w, h, r, cx = 0, cy = 0, Ctor = THREE.Shape) {
  const s = new Ctor();
  const x = cx - w / 2, y = cy - h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const roundedRectPath = (w, h, r, cx, cy) => roundedRectShape(w, h, r, cx, cy, THREE.Path);
function ctxRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function shade(hex, amt) {
  const c = new THREE.Color(hex);
  if (amt > 0) c.lerp(new THREE.Color('#ffffff'), amt); else c.lerp(new THREE.Color('#000000'), -amt);
  return '#' + c.getHexString();
}
function luminance(hex) { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }
function rgbOf(hex) { const c = new THREE.Color(hex); return `${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0}`; }
function noise(ctx, w, h, amt) {
  const img = ctx.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rand() - 0.5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  ctx.putImageData(img, 0, 0);
}
/** canvas → texture whose UVs come from local x/y of a panel of size pw × ph centred on the origin */
function panelTex(c, pw, ph, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / pw, 1 / ph);
  t.offset.set(0.5, 0.5);
  return t;
}
function plainTex(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

function stitches(ctx, tw, th, color, inset, rPx, { len = 14, gap = 9, width = 3.2, groove = true, sides = 'all' } = {}) {
  const r = Math.max(4, rPx - inset);
  const path = (dx, dy, ins) => {
    if (sides === 'all') { ctxRoundRect(ctx, ins + dx, ins + dy, tw - 2 * ins, th - 2 * ins, r); return; }
    // pocket: left, bottom, right (open at the top)
    ctx.beginPath(); ctx.moveTo(ins + dx, dy); ctx.lineTo(ins + dx, th - ins - r + dy);
    ctx.arcTo(ins + dx, th - ins + dy, ins + r + dx, th - ins + dy, r); ctx.lineTo(tw - ins - r + dx, th - ins + dy);
    ctx.arcTo(tw - ins + dx, th - ins + dy, tw - ins + dx, th - ins - r + dy, r); ctx.lineTo(tw - ins + dx, dy);
  };
  ctx.save();
  if (groove) { ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 2; path(0, 0, inset - 9); ctx.stroke(); }
  ctx.setLineDash([len, gap]); ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = width + 1.6; path(1, 1.5, inset); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = width; path(0, 0, inset); ctx.stroke();
  ctx.restore();
}

// ---------- procedural surfaces ----------
const texCache = new Map();
/**
 * Colour + bump maps for a panel of pw × ph world units.
 * opts: { stitch: bool, pocket: bool, inset: px, corner: world units }
 */
function surface(cfg, pw = W, ph = H, opts = {}) {
  const key = [cfg.material, cfg.color, cfg.thread, cfg.alt, cfg.stripe, pw, ph, opts.pocket, opts.stitch].join('|');
  if (texCache.has(key)) return texCache.get(key);
  const TW = Math.round(pw * PX), TH = Math.round(ph * PX);
  const rPx = (opts.corner ?? CORNER) * PX;
  const col = canvas(TW, TH), bmp = canvas(TW, TH);
  const c = col.getContext('2d', { willReadFrequently: true }), b = bmp.getContext('2d', { willReadFrequently: true });
  const base = cfg.color;
  c.fillStyle = base; c.fillRect(0, 0, TW, TH);
  b.fillStyle = '#808080'; b.fillRect(0, 0, TW, TH);
  const stitch = opts.stitch !== false;
  const sOpts = opts.pocket ? { sides: 'pocket' } : {};
  let out;

  switch (cfg.material) {
    case 'pebble': {
      const n = (TW * TH) / 34;
      for (let i = 0; i < n; i++) {
        const x = rand() * TW, y = rand() * TH, r = 1.8 + rand() * 3.6;
        const g = 70 + rand() * 116 | 0;
        b.fillStyle = `rgb(${g},${g},${g})`;
        b.beginPath(); b.ellipse(x, y, r, r * (0.7 + rand() * 0.5), rand() * 3, 0, 7); b.fill();
      }
      if ('filter' in b) { b.filter = 'blur(0.7px)'; b.drawImage(bmp, 0, 0); b.filter = 'none'; }
      c.globalAlpha = 0.3; c.globalCompositeOperation = 'overlay'; c.drawImage(bmp, 0, 0);
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
      noise(c, TW, TH, 10);
      if (stitch) { stitches(c, TW, TH, cfg.thread, opts.inset || 44, rPx, sOpts); stitches(b, TW, TH, '#fff', opts.inset || 44, rPx, { ...sOpts, groove: false }); }
      out = { rough: 0.6, bumpScale: 2.2, sheen: 0.35 };
      break;
    }
    case 'saddle': {
      for (let i = 0; i < 90 * (pw * ph) / (W * H); i++) {
        const x = rand() * TW, y = rand() * TH, r = 40 + rand() * 170;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, rand() > 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,230,200,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
      noise(c, TW, TH, 7); noise(b, TW, TH, 18);
      c.save(); c.strokeStyle = 'rgba(20,8,0,.35)'; c.lineWidth = 26; if ('filter' in c) c.filter = 'blur(10px)';
      ctxRoundRect(c, 0, 0, TW, TH, rPx); c.stroke(); c.restore();
      if (stitch) { stitches(c, TW, TH, cfg.thread, opts.inset || 46, rPx, { ...sOpts, len: 16, gap: 10, width: 3.6 }); stitches(b, TW, TH, '#fff', opts.inset || 46, rPx, { ...sOpts, len: 16, gap: 10, width: 3.6, groove: false }); }
      out = { rough: 0.36, bumpScale: 0.5, clearcoat: 0.35 };
      break;
    }
    case 'suede': {
      noise(c, TW, TH, 26);
      c.globalAlpha = 0.05;
      for (let i = 0; i < 900; i++) {
        c.strokeStyle = rand() > 0.5 ? '#fff' : '#000'; c.lineWidth = 1 + rand() * 3;
        const x = rand() * TW, y = rand() * TH; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rand() * 30 - 15, y + 20 + rand() * 40); c.stroke();
      }
      c.globalAlpha = 1;
      noise(b, TW, TH, 60);
      out = { rough: 1, bumpScale: 0.9, sheen: 1, sheenColor: shade(base, 0.45) };
      break;
    }
    case 'linen': {
      if (cfg.stripe) { const sw = 46; for (let x = 0; x < TW; x += sw * 2) { c.fillStyle = cfg.stripe; c.fillRect(x + sw * 0.5, 0, sw, TH); } }
      for (let y = 0; y < TH; y += 3) { c.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rand() * 0.07})`; c.fillRect(0, y, TW, 1.5); }
      for (let x = 0; x < TW; x += 3) { c.fillStyle = `rgba(${rand() > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + rand() * 0.06})`; c.fillRect(x, 0, 1.5, TH); }
      noise(c, TW, TH, 12);
      for (let y = 0; y < TH; y += 3) { b.fillStyle = `rgba(255,255,255,${0.2 + rand() * 0.3})`; b.fillRect(0, y, TW, 1.4); }
      for (let x = 0; x < TW; x += 3) { b.fillStyle = `rgba(0,0,0,${0.15 + rand() * 0.25})`; b.fillRect(x, 0, 1.4, TH); }
      if (stitch) stitches(c, TW, TH, cfg.thread, 40, rPx, { len: 10, gap: 8, width: 2.6, groove: false });
      out = { rough: 0.92, bumpScale: 1.2, sheen: 0.4, sheenColor: '#ffffff', trim: '#8a4b23' };
      break;
    }
    case 'tweed': {
      const cw = 26;
      for (let k = 0; k * cw < TW + cw; k++) {
        const x0 = k * cw, dir = k % 2 ? 1 : -1;
        for (let y = -cw; y < TH + cw; y += 6) {
          const r = rand();
          c.strokeStyle = r > 0.55 ? cfg.alt : r > 0.2 ? base : shade(base, -0.35);
          c.lineWidth = 3.4; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + cw, y + dir * cw * 0.55); c.stroke();
          b.strokeStyle = r > 0.5 ? '#bbb' : '#555'; b.lineWidth = 3.4; b.beginPath(); b.moveTo(x0, y); b.lineTo(x0 + cw, y + dir * cw * 0.55); b.stroke();
        }
        c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x0 - 0.8, 0, 1.6, TH);
      }
      for (let i = 0; i < 1400; i++) { c.fillStyle = ['#b23a2a', '#d9b24a', '#3d6b8a', '#e8e0cc'][i % 4]; c.globalAlpha = 0.5; c.fillRect(rand() * TW, rand() * TH, 1.5 + rand() * 2, 1 + rand()); }
      c.globalAlpha = 1;
      noise(c, TW, TH, 16);
      out = { rough: 0.95, bumpScale: 1.6, sheen: 0.6, sheenColor: shade(cfg.alt || base, 0.3), trim: '#3a2318' };
      break;
    }
    case 'carbon': { // twill-weave carbon-fibre pattern (armour back plates)
      const s = 9;
      for (let y = 0; y < TH; y += s) for (let x = 0; x < TW; x += s) {
        const k = ((x / s | 0) + (y / s | 0)) % 4 < 2;
        const g = c.createLinearGradient(x, y, k ? x + s : x, k ? y : y + s);
        g.addColorStop(0, shade(base, k ? 0.16 : -0.2)); g.addColorStop(0.5, shade(base, k ? 0.05 : 0.08)); g.addColorStop(1, shade(base, k ? -0.18 : -0.1));
        c.fillStyle = g; c.fillRect(x, y, s, s);
        b.fillStyle = k ? '#9a9a9a' : '#6a6a6a'; b.fillRect(x, y, s, s);
      }
      out = { rough: 0.34, bumpScale: 0.6, clearcoat: 0.7 };
      break;
    }
    case 'geo': { // embossed diamond lattice inside a smooth border
      noise(c, TW, TH, 6);
      const m = 64, s = 30;
      for (let y = m; y < TH - m; y += s) for (let x = m + ((y / s | 0) % 2) * s / 2; x < TW - m; x += s) {
        const pts = [[x, y - s * 0.5], [x + s * 0.42, y], [x, y + s * 0.5], [x - s * 0.42, y]];
        const shape = (ctx, fill) => { ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
        const gb = b.createLinearGradient(x - s / 2, y - s / 2, x + s / 2, y + s / 2);
        gb.addColorStop(0, '#d8d8d8'); gb.addColorStop(1, '#3a3a3a'); shape(b, gb);
        const gc = c.createLinearGradient(x - s / 2, y - s / 2, x + s / 2, y + s / 2);
        gc.addColorStop(0, 'rgba(255,255,255,.07)'); gc.addColorStop(1, 'rgba(0,0,0,.12)'); shape(c, gc);
      }
      c.strokeStyle = 'rgba(0,0,0,.18)'; c.lineWidth = 2; ctxRoundRect(c, m - 14, m - 14, TW - 2 * m + 28, TH - 2 * m + 28, rPx - m + 14); c.stroke();
      out = { rough: 0.72, bumpScale: 1.4, sheen: 0.25, sheenColor: shade(base, 0.4) };
      break;
    }
    case 'matte': {
      noise(c, TW, TH, 5); noise(b, TW, TH, 14);
      out = { rough: 0.78, bumpScale: 0.25, sheen: 0.35, sheenColor: shade(base, 0.5) };
      break;
    }
    case 'tortoise': {
      const blob = (color, n, rmin, rmax, a) => {
        const rgb = rgbOf(color);
        for (let i = 0; i < n; i++) {
          const x = rand() * TW, y = rand() * TH, r = rmin + rand() * (rmax - rmin);
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.6, `rgba(${rgb},${a * 0.6})`); g.addColorStop(1, `rgba(${rgb},0)`);
          c.fillStyle = g;
          c.save(); c.translate(x, y); c.rotate(rand() * 3); c.scale(1, 0.5 + rand() * 0.8); c.translate(-x, -y);
          c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
        }
      };
      blob(cfg.alt, 140, 25, 110, 0.75); blob(shade(cfg.alt, 0.25), 60, 10, 40, 0.6); blob(cfg.thread, 120, 12, 70, 0.8); blob('#e8b45a', 40, 6, 22, 0.35);
      out = { rough: 0.12, bumpScale: 0, clearcoat: 1 };
      break;
    }
    default:
      out = { rough: 0.5, bumpScale: 0 };
  }
  if (opts.pocket) { // thumb notch shadow at the pocket mouth
    const g = c.createRadialGradient(TW / 2, 0, 0, TW / 2, 0, 70);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.75, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(TW / 2, 0, 70, 48, 0, 0, Math.PI); c.fill();
  }
  out.map = panelTex(col, pw, ph);
  out.bump = panelTex(bmp, pw, ph, false);
  texCache.set(key, out);
  return out;
}

// ---------- screen wallpaper ----------
const screenCache = new Map();
function screenTexture(brand) {
  if (screenCache.has(brand)) return screenCache.get(brand);
  const sw = 600, sh = Math.round(600 * (H - 0.84) / (W - 0.84));
  const cv = canvas(sw, sh), x = cv.getContext('2d');
  const g = x.createLinearGradient(0, 0, sw * 0.3, sh);
  g.addColorStop(0, '#0f2219'); g.addColorStop(0.55, '#1d3a2b'); g.addColorStop(1, '#3a2a17');
  x.fillStyle = g; x.fillRect(0, 0, sw, sh);
  const rg = x.createRadialGradient(sw * 0.8, sh * 0.72, 10, sw * 0.8, sh * 0.72, sh * 0.55);
  rg.addColorStop(0, 'rgba(201,169,110,.45)'); rg.addColorStop(1, 'rgba(201,169,110,0)');
  x.fillStyle = rg; x.fillRect(0, 0, sw, sh);
  x.strokeStyle = 'rgba(201,169,110,.07)'; x.lineWidth = 1;
  for (let i = -sh; i < sw; i += 16) { x.beginPath(); x.moveTo(i, sh); x.lineTo(i + sh, 0); x.stroke(); }
  x.fillStyle = 'rgba(255,255,255,.92)'; x.textAlign = 'center';
  x.font = '500 26px "Jost", system-ui, sans-serif';
  x.fillText(new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }), sw / 2, sh * 0.13);
  x.font = '300 150px "Jost", system-ui, sans-serif';
  x.fillText('10:09', sw / 2, sh * 0.25);
  x.font = '500 30px "Cormorant Garamond", serif'; x.fillStyle = 'rgba(232,214,170,.9)';
  if ('letterSpacing' in x) x.letterSpacing = '12px';
  x.fillText('OVÉN', sw / 2 + 6, sh * 0.9);
  if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.font = '600 22px "Jost", system-ui, sans-serif'; x.fillStyle = '#fff'; x.textAlign = 'left';
  x.fillText('9:41', 46, 52);
  x.fillRect(sw - 92, 34, 40, 18); x.fillRect(sw - 50, 39, 4, 8);
  x.fillStyle = '#000';
  if (brand === 'apple') { ctxRoundRect(x, sw / 2 - 72, 26, 144, 42, 21); x.fill(); }
  else { x.beginPath(); x.arc(sw / 2, 46, 15, 0, 7); x.fill(); }
  x.fillStyle = 'rgba(255,255,255,.8)'; ctxRoundRect(x, sw / 2 - 90, sh - 26, 180, 8, 4); x.fill();
  const t = plainTex(cv);
  screenCache.set(brand, t);
  return t;
}

// ---------- text / card / lining textures ----------
const miscCache = new Map();
function cached(key, make) { if (!miscCache.has(key)) miscCache.set(key, make()); return miscCache.get(key); }
function textTexture(text, { italic = true, size = 300, spacing = 0, w = 1024, h = 512, font = 'Cormorant Garamond' } = {}) {
  return cached(['t', text, italic, size, spacing, w, h, font].join('|'), () => {
    const cv = canvas(w, h), x = cv.getContext('2d');
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `${italic ? 'italic ' : ''}500 ${size}px "${font}", serif`;
    if ('letterSpacing' in x) x.letterSpacing = spacing + 'px';
    x.fillText(text, w / 2 + spacing / 2, h / 2 + size * 0.04);
    return plainTex(cv);
  });
}
function cardTexture(kind) {
  return cached('card' + kind, () => {
    const cv = canvas(500, 316), x = cv.getContext('2d');
    const g = x.createLinearGradient(0, 0, 500, 316);
    if (kind === 0) { g.addColorStop(0, '#1d3a2b'); g.addColorStop(1, '#0d1c14'); } else { g.addColorStop(0, '#efe7d6'); g.addColorStop(1, '#d6c9ae'); }
    x.fillStyle = g; ctxRoundRect(x, 0, 0, 500, 316, 22); x.fill();
    const cg = x.createLinearGradient(40, 0, 110, 0); cg.addColorStop(0, '#e8cf8a'); cg.addColorStop(1, '#a8854b');
    x.fillStyle = cg; ctxRoundRect(x, 42, 40, 70, 54, 8); x.fill();
    x.fillStyle = kind === 0 ? 'rgba(232,214,170,.85)' : '#1d3a2b';
    x.font = '500 30px "Jost", sans-serif'; x.fillText('•••• 1919', 42, 260);
    return plainTex(cv);
  });
}
function liningTexture(color) {
  return cached('lining' + color, () => {
    const tw = Math.round((W - 0.6) * PX * 0.7), th = Math.round((H - 0.6) * PX * 0.7);
    const cv = canvas(tw, th), x = cv.getContext('2d', { willReadFrequently: true });
    x.fillStyle = color; x.fillRect(0, 0, tw, th);
    noise(x, tw, th, 22);
    [0.56, 0.66, 0.76].forEach((p, i) => { // two card slots + a note pocket
      const y = th * p;
      x.fillStyle = `rgba(0,0,0,${0.12 + i * 0.03})`; x.fillRect(24, y, tw - 48, th * 0.1);
      x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 2; x.beginPath(); x.moveTo(24, y); x.quadraticCurveTo(tw / 2, y + 16, tw - 24, y); x.stroke();
    });
    x.setLineDash([9, 7]); x.strokeStyle = 'rgba(255,240,210,.6)'; x.lineWidth = 2.2; ctxRoundRect(x, 18, 18, tw - 36, th - 36, 40); x.stroke();
    x.setLineDash([]); x.fillStyle = 'rgba(0,0,0,.28)'; x.font = 'italic 34px "Cormorant Garamond", serif'; x.textAlign = 'center';
    x.fillText('Made by hand in Bombay', tw / 2, th * 0.3);
    return plainTex(cv);
  });
}

// ---------- shared geometries ----------
const geoCache = new Map();
function geo(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }
function slab(w, h, d, r, bevel, holeInset = 0) {
  const shape = roundedRectShape(w - 2 * bevel, h - 2 * bevel, Math.max(0.05, r - bevel));
  if (holeInset) shape.holes.push(roundedRectPath(w - 2 * holeInset, h - 2 * holeInset, Math.max(0.05, r - holeInset)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 20 });
  g.translate(0, 0, -(d - 2 * bevel) / 2);
  g.computeVertexNormals();
  return g;
}
function planeFromShape(shape, w, h) {
  const g = new THREE.ShapeGeometry(shape, 24);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
  return g;
}
function ringGeo(outer, inner, depth, kind = 'circle', ow = 0, oh = 0) {
  let s;
  if (kind === 'circle') {
    s = new THREE.Shape(); s.absarc(0, 0, outer, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, inner, 0, Math.PI * 2, true); s.holes.push(hole);
  } else {
    const gap = outer - inner;
    s = roundedRectShape(ow, oh, outer);
    s.holes.push(roundedRectPath(ow - 2 * gap, oh - 2 * gap, inner));
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 40 });
}

// ---------- materials ----------
const M = {
  metalDark: () => new THREE.MeshPhysicalMaterial({ color: '#2a2a2c', metalness: 1, roughness: 0.28 }),
  metalLight: () => new THREE.MeshPhysicalMaterial({ color: '#c9c5bd', metalness: 1, roughness: 0.25 }),
  gunmetal: () => new THREE.MeshPhysicalMaterial({ color: '#55585e', metalness: 1, roughness: 0.38 }),
  gold: () => new THREE.MeshPhysicalMaterial({ color: '#c9a35a', metalness: 1, roughness: 0.22 }),
  glassBlack: () => new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, metalness: 0.2 }),
  lensCoat: () => new THREE.MeshPhysicalMaterial({ color: '#0b0b1e', roughness: 0.05, metalness: 0.4, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 600], clearcoat: 1 }),
  frosted: (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.42, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
  flash: () => new THREE.MeshPhysicalMaterial({ color: '#efe6cf', roughness: 0.35, emissive: '#3a3222', clearcoat: 1 }),
  clear: (tint = '#ffffff', dist = 6) => new THREE.MeshPhysicalMaterial({
    color: tint, metalness: 0, roughness: 0.04, transmission: 1, thickness: 0.5, ior: 1.5, transparent: true,
    clearcoat: 1, clearcoatRoughness: 0.02, attenuationColor: tint, attenuationDistance: dist,
  }),
};

function surfaceMaterial(s, cfg) {
  const m = new THREE.MeshPhysicalMaterial({ map: s.map, roughness: s.rough, metalness: 0 });
  if (s.bumpScale) { m.bumpMap = s.bump; m.bumpScale = s.bumpScale; }
  if (s.sheen) { m.sheen = s.sheen; m.sheenRoughness = 0.6; m.sheenColor = new THREE.Color(s.sheenColor || '#ffffff'); }
  if (s.clearcoat) { m.clearcoat = s.clearcoat; m.clearcoatRoughness = cfg.material === 'tortoise' ? 0.04 : 0.35; }
  m.userData.trim = s.trim;
  return m;
}
function caseMaterial(cfg, pw, ph, opts) {
  if (cfg.material === 'clear') return M.clear(cfg.color, cfg.color === '#3a3a3a' ? 1.2 : 6);
  return surfaceMaterial(surface(cfg, pw, ph, opts), cfg);
}

// ---------- lens assembly ----------
function lens(r, ringMat) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(geo('lr' + r, () => new THREE.CylinderGeometry(r, r * 1.03, 0.3, 56)), ringMat);
  ring.rotation.x = Math.PI / 2; ring.position.z = 0.15; g.add(ring);
  const glass = new THREE.Mesh(geo('lg' + r, () => new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.31, 56)), M.glassBlack());
  glass.rotation.x = Math.PI / 2; glass.position.z = 0.152; g.add(glass);
  const inner = new THREE.Mesh(geo('li' + r, () => new THREE.SphereGeometry(r * 0.5, 40, 20)), M.lensCoat());
  inner.scale.z = 0.25; inner.position.z = 0.29; g.add(inner);
  const dot = new THREE.Mesh(geo('ld' + r, () => new THREE.CircleGeometry(r * 0.16, 24)), new THREE.MeshBasicMaterial({ color: '#000' }));
  dot.position.z = 0.33; g.add(dot);
  return g;
}
function flash(r = 0.2) {
  const m = new THREE.Mesh(geo('fl' + r, () => new THREE.CylinderGeometry(r, r, 0.06, 32)), M.flash());
  m.rotation.x = Math.PI / 2; return m;
}

// ---------- camera islands ----------
function cameraIsland(brand, surroundMat, phoneColor, ringMetal, ZB, lift = 1) {
  const g = new THREE.Group();
  const rd = 0.14 * lift; // height of the case's raised camera surround
  if (brand === 'apple') {
    const s = 3.55, cx = -W / 2 + 0.42 + s / 2, cy = H / 2 - 0.42 - s / 2;
    const ring = new THREE.Mesh(geo('aring' + rd, () => ringGeo(1.05, 0.82, rd, 'rr', s + 0.46, s + 0.46)), surroundMat);
    ring.position.set(cx, cy, ZB - 0.04); g.add(ring);
    const plate = new THREE.Mesh(geo('aplate', () => slab(s, s, 0.24, 0.85, 0.08)), M.frosted(phoneColor));
    plate.position.set(cx, cy, ZB + 0.02); g.add(plate);
    const z = ZB + 0.14;
    [[-0.78, 0.8], [-0.78, -0.8], [0.8, 0]].forEach(([x, y]) => { const l = lens(0.66, ringMetal); l.position.set(cx + x, cy + y, z); g.add(l); });
    const f = flash(0.2); f.position.set(cx + 0.85, cy + 1.05, z + 0.03); g.add(f);
    const lidar = new THREE.Mesh(geo('lidar', () => new THREE.CircleGeometry(0.2, 32)), M.glassBlack()); lidar.position.set(cx + 0.85, cy - 1.05, z + 0.02); g.add(lidar);
  } else if (brand === 'samsung') {
    const cx = -W / 2 + 1.3;
    [H / 2 - 1.45, H / 2 - 3.0, H / 2 - 4.55].forEach((y) => {
      const ring = new THREE.Mesh(geo('sring' + rd, () => ringGeo(0.92, 0.72, rd)), surroundMat);
      ring.position.set(cx, y, ZB - 0.04); g.add(ring);
      const l = lens(0.6, ringMetal); l.position.set(cx, y, ZB - 0.02); g.add(l);
    });
    const f = flash(0.17); f.position.set(cx + 1.15, H / 2 - 2.2, ZB + 0.02); g.add(f);
  } else if (brand === 'google') {
    const bw = W - 0.9, bh = 1.75, cy = H / 2 - 2.35;
    const ring = new THREE.Mesh(geo('gring' + rd, () => ringGeo(bh / 2 + 0.22, bh / 2, rd, 'rr', bw + 0.44, bh + 0.44)), surroundMat);
    ring.position.set(0, cy, ZB - 0.04); g.add(ring);
    const bar = new THREE.Mesh(geo('gbar', () => slab(bw, bh, 0.5, bh / 2, 0.2)), M.metalLight());
    bar.position.set(0, cy, ZB + 0.1); g.add(bar);
    const win = new THREE.Mesh(geo('gwin', () => slab(3.9, 1.22, 0.12, 0.61, 0.04)), M.glassBlack());
    win.position.set(-0.95, cy, ZB + 0.35); g.add(win);
    [-2.2, -0.95, 0.3].forEach((x) => { const l = lens(0.45, M.metalDark()); l.position.set(x, cy, ZB + 0.2); g.add(l); });
    const f = flash(0.17); f.position.set(1.75, cy, ZB + 0.36); g.add(f);
  } else {
    const r = 1.85, cx = -W / 2 + 0.42 + r + 0.15, cy = H / 2 - 0.42 - r - 0.25;
    const ring = new THREE.Mesh(geo('oring' + rd, () => ringGeo(r + 0.24, r, rd)), surroundMat);
    ring.position.set(cx, cy, ZB - 0.04); g.add(ring);
    const disc = new THREE.Mesh(geo('odisc', () => new THREE.CylinderGeometry(r - 0.02, r, 0.3, 72)), ringMetal);
    disc.rotation.x = Math.PI / 2; disc.position.set(cx, cy, ZB + 0.1); g.add(disc);
    const top = new THREE.Mesh(geo('otop', () => new THREE.CircleGeometry(r - 0.16, 72)), M.frosted('#151517'));
    top.position.set(cx, cy, ZB + 0.26); g.add(top);
    [[-0.62, 0.62], [0.62, 0.62], [-0.62, -0.62]].forEach(([x, y]) => { const l = lens(0.5, M.metalDark()); l.position.set(cx + x, cy + y, ZB + 0.12); g.add(l); });
    const f = flash(0.2); f.position.set(cx + 0.62, cy - 0.62, ZB + 0.29); g.add(f);
  }
  return g;
}

function magRing(color, z, y = 0.2) {
  const g = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0.6, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  const ring = new THREE.Mesh(geo('magring', () => new THREE.RingGeometry(2.05, 2.3, 120)), m);
  ring.position.set(0, y, z + 0.006); g.add(ring);
  const tab = new THREE.Mesh(geo('magtab', () => new THREE.PlaneGeometry(0.24, 0.7)), m);
  tab.position.set(0, y - 2.85, z + 0.006); g.add(tab);
  return g;
}

// ---------- fonts ----------
let fontsReady = null;
export function ensureFonts() {
  if (!fontsReady) {
    fontsReady = document.fonts ? Promise.all([
      document.fonts.load('italic 500 100px "Cormorant Garamond"'), document.fonts.load('500 100px "Cormorant Garamond"'),
      document.fonts.load('300 100px "Jost"'), document.fonts.load('500 100px "Jost"'),
    ]).catch(() => {}) : Promise.resolve();
  }
  return fontsReady;
}

const PHONE_COLORS = { apple: '#3b3936', samsung: '#2d3138', oneplus: '#1d1f22', google: '#d9d4c8' };

function monogramPlane(cfg, baseColor) {
  const foil = cfg.monogram.foil || 'Gold';
  const m = foil === 'Blind'
    ? new THREE.MeshPhysicalMaterial({ color: shade(baseColor, -0.45), roughness: 0.7, transparent: true, opacity: 0.85 })
    : new THREE.MeshPhysicalMaterial({ color: foil === 'Silver' ? '#d8d8d6' : '#d4ad62', metalness: 1, roughness: 0.24, transparent: true });
  m.alphaMap = textTexture(cfg.monogram.text.toUpperCase().slice(0, 3), { italic: true, size: 300, spacing: 10 });
  m.polygonOffset = true; m.polygonOffsetFactor = -2; m.depthWrite = false;
  return new THREE.Mesh(geo('mono', () => new THREE.PlaneGeometry(4.4, 2.2)), m);
}
function makerMark(color, opacity = 0.38) {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  m.alphaMap = textTexture('OVÉN', { italic: false, size: 70, spacing: 26, font: 'Cormorant Garamond' });
  return new THREE.Mesh(geo('maker', () => new THREE.PlaneGeometry(4.4, 2.2)), m);
}

/**
 * cfg: { brand, type:'case'|'guard', style, material, color, thread, alt, stripe, tint, lining, magsafe, monogram:{text,foil} }
 */
export function buildModel(cfg) {
  const root = new THREE.Group();
  const brand = cfg.brand || 'apple';
  const phoneColor = PHONE_COLORS[brand];
  if (cfg.type === 'guard') return buildGuard(cfg, root, brand, phoneColor);

  const style = STYLE[cfg.style] ? cfg.style : 'shell';
  const { D, bevel } = STYLE[style];
  const ZB = D / 2, ZF = -D / 2;
  const isClear = cfg.material === 'clear';
  const dark = luminance(cfg.color) < 0.25;
  const metalButtons = ['clear', 'tortoise', 'saddle'].includes(cfg.material) && style !== 'hybrid';

  // --- shell body ---
  let mat, surround, buttonMat;
  if (style === 'hybrid') {
    // coloured TPU bumper frame + clear back plate, phone visible inside
    mat = surfaceMaterial(surface({ material: 'matte', color: cfg.color }), cfg);
    root.add(new THREE.Mesh(geo('frame', () => slab(W, H, D, CORNER, bevel, 0.62)), mat));
    const back = new THREE.Mesh(geo('hyback', () => slab(W - 0.9, H - 0.9, 0.16, CORNER - 0.45, 0.05)), M.clear('#ffffff', 8));
    back.position.z = ZB - 0.1; root.add(back);
    const body = new THREE.Mesh(geo('hybody', () => slab(W - 0.55, H - 0.55, D - 0.36, CORNER - 0.2, 0.12)), new THREE.MeshPhysicalMaterial({ color: phoneColor, metalness: 0.25, roughness: 0.36, clearcoat: 0.8 }));
    body.position.z = -0.02; root.add(body);
    surround = mat; buttonMat = mat;
  } else {
    mat = caseMaterial(style === 'armor' ? { material: 'matte', color: cfg.color } : cfg);
    const shell = new THREE.Mesh(geo('shell' + style, () => slab(W, H, D, CORNER, bevel)), mat);
    root.add(shell);
    if (isClear) {
      const body = new THREE.Mesh(geo('phonebody', () => slab(W - 0.36, H - 0.36, D - 0.3, CORNER - 0.15, 0.1)), new THREE.MeshPhysicalMaterial({ color: phoneColor, metalness: 0.2, roughness: 0.38, clearcoat: 0.8 }));
      body.scale.z = 0.98; root.add(body); shell.renderOrder = 2;
    }
    const trim = mat.userData.trim ? caseMaterial({ material: 'saddle', color: mat.userData.trim, thread: mat.userData.trim }) : null;
    surround = trim || mat;
    buttonMat = metalButtons ? M.gold() : mat;
  }

  // --- screen ---
  const sw = W - 0.84, sh = H - 0.84;
  const screen = new THREE.Mesh(
    geo('screen', () => planeFromShape(roundedRectShape(sw, sh, CORNER - 0.32), sw, sh)),
    new THREE.MeshPhysicalMaterial({ color: '#000', emissive: '#ffffff', emissiveMap: screenTexture(brand), emissiveIntensity: 0.85, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 }),
  );
  screen.rotation.y = Math.PI; screen.position.z = ZF - 0.012;
  root.add(screen);

  // --- camera ---
  const ringMetal = metalButtons ? M.gold() : M.metalDark();
  const lift = style === 'armor' ? 1.8 : style === 'slim' ? 0.55 : 1;
  root.add(cameraIsland(brand, surround, isClear || style === 'hybrid' ? phoneColor : '#2a2927', ringMetal, ZB, lift));

  // --- buttons & port ---
  if (style !== 'slim') {
    const bw = style === 'armor' ? 0.3 : 0.2;
    const btnGeo = (h) => geo('btn' + h + bw, () => new RoundedBoxGeometry(bw, h, 0.42, 3, 0.09));
    [[W / 2 + 0.04, 3.4, 1.5], [W / 2 + 0.04, 1.5, 1.5], [-W / 2 - 0.04, 2.6, 2.2]].forEach(([x, y, h]) => {
      const b = new THREE.Mesh(btnGeo(h), buttonMat); b.position.set(x, y, 0); root.add(b);
    });
    if (brand === 'apple') { const ab = new THREE.Mesh(btnGeo(0.8), buttonMat); ab.position.set(W / 2 + 0.04, 5.3, 0); root.add(ab); }
  } else { // slim: open button cut-outs
    const slot = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.6 });
    [[W / 2 + 0.02, 2.45, 3.6], [-W / 2 - 0.02, 2.6, 2.4]].forEach(([x, y, h]) => {
      const b = new THREE.Mesh(geo('slot' + h, () => new RoundedBoxGeometry(0.08, h, 0.36, 2, 0.03)), slot); b.position.set(x, y, 0); root.add(b);
    });
  }
  const port = new THREE.Mesh(geo('port', () => new RoundedBoxGeometry(1.9, 0.3, 0.46, 3, 0.14)), new THREE.MeshStandardMaterial({ color: '#0c0c0c', roughness: 0.6 }));
  port.position.set(0, -H / 2 + 0.06, 0); root.add(port);

  // --- construction extras ---
  if (style === 'armor') {
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy]) => { // air-pocket corners
      const c = new THREE.Mesh(geo('corner', () => new THREE.SphereGeometry(0.66, 32, 20)), mat);
      c.scale.set(1, 1, 1.05); c.position.set(sx * (W / 2 - 0.62), sy * (H / 2 - 0.62), 0); root.add(c);
    });
    const pw = W - 1.3, ph = H - 6.0; // carbon-pattern polycarbonate back plate
    const plate = new THREE.Mesh(geo('armplate', () => slab(pw, ph, 0.18, 0.7, 0.06)), surfaceMaterial(surface({ material: 'carbon', color: cfg.alt || '#333' }, pw, ph, { stitch: false }), cfg));
    plate.position.set(0, -2.15, ZB + 0.03); root.add(plate);
    const ks = new THREE.Group(); // fold-out kickstand
    ks.add(new THREE.Mesh(geo('kick', () => new RoundedBoxGeometry(4.3, 0.95, 0.12, 3, 0.05)), M.gunmetal()));
    [-2.05, 2.05].forEach((x) => { const h = new THREE.Mesh(geo('hinge', () => new THREE.CylinderGeometry(0.11, 0.11, 0.3, 16)), M.gunmetal()); h.rotation.z = Math.PI / 2; h.position.set(x, -0.42, 0.02); ks.add(h); });
    ks.position.set(0, -H / 2 + 2.6, ZB + 0.19); root.add(ks);
    if (cfg.magsafe) root.add(magRing('#8d9096', ZB + 0.12, 0.2));
  }
  if (style === 'wallet') {
    const pw = W - 1.3, ph = 6.2, py = -H / 2 + 0.75 + ph / 2;
    [[0, -0.55, 0.06], [1, 0.35, 0.03]].forEach(([k, dx, dz]) => { // cards peeking from the pocket
      const card = new THREE.Mesh(geo('card', () => new THREE.PlaneGeometry(5.0, 3.16)), new THREE.MeshPhysicalMaterial({ map: cardTexture(k), roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }));
      card.position.set(dx, py + ph / 2 - 1.58 + 0.75 - k * 0.3, ZB + dz); root.add(card);
    });
    const pocket = new THREE.Mesh(geo('pocket', () => slab(pw, ph, 0.22, 0.6, 0.06)), caseMaterial(cfg, pw, ph, { pocket: true, inset: 26, corner: 0.6 }));
    pocket.position.set(0, py, ZB + 0.11); root.add(pocket);
  }
  if (cfg.magsafe && style !== 'armor') {
    root.add(magRing(style === 'hybrid' ? '#f2f2f0' : shade(cfg.color, dark ? 0.22 : -0.18), style === 'hybrid' ? ZB - 0.02 : ZB, 0.2));
  }

  // --- folio cover (hinged on the left edge, seen from the front) ---
  if (style === 'folio') {
    const spine = new THREE.Mesh(geo('spine', () => new RoundedBoxGeometry(0.42, H - 0.12, D + 0.46, 4, 0.19)), mat);
    spine.position.set(W / 2 + 0.06, 0, -0.18); root.add(spine);
    const hinge = new THREE.Group();
    const off = W / 2 + 0.16;
    hinge.position.set(off, 0, ZF - 0.17);
    const cover = new THREE.Mesh(geo('cover', () => slab(W + 0.04, H, 0.24, CORNER, 0.09)), caseMaterial(cfg));
    cover.position.x = -off; hinge.add(cover);
    const lining = new THREE.Mesh(geo('lining', () => planeFromShape(roundedRectShape(W - 0.6, H - 0.6, CORNER - 0.3), W - 0.6, H - 0.6)),
      new THREE.MeshPhysicalMaterial({ map: liningTexture(cfg.lining || '#b8a47e'), roughness: 1, sheen: 0.8, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') }));
    lining.position.set(-off, 0, 0.124); hinge.add(lining);
    const snap = new THREE.Mesh(geo('snap', () => new THREE.CylinderGeometry(0.3, 0.3, 0.1, 40)), M.gold());
    snap.rotation.x = Math.PI / 2; snap.position.set(-2 * off + 0.6, 0, -0.14); hinge.add(snap);
    const mono = cfg.monogram && cfg.monogram.text;
    const mark = mono ? monogramPlane(cfg, cfg.color) : makerMark(shade(cfg.color, dark ? 0.35 : -0.5));
    mark.rotation.y = Math.PI; mark.position.set(-off, mono ? -H * 0.22 : -H * 0.36, -0.124); hinge.add(mark);
    root.add(hinge);
    root.userData.hinge = hinge;
    return root;
  }

  // --- monogram / maker's mark on the back ---
  if (!isClear && style !== 'hybrid') {
    const y = style === 'wallet' ? H * 0.1 : style === 'armor' ? H * 0.31 : cfg.magsafe ? -H * 0.33 : style === 'slim' ? -H * 0.3 : -H * 0.24;
    if (cfg.monogram && cfg.monogram.text) {
      const plane = monogramPlane(cfg, cfg.color); plane.position.set(0, y, ZB + 0.004); root.add(plane);
    } else {
      const plane = makerMark(shade(cfg.color, dark ? 0.35 : -0.5), style === 'armor' ? 0.5 : 0.38);
      plane.position.set(0, style === 'wallet' || style === 'armor' ? y : -H * 0.37, ZB + 0.004); root.add(plane);
    }
  }
  return root;
}

function buildGuard(cfg, root, brand, phoneColor) {
  root.add(new THREE.Mesh(geo('bare', () => slab(W - 0.3, H - 0.3, 0.82, CORNER - 0.12, 0.16)), new THREE.MeshPhysicalMaterial({ color: '#8f8a82', metalness: 1, roughness: 0.3 })));
  const back = new THREE.Mesh(geo('bareback', () => planeFromShape(roundedRectShape(W - 0.6, H - 0.6, CORNER - 0.3), W - 0.6, H - 0.6)), M.frosted(phoneColor));
  back.position.z = 0.412; root.add(back);
  const island = cameraIsland(brand, M.frosted(phoneColor), '#2a2927', M.metalDark(), 0.42);
  island.position.z = -0.08; root.add(island);
  const sw = W - 0.6, sh = H - 0.6;
  const screen = new THREE.Mesh(
    geo('gscreen', () => planeFromShape(roundedRectShape(sw, sh, CORNER - 0.28), sw, sh)),
    new THREE.MeshPhysicalMaterial({ color: '#000', emissive: '#fff', emissiveMap: screenTexture(brand), emissiveIntensity: cfg.tint === 1 ? 0.35 : 0.85, roughness: 0.1 }),
  );
  screen.rotation.y = Math.PI; screen.position.z = -0.412; root.add(screen);
  const tint = cfg.tint || 0;
  const glass = new THREE.Mesh(
    geo('guard', () => slab(W - 0.5, H - 0.5, 0.09, CORNER - 0.22, 0.035)),
    new THREE.MeshPhysicalMaterial({
      color: tint === 1 ? '#3a3a3a' : '#ffffff', metalness: 0, roughness: tint === 2 ? 0.38 : 0.02, transmission: tint === 1 ? 0.75 : 0.96,
      thickness: 0.09, ior: 1.52, clearcoat: 1, clearcoatRoughness: tint === 2 ? 0.4 : 0.01, transparent: true, specularIntensity: 1,
    }),
  );
  glass.position.z = -0.95; root.add(glass);
  const border = new THREE.Mesh(
    geo('gborder', () => { const s = roundedRectShape(W - 0.5, H - 0.5, CORNER - 0.22); s.holes.push(roundedRectPath(W - 0.86, H - 0.86, CORNER - 0.38)); return new THREE.ShapeGeometry(s, 24); }),
    new THREE.MeshBasicMaterial({ color: '#050505', side: THREE.DoubleSide }),
  );
  border.position.z = -0.9; border.rotation.y = Math.PI; root.add(border);
  root.userData.guard = [glass, border];
  return root;
}

function disposeTree(obj) {
  obj.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
}

// ---------- environment / lighting ----------
function stage(renderer, scene) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();
  const key = new THREE.DirectionalLight('#fff4e2', 2.2); key.position.set(-8, 14, 18); scene.add(key);
  const rim = new THREE.DirectionalLight('#dfe8ff', 1.1); rim.position.set(14, 4, -10); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#fff8ec', '#3b2f22', 0.5));
}
function makeRenderer(opts = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', ...opts });
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0x000000, 0);
  return r;
}

export const POSES = {
  hero: { x: 0.12, y: -0.5 },
  back: { x: 0.05, y: 0 },
  front: { x: 0.05, y: Math.PI },
  side: { x: 0.05, y: -Math.PI / 2 + 0.25 },
  guard: { x: 0.1, y: Math.PI + 0.55 },
  folio: { x: 0.1, y: Math.PI - 0.5 },
};
export const FOLIO_OPEN = -2.35;

// ---------- busy / idle scheduling (keeps animation smooth) ----------
let busyUntil = 0;
export function markBusy(ms = 350) { busyUntil = Math.max(busyUntil, performance.now() + ms); }
addEventListener('scroll', () => markBusy(250), { passive: true });
addEventListener('pointermove', (e) => { if (e.buttons) markBusy(300); }, { passive: true });
const ric = window.requestIdleCallback ? (fn) => requestIdleCallback(fn, { timeout: 2000 }) : (fn) => setTimeout(fn, 60);
async function whenIdle() {
  for (;;) {
    await new Promise((r) => ric(r));
    if (performance.now() >= busyUntil) return;
    await new Promise((r) => setTimeout(r, busyUntil - performance.now() + 30));
  }
}

// ---------- IndexedDB thumbnail cache ----------
let dbp = null;
function idb() {
  if (!dbp) {
    dbp = new Promise((res) => {
      try {
        const r = indexedDB.open('oven-thumbs', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('t');
        r.onsuccess = () => res(r.result); r.onerror = () => res(null);
      } catch { res(null); }
    });
  }
  return dbp;
}
async function idbGet(k) {
  const db = await idb(); if (!db) return null;
  return new Promise((res) => { try { const q = db.transaction('t').objectStore('t').get(k); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch { res(null); } });
}
async function idbSet(k, v) { const db = await idb(); if (!db) return; try { db.transaction('t', 'readwrite').objectStore('t').put(v, k); } catch { /* quota */ } }

// ---------- thumbnail renderer (one shared offscreen context, idle-time only) ----------
let T = null;
const thumbCache = new Map();
let queue = Promise.resolve();
export function renderThumbnail(cfg, { width = 480, height = 600, view = 'hero' } = {}) {
  const key = THUMB_VERSION + JSON.stringify(cfg) + width + 'x' + height + view;
  if (thumbCache.has(key)) return thumbCache.get(key);
  const job = (async () => {
    const hit = await idbGet(key);
    if (hit) return hit;
    const run = queue.then(async () => {
      await ensureFonts();
      await whenIdle();
      if (!T) {
        const renderer = makeRenderer({ preserveDrawingBuffer: true });
        renderer.setPixelRatio(1);
        const scene = new THREE.Scene(); stage(renderer, scene);
        T = { renderer, scene, camera: new THREE.PerspectiveCamera(24, 1, 1, 200) };
      }
      const { renderer, scene, camera } = T;
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const folio = cfg.style === 'folio';
      camera.position.set(0, 0, Math.max((H * 1.18 / 2) / t, (W * (folio ? 2.7 : 1.9) / 2) / t / camera.aspect));
      camera.lookAt(0, 0, 0);
      const model = buildModel(cfg);
      const pose = POSES[cfg.type === 'guard' && view === 'hero' ? 'guard' : folio && view === 'hero' ? 'folio' : view] || POSES.hero;
      model.rotation.set(pose.x, pose.y, view === 'hero' ? 0.05 : 0);
      if (folio && view === 'hero') { model.userData.hinge.rotation.y = FOLIO_OPEN * 0.85; model.position.x = 2.9; }
      if (cfg.type === 'guard') model.userData.guard?.forEach((g) => { g.position.z -= 0.9; g.position.x -= 0.6; g.position.y += 0.6; });
      scene.add(model);
      renderer.render(scene, camera);
      const url = renderer.domElement.toDataURL('image/webp', 0.9);
      scene.remove(model); disposeTree(model);
      idbSet(key, url);
      return url;
    });
    queue = run.catch(() => {});
    return run;
  })();
  thumbCache.set(key, job);
  return job;
}

// ---------- interactive viewer ----------
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

/**
 * new PhoneViewer(container, { fixed, interactive, sway, pose, maxPixelRatio })
 */
export class PhoneViewer {
  constructor(container, opts = {}) {
    this.opts = { interactive: true, sway: true, pose: 'hero', fov: 24, maxPixelRatio: 2, ...opts };
    this.container = container;
    this.renderer = makeRenderer();
    this.maxPR = Math.min(devicePixelRatio || 1, this.opts.maxPixelRatio);
    this.pr = this.maxPR;
    this.renderer.setPixelRatio(this.pr);
    this.scene = new THREE.Scene();
    stage(this.renderer, this.scene);
    this.camera = new THREE.PerspectiveCamera(this.opts.fov, 1, 1, 400);
    this.root = new THREE.Group();   // positioned by the page (home scroll)
    this.spin = new THREE.Group();   // rotated by drag / idle sway / swaps
    this.root.add(this.spin);
    this.scene.add(this.root);
    const p = POSES[this.opts.pose] || POSES.hero;
    this.rot = { x: p.x, y: p.y }; this.target = { x: p.x, y: p.y }; this.base = { ...this.target };
    this.zoom = 1; this.zoomTarget = 1;
    this.vel = 0; this.dragging = false; this.lastInteract = -1e9; this.idleBlend = 1;
    this.swap = null; this.pending = null; this.model = null; this.cfgKey = '';
    this.frameHooks = [];
    this.explode = 0; this.explodeTarget = 0;
    this.hingeTarget = 0; this.distMul = 1;
    this.perf = { t: 0, n: 0, stable: 0 };
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.classList.add('phone-canvas');
    this.resize();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(container);
    if (this.opts.interactive) this.bindDrag(container);
    this.visible = true;
    if ('IntersectionObserver' in window && !this.opts.fixed) new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; }).observe(container);
    this.last = performance.now();
    const loop = (now) => { this.raf = requestAnimationFrame(loop); if (this.visible && !document.hidden) this.tick(now); else this.last = now; };
    this.raf = requestAnimationFrame(loop);
  }
  resize() {
    const w = this.opts.fixed ? innerWidth : this.container.clientWidth;
    const h = this.opts.fixed ? innerHeight : this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.dist = this.opts.fixed ? 60 : Math.max((H * 1.2 / 2) / t, (W * 2.0 / 2) / t / this.camera.aspect);
    this.camera.position.set(0, 0, this.dist * this.distMul / this.zoom);
    this.size = { w, h };
  }
  worldHeight() { return 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.position.z; }
  bindDrag(el) {
    let lx = 0, ly = 0, lt = 0;
    el.style.touchAction = 'pan-y';
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a,button,input,select,textarea,label')) return;
      this.dragging = true; lx = e.clientX; ly = e.clientY; lt = performance.now(); this.vel = 0;
      el.setPointerCapture?.(e.pointerId); el.classList.add('grabbing');
    });
    el.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const now = performance.now(), dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      this.target.y += dx * 0.011;
      this.target.x = THREE.MathUtils.clamp(this.target.x + dy * 0.006, -0.7, 0.7);
      const dts = Math.max(8, now - lt) / 1000; lt = now;
      this.vel = THREE.MathUtils.lerp(this.vel, (dx * 0.011) / dts, 0.35); // rad/s, for the flick
      this.lastInteract = now; markBusy(300);
    });
    const up = () => { if (!this.dragging) return; this.dragging = false; el.classList.remove('grabbing'); this.lastInteract = performance.now(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('dblclick', () => this.setPose(this.opts.pose));
  }
  nearest(y) { const twoPi = Math.PI * 2; while (y - this.target.y > Math.PI) y -= twoPi; while (y - this.target.y < -Math.PI) y += twoPi; return y; }
  setPose(name) {
    const p = POSES[name] || POSES.hero;
    this.target = { x: p.x, y: this.nearest(p.y) }; this.base = { ...this.target };
    this.lastInteract = performance.now(); this.vel = 0;
  }
  setBase(y, x = 0.08) { this.base = { x, y: this.nearest(y) }; }
  setZoom(z) { this.zoomTarget = THREE.MathUtils.clamp(z, 0.8, 1.9); }
  setFolio(open) { this.hingeTarget = open ? FOLIO_OPEN : 0; }
  /** build + pre-compile first (no hitch), then swap during an eased full turn */
  async setConfig(cfg, { instant = false } = {}) {
    const key = JSON.stringify(cfg);
    if (key === this.cfgKey) return;
    this.cfgKey = key;
    await ensureFonts();
    if (key !== this.cfgKey) return;
    const next = buildModel(cfg);
    next.userData.key = key;
    await this.precompile(next);
    if (key !== this.cfgKey) { disposeTree(next); return; }
    if (!this.model || instant) { this.applyModel(next); return; }
    if (this.swap && this.swap.next) { disposeTree(this.swap.next); this.swap.next = next; return; }
    if (this.swap) { if (this.pending) disposeTree(this.pending); this.pending = next; return; }
    this.swap = { t: 0, next };
  }
  async precompile(model) {
    try {
      model.traverse((o) => { const m = o.material; if (!m) return; ['map', 'bumpMap', 'alphaMap', 'emissiveMap'].forEach((k) => m[k] && this.renderer.initTexture(m[k])); });
      if (this.renderer.compileAsync) await this.renderer.compileAsync(model, this.camera, this.scene);
      else this.renderer.compile(model, this.camera, this.scene);
    } catch { /* compiles lazily instead */ }
  }
  applyModel(next) {
    if (this.model) { this.spin.remove(this.model); disposeTree(this.model); }
    this.model = next; this.spin.add(next);
    this.guardParts = next.userData.guard || null;
    this.hinge = next.userData.hinge || null;
    if (this.hinge) this.hinge.rotation.y = this.hingeTarget;
    if (this.guardParts) this.guardParts.forEach((g) => { g.userData.z0 = g.position.z; });
    this.distMul = this.guardParts ? 1.35 : this.hinge ? 1.3 : 1;
    this.camera.position.z = this.opts.fixed ? this.camera.position.z : this.dist * this.distMul / this.zoom;
  }
  onFrame(fn) { this.frameHooks.push(fn); }
  adapt(dt) {
    // adaptive resolution: drop the pixel ratio when frames are slow, restore it when there's headroom
    const p = this.perf; p.t += dt; p.n++;
    if (p.t < 1) return;
    const avg = p.t / p.n; p.t = 0; p.n = 0;
    if (avg > 1 / 45 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.renderer.setPixelRatio(this.pr); p.stable = 0; }
    else if (avg < 1 / 57 && this.pr < this.maxPR && ++p.stable > 3) { this.pr = Math.min(this.maxPR, this.pr + 0.25); this.renderer.setPixelRatio(this.pr); p.stable = 0; }
  }
  tick(now) {
    const dt = Math.min((now - this.last) / 1000, 1 / 20); this.last = now;
    const t = now / 1000;
    this.adapt(dt);
    if (!this.dragging) {
      this.target.y += this.vel * dt; this.vel *= Math.exp(-dt * 3.2); // flick inertia
      const idle = this.opts.sway && now - this.lastInteract > 2200 && Math.abs(this.vel) < 0.05;
      this.idleBlend = damp(this.idleBlend, idle ? 1 : 0, 1.2, dt);
      if (this.idleBlend > 0.001) {
        const sy = this.base.y + Math.sin(t * 0.42) * 0.36, sx = this.base.x + Math.sin(t * 0.29) * 0.06;
        this.target.y = damp(this.target.y, sy, 1.6 * this.idleBlend, dt);
        this.target.x = damp(this.target.x, sx, 1.6 * this.idleBlend, dt);
      }
    }
    this.rot.x = damp(this.rot.x, this.target.x, 6, dt);
    this.rot.y = damp(this.rot.y, this.target.y, 6, dt);
    let extra = 0, s = 1;
    if (this.swap) {
      this.swap.t += dt / 1.15;
      const p = Math.min(1, this.swap.t);
      extra = easeInOut(p) * Math.PI * 2;   // one full turn — the model swaps while the screen faces you
      s = 1 - Math.sin(p * Math.PI) * 0.05;
      if (p >= 0.5 && this.swap.next) { this.applyModel(this.swap.next); this.swap.next = null; }
      if (p >= 1) { this.swap = this.pending ? { t: 0, next: this.pending } : null; this.pending = null; }
      markBusy(200);
    }
    this.spin.rotation.set(this.rot.x, this.rot.y + extra, this.opts.pose === 'hero' ? 0.05 : 0);
    this.spin.scale.setScalar(s);
    if (this.guardParts) {
      this.explode = damp(this.explode, this.explodeTarget, 4, dt);
      const bob = Math.sin(t * 1.4) * 0.12;
      this.guardParts.forEach((g) => { g.position.z = g.userData.z0 - this.explode * (1.4 + bob); });
    }
    if (this.hinge) {
      this.hinge.rotation.y = damp(this.hinge.rotation.y, this.hingeTarget, 3, dt);
      this.model.position.x = -(W / 2) * 0.95 * (this.hinge.rotation.y / FOLIO_OPEN); // keep the open book centred
    }
    if (!this.opts.fixed) {
      this.zoom = damp(this.zoom, this.zoomTarget, 6, dt);
      this.camera.position.z = this.dist * this.distMul / this.zoom;
    }
    for (const f of this.frameHooks) f(dt, t);
    this.renderer.render(this.scene, this.camera);
  }
  screenToWorld(px, py) {
    const v = new THREE.Vector3((px / this.size.w) * 2 - 1, -(py / this.size.h) * 2 + 1, 0.5).unproject(this.camera);
    const dir = v.sub(this.camera.position).normalize();
    const d = -this.camera.position.z / dir.z;
    return this.camera.position.clone().add(dir.multiplyScalar(d));
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro.disconnect(); this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove(); }
}

export const DIMENSIONS = { W, H };
