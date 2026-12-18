// Home page: one 3D phone that travels between the .stage slots as you scroll,
// changing brand / material / monogram to match each section.
import { boot, qs, qsa, productCard, wireCards, configFor, hydrateThumbs, stars, esc } from './store.js';
import { PRODUCTS, SAMPLE_REVIEWS, getProduct } from './data.js';

boot();

// ---------- static content ----------
qs('[data-bestsellers]').innerHTML = ['heritage', 'folio', 'clarion', 'bastion'].map((id) => productCard(getProduct(id), 'apple')).join('');
wireCards(qs('[data-bestsellers]'));

qs('[data-guards]').innerHTML = ['sentinel', 'veil', 'matte'].map((id, i) => {
  const p = getProduct(id);
  return `<a href="product.html?id=${id}&brand=${['apple', 'samsung', 'google'][i]}"><img alt="${p.name}" data-w="360" data-h="520" data-thumb='${esc(JSON.stringify(configFor(p, ['apple', 'samsung', 'google'][i])))}'>${p.name.replace('The ', '')}</a>`;
}).join('');
hydrateThumbs(qs('[data-guards]'));

qs('[data-reviews]').innerHTML = SAMPLE_REVIEWS.map((r) => `<div class="review reveal">${stars(r.rating)}<h4>“${r.title}”</h4><p>${r.text}</p><small>${r.name} · ${r.city}</small></div>`).join('');
qsa('[data-reviews] .reveal').forEach((e) => setTimeout(() => e.classList.add('in'), 50));

// leather swatch (2D canvas) for the atelier section
(function swatch() {
  const c = qs('[data-swatch]'); const x = c.getContext('2d');
  x.fillStyle = '#5a1820'; x.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 26000; i++) {
    const g = Math.random();
    x.fillStyle = g > 0.5 ? `rgba(255,220,200,${g * 0.07})` : `rgba(0,0,0,${(1 - g) * 0.16})`;
    x.beginPath(); x.ellipse(Math.random() * c.width, Math.random() * c.height, 2 + Math.random() * 3.5, 1.5 + Math.random() * 3, Math.random() * 3, 0, 7); x.fill();
  }
  const lg = x.createLinearGradient(0, 0, c.width, c.height);
  lg.addColorStop(0, 'rgba(255,230,210,.14)'); lg.addColorStop(0.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,.35)');
  x.fillStyle = lg; x.fillRect(0, 0, c.width, c.height);
  x.setLineDash([16, 10]); x.lineWidth = 4; x.strokeStyle = '#c9a96e'; x.lineCap = 'round';
  x.strokeRect(40, 40, c.width - 80, c.height - 80);
})();

// ---------- the travelling 3D phone ----------
const stages = qsa('[data-stage]');
const state = stages.map((s) => ({
  product: s.dataset.product, color: s.dataset.color, brand: s.dataset.brand, ry: +s.dataset.ry || 0, mono: !!s.dataset.mono,
}));
const mono = { text: 'KRS', foil: 'Gold' };

function cfgFor(i) {
  const st = state[i];
  const p = getProduct(st.product);
  return configFor(p, st.brand, st.color, st.mono && mono.text ? { ...mono } : null);
}

// section interactions
qsa('[data-brand-list] [data-brand]').forEach((el) => {
  const on = () => {
    qsa('[data-brand-list] .on').forEach((x) => x.classList.remove('on'));
    el.classList.add('on'); state[1].brand = el.dataset.brand;
  };
  el.addEventListener('mouseenter', on); el.addEventListener('focus', on);
});
qsa('[data-mat-list] .mat').forEach((el) => {
  const on = () => {
    qsa('[data-mat-list] .on').forEach((x) => x.classList.remove('on'));
    el.classList.add('on'); state[2].product = el.dataset.product; state[2].color = el.dataset.color;
    qs('[data-mat-link]').href = `product.html?id=${el.dataset.product}&color=${el.dataset.color}&brand=${state[2].brand}`;
  };
  el.addEventListener('mouseenter', on); el.addEventListener('click', on);
});
const monoInput = qs('[data-mono-text]');
const monoCta = qs('[data-mono-cta]');
const syncMonoLink = () => { monoCta.href = `product.html?id=heritage&color=noir&monogram=${encodeURIComponent(mono.text)}&foil=${mono.foil}`; };
monoInput.addEventListener('input', () => {
  monoInput.value = monoInput.value.replace(/[^a-z&]/gi, '').toUpperCase();
  mono.text = monoInput.value; syncMonoLink();
});
qsa('[data-foil]').forEach((b) => b.addEventListener('click', () => {
  qsa('[data-foil]').forEach((x) => x.classList.toggle('on', x === b));
  mono.foil = b.dataset.foil; syncMonoLink();
}));
syncMonoLink();

// smootherstep over the whole gap: the phone is always gliding, never parked-then-jumping
const smoother = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * t * (t * (t * 6 - 15) + 10); };

(async function start3D() {
  let mod;
  try { mod = await import('./phone3d.js'); } catch (e) {
    console.warn('3D unavailable', e); document.body.classList.add('no3d'); return;
  }
  const { damp, markBusy } = mod;
  const host = qs('#stage3d');
  const viewer = new mod.PhoneViewer(host, { fixed: true, interactive: false, sway: true, pose: 'hero', maxPixelRatio: 1.5 });
  stages.forEach((s) => viewer.bindDrag(s));
  await viewer.setConfig(cfgFor(0), { instant: true });
  host.classList.add('ready');

  // stage rects are cached and only re-measured on scroll/resize (no layout reads every frame)
  let rects = [], dirty = true;
  const measure = () => { rects = stages.map((s) => s.getBoundingClientRect()); dirty = false; };
  addEventListener('scroll', () => { dirty = true; }, { passive: true });
  addEventListener('resize', () => { dirty = true; });

  let active = -1, lastKey = '';
  const cur = { x: 0, y: 0, s: 0, tilt: 0 }; let first = true;
  viewer.onFrame((dt) => {
    if (dirty) measure();
    const vh = innerHeight, cy = vh / 2;
    const centres = rects.map((r) => r.top + r.height / 2);
    let a = 0, b = 0, t = 0;
    if (cy >= centres[centres.length - 1]) { a = b = centres.length - 1; }
    else if (cy > centres[0]) {
      for (let i = 0; i < centres.length - 1; i++) {
        if (cy <= centres[i + 1]) { a = i; b = i + 1; t = smoother((cy - centres[i]) / (centres[i + 1] - centres[i])); break; }
      }
    }
    const ra = rects[a], rb = rects[b];
    const lerp = (p, q) => p + (q - p) * t;
    const w = viewer.screenToWorld(lerp(ra.left + ra.width / 2, rb.left + rb.width / 2), lerp(ra.top + ra.height / 2, rb.top + rb.height / 2));
    const open = viewer.hinge ? viewer.hinge.rotation.y / mod.FOLIO_OPEN : 0; // an open book is twice as wide
    const scale = (lerp(ra.height, rb.height) * 0.86 / vh) * viewer.worldHeight() / 16.2 * (1 - 0.36 * open);
    const tilt = Math.sin(t * Math.PI) * 0.12; // a little extra lean while travelling
    if (first) { Object.assign(cur, { x: w.x, y: w.y, s: scale, tilt }); first = false; }
    // critically-damped follow: absorbs uneven scroll / wheel steps so motion stays fluid
    cur.x = damp(cur.x, w.x, 9, dt); cur.y = damp(cur.y, w.y, 9, dt);
    cur.s = damp(cur.s, scale, 9, dt); cur.tilt = damp(cur.tilt, tilt, 6, dt);
    viewer.root.position.set(cur.x, cur.y, 0);
    viewer.root.scale.setScalar(cur.s);
    viewer.spin.rotation.z += cur.tilt;

    const idx = t < 0.5 ? a : b;
    if (idx !== active) { active = idx; if (!viewer.dragging) viewer.setBase(state[idx].ry); }
    const st = state[idx];
    const key = `${idx}|${st.product}|${st.color}|${st.brand}|${st.mono ? mono.text + mono.foil : ''}`;
    if (key !== lastKey) {
      lastKey = key; markBusy(400); viewer.setConfig(cfgFor(idx));
      const folio = getProduct(st.product).style === 'folio'; // show the folio opened, lining towards you
      viewer.setFolio(folio);
      if (!viewer.dragging) viewer.setBase(folio ? mod.POSES.folio.y : st.ry);
    }
  });
})();
