// Product detail page: live 3D configurator (brand, colour, monogram, pack), PIN check, add to bag.
import { boot, qs, qsa, inr, pctOff, stars, addToCart, configFor, productCard, wireCards, ICONS, deliveryEstimate, toggleWish, getWish, esc, toast, STYLE_LABELS } from './store.js';
const isFolio = (pp) => pp.style === 'folio';
import { PRODUCTS, BRANDS, MATERIALS, MONOGRAM_PRICE, SAMPLE_REVIEWS, getProduct } from './data.js';

boot();

const params = new URLSearchParams(location.search);
const p = getProduct(params.get('id')) || PRODUCTS[0];
const S = {
  brand: BRANDS[params.get('brand')] ? params.get('brand') : 'apple',
  model: params.get('model') || '',
  color: p.colors.some((c) => c.id === params.get('color')) ? params.get('color') : p.colors[0].id,
  pack: 1,
  qty: 1,
  mono: { on: false, text: '', foil: 'Gold' },
};
if (!BRANDS[S.brand].models.includes(S.model)) S.model = BRANDS[S.brand].models[0];
const monoAllowed = p.type === 'case' && p.material !== 'clear';
const mp = params.get('monogram');
if (monoAllowed && mp) { S.mono.on = true; S.mono.text = mp === '1' ? '' : mp.replace(/[^a-z&]/gi, '').slice(0, 3).toUpperCase(); }
if (['Gold', 'Silver', 'Blind'].includes(params.get('foil'))) S.mono.foil = params.get('foil');

document.title = `${p.name} — ${MATERIALS[p.material].short} ${p.type === 'case' ? 'Case' : 'Screen Guard'} | OVÉN`;

const price = () => p.price + (S.mono.on && S.mono.text ? MONOGRAM_PRICE : 0) + (p.packs ? p.packs.find((k) => k.id === S.pack).add : 0);
const mrp = () => (S.pack === 2 ? p.mrp * 2 : p.mrp) + (S.mono.on && S.mono.text ? MONOGRAM_PRICE : 0);
const color = () => p.colors.find((c) => c.id === S.color);
const cfg = () => configFor(p, S.brand, S.color, S.mono.on && S.mono.text ? { text: S.mono.text, foil: S.mono.foil } : null);

const dist = [0.78, 0.15, 0.04, 0.02, 0.01];
qs('[data-pdp]').innerHTML = `
  <nav class="crumbs" style="padding-top:28px"><a href="index.html">Home</a><span>/</span><a href="shop.html">Shop</a><span>/</span><a href="shop.html?brand=${S.brand}" data-crumb-brand>${BRANDS[S.brand].label}</a><span>/</span>${p.name}</nav>
  <div class="pdp">
    <div class="pdp-media">
      <div class="viewer" data-viewer>
        <div class="viewer-loading">Preparing your case…</div>
        <span class="viewer-badge">${ICONS.rotate} 360° · Drag to turn</span>
        <div class="viewer-tools">
          <div class="seg" data-views>
            ${isFolio(p) ? '<button data-view="folio" class="on">Open</button><button data-view="front">Closed</button><button data-view="back">Back</button><button data-view="side">Side</button>' : p.type === 'guard'
              ? '<button data-view="guard" class="on">Glass</button><button data-view="front">Front</button><button data-view="side">Side</button>'
              : '<button data-view="hero" class="on">Angle</button><button data-view="back">Back</button><button data-view="side">Side</button><button data-view="front">Front</button>'}
          </div>
          <div class="seg"><button data-zoom="-1" aria-label="Zoom out">−</button><button data-zoom="1" aria-label="Zoom in">+</button></div>
        </div>
      </div>
      ${p.type === 'guard' ? '<p class="small muted center" style="margin-top:10px">The glass floats so you can see it — on your phone it sits perfectly flush.</p>' : ''}
    </div>

    <div class="pdp-info">
      <p class="eyebrow">${STYLE_LABELS[p.style] ? STYLE_LABELS[p.style] + ' · ' : ''}${MATERIALS[p.material].name}${p.magsafe ? ' · MagSafe' : ''}</p>
      <h1>${p.name}</h1>
      <p class="tagline">${p.tagline}</p>
      <a href="#reviews" class="card-rating" style="font-size:.85rem">${stars(p.rating)} <span>${p.rating} · ${p.reviews.toLocaleString('en-IN')} reviews</span></a>
      <div class="pdp-price"><b data-price></b><s data-mrp></s><em data-off></em></div>
      <p class="tax-note">Inclusive of all taxes · Free shipping above ₹999 · COD available</p>

      <div class="opt">
        <div class="opt-label">Device <span data-device-label></span></div>
        <div class="brand-tabs" data-brands>${Object.values(BRANDS).map((b) => `<button data-b="${b.id}">${b.label}</button>`).join('')}</div>
        <label class="field" style="margin-top:10px"><select data-model aria-label="Phone model"></select></label>
      </div>

      ${p.packs ? `<div class="opt"><div class="opt-label">Pack</div><div class="packs" data-packs>${p.packs.map((k) => `<button class="pack" data-pack="${k.id}"><b>${k.label}</b>${inr(p.price + k.add)}${k.id === 2 ? ` · <span style="color:var(--ok)">save ${inr(p.price * 2 - (p.price + k.add))}</span>` : ''}</button>`).join('')}</div></div>`
        : `<div class="opt"><div class="opt-label">Colour <span data-color-name></span></div><div class="swatches" data-swatches>${p.colors.map((c) => `<button class="swatch" data-c="${c.id}" title="${c.name}" aria-label="${c.name}" style="background:${c.stripe ? `repeating-linear-gradient(90deg,${c.hex} 0 5px,${c.stripe} 5px 9px)` : c.alt ? `radial-gradient(circle at 35% 35%,${c.alt},${c.hex} 60%)` : c.hex}"></button>`).join('')}</div></div>`}

      ${monoAllowed ? `<div class="opt mono-panel ${S.mono.on ? 'open' : ''}" data-mono>
        <button class="mono-toggle" aria-pressed="${S.mono.on}" data-mono-toggle>${ICONS.pen}<span><b style="font-weight:500">Add a monogram</b><br><small class="muted">Up to 3 initials, hand foil-stamped · +${inr(MONOGRAM_PRICE)}</small></span><i class="sw"></i></button>
        <div class="mono-body">
          <input maxlength="3" placeholder="ABC" data-mono-text value="${esc(S.mono.text)}" aria-label="Initials" autocomplete="off" spellcheck="false">
          <div class="foils">${['Gold', 'Silver', 'Blind'].map((f) => `<button class="foil ${S.mono.foil === f ? 'on' : ''}" data-foil="${f}"><i style="background:${f === 'Gold' ? 'linear-gradient(135deg,#e8cf8a,#a8854b)' : f === 'Silver' ? 'linear-gradient(135deg,#f3f3f3,#9c9c9c)' : '#3d2a1e'}"></i>${f === 'Blind' ? 'Deboss' : f}</button>`).join('')}</div>
          <p class="small muted" style="margin:10px 0 0">Monogrammed pieces dispatch within 48 hours and can be exchanged, not returned.</p>
        </div>
      </div>` : ''}

      <div class="buy-row">
        <div class="stepper"><button data-q="-1" aria-label="Decrease quantity">−</button><span data-qty>1</span><button data-q="1" aria-label="Increase quantity">+</button></div>
        <button class="btn btn-dark" data-add>Add to bag</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:12px" class="buy-now">
        <button class="btn btn-gold" data-buy>Buy it now</button>
        <button class="btn btn-ghost" data-wish aria-label="Save to wishlist" style="padding:0 18px">${ICONS.heart}</button>
      </div>

      <div class="pin-check">
        <b style="font-weight:500">${ICONS.truck.replace('<svg', '<svg style="width:18px;height:18px;vertical-align:-4px;margin-right:6px;color:var(--gold)"')} Check delivery</b>
        <form class="pin-row" data-pin-form><input inputmode="numeric" maxlength="6" placeholder="Enter PIN code" data-pin aria-label="PIN code"><button class="btn btn-ghost btn-sm">Check</button></form>
        <div class="pin-result" data-pin-result></div>
      </div>

      <div class="perks">
        <div>${ICONS.cash}Cash on Delivery</div>
        <div>${ICONS.return}7-day easy returns</div>
        <div>${ICONS.shield}1-year warranty</div>
      </div>

      <div class="accordion">
        <details open><summary>Details</summary><div class="acc-body"><ul>${p.details.map((d) => `<li>${d}</li>`).join('')}</ul></div></details>
        <details><summary>Materials &amp; care</summary><div class="acc-body"><p>${p.care}</p></div></details>
        <details><summary>Shipping &amp; returns</summary><div class="acc-body"><p>Dispatched from Mumbai within 24 hours (48 hours with a monogram). Standard delivery is free above ₹999 — 2–3 days to metros, 4–6 days elsewhere. Express delivery available at checkout. Easy 7-day returns on unused items.</p></div></details>
        <details><summary>In the box</summary><div class="acc-body"><p>${p.type === 'guard' ? 'Tempered glass guard, alignment frame, wet &amp; dry wipes, dust-removal sticker, microfibre cloth.' : 'Your case in a cotton dust bag, a care card, and our signature green gift box. Add a handwritten note at checkout.'}</p></div></details>
      </div>
    </div>
  </div>

  <section style="padding:60px 0;border-top:1px solid var(--line)">
    <div class="sec-head"><p class="eyebrow">${p.type === 'case' ? 'Complete the set' : 'Pair it with'}</p><h2>${p.type === 'case' ? 'Protect the screen, too.' : 'A case worth the glass.'}</h2></div>
    <div class="grid-3" data-related></div>
  </section>

  <section id="reviews" style="padding:60px 0 100px;border-top:1px solid var(--line)">
    <div class="rating-summary">
      <div>
        <p class="eyebrow">Reviews</p>
        <div class="rating-big">${p.rating}</div>
        ${stars(p.rating)}
        <p class="small muted">Based on ${p.reviews.toLocaleString('en-IN')} reviews</p>
        <div class="bars">${dist.map((d, i) => `<div><span>${5 - i}★</span><i style="--w:${d * 100}%"></i><span class="muted">${Math.round(d * p.reviews).toLocaleString('en-IN')}</span></div>`).join('')}</div>
      </div>
      <div class="review-list">${SAMPLE_REVIEWS.map((r) => `<div class="review">${stars(r.rating)}<span class="verified">✓ Verified buyer</span><h4>${r.title}</h4><p>${r.text}</p><small>${r.name} · ${r.city}</small></div>`).join('')}</div>
    </div>
  </section>`;

// ---------- related ----------
const related = PRODUCTS.filter((x) => x.id !== p.id && (p.type === 'case' ? x.type === 'guard' : x.type === 'case')).slice(0, 3);
qs('[data-related]').innerHTML = related.map((r) => productCard(r, S.brand)).join('');
wireCards(qs('[data-related]'));

// ---------- state → UI ----------
let viewer = null;
function update() {
  qs('[data-price]').textContent = inr(price());
  qs('[data-mrp]').textContent = inr(mrp());
  qs('[data-off]').textContent = pctOff(price(), mrp()) + '% OFF';
  qsa('[data-b]').forEach((b) => b.classList.toggle('on', b.dataset.b === S.brand));
  qs('[data-device-label]').textContent = S.model;
  qs('[data-crumb-brand]').textContent = BRANDS[S.brand].label;
  qs('[data-crumb-brand]').href = 'shop.html?brand=' + S.brand;
  qsa('[data-c]').forEach((b) => b.classList.toggle('on', b.dataset.c === S.color));
  qsa('[data-pack]').forEach((b) => b.classList.toggle('on', +b.dataset.pack === S.pack));
  if (qs('[data-color-name]')) qs('[data-color-name]').textContent = color().name;
  qs('[data-qty]').textContent = S.qty;
  const u = new URLSearchParams({ id: p.id, brand: S.brand, model: S.model });
  if (p.type === 'case') u.set('color', S.color);
  history.replaceState(null, '', 'product.html?' + u);
  if (viewer) viewer.setConfig(cfg());
}
function fillModels() {
  qs('[data-model]').innerHTML = BRANDS[S.brand].models.map((m) => `<option ${m === S.model ? 'selected' : ''}>${m}</option>`).join('');
}
fillModels(); update();

qsa('[data-b]').forEach((b) => b.addEventListener('click', () => { S.brand = b.dataset.b; S.model = BRANDS[S.brand].models[0]; fillModels(); update(); }));
qs('[data-model]').addEventListener('change', (e) => { S.model = e.target.value; update(); });
qsa('[data-c]').forEach((b) => b.addEventListener('click', () => { S.color = b.dataset.c; update(); }));
qsa('[data-pack]').forEach((b) => b.addEventListener('click', () => { S.pack = +b.dataset.pack; update(); }));
qsa('[data-q]').forEach((b) => b.addEventListener('click', () => { S.qty = Math.max(1, Math.min(10, S.qty + +b.dataset.q)); update(); }));

if (monoAllowed) {
  const panel = qs('[data-mono]'), tog = qs('[data-mono-toggle]'), inp = qs('[data-mono-text]');
  tog.addEventListener('click', () => {
    S.mono.on = !S.mono.on; tog.setAttribute('aria-pressed', S.mono.on); panel.classList.toggle('open', S.mono.on);
    if (S.mono.on) { setTimeout(() => inp.focus(), 50); showMonoSide(); }
    update();
  });
  inp.addEventListener('input', () => {
    inp.value = inp.value.replace(/[^a-z&]/gi, '').toUpperCase(); S.mono.text = inp.value;
    if (viewer && S.mono.text) showMonoSide();
    update();
  });
  qsa('[data-foil]').forEach((b) => b.addEventListener('click', () => {
    qsa('[data-foil]').forEach((x) => x.classList.toggle('on', x === b)); S.mono.foil = b.dataset.foil; update();
  }));
}

function lineItem() {
  if (S.mono.on && !S.mono.text) { toast('Enter your initials, or switch off the monogram.'); qs('[data-mono-text]').focus(); return null; }
  return {
    id: p.id, brand: S.brand, model: S.model, color: S.color, qty: S.qty,
    pack: p.packs ? S.pack : undefined,
    monogram: S.mono.on && S.mono.text ? { text: S.mono.text, foil: S.mono.foil } : null,
  };
}
qs('[data-add]').addEventListener('click', () => { const it = lineItem(); if (it) addToCart(it); });
qs('[data-buy]').addEventListener('click', () => { const it = lineItem(); if (it) { addToCart(it, { openDrawer: false }); location.href = 'checkout.html'; } });
const wishBtn = qs('[data-wish]');
const paintWish = () => { wishBtn.querySelector('svg').style.fill = getWish().includes(p.id) ? 'var(--burgundy)' : 'none'; };
wishBtn.addEventListener('click', () => { toggleWish(p.id); paintWish(); }); paintWish();

// PIN code check
qs('[data-pin-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  const pin = qs('[data-pin]').value.trim(), out = qs('[data-pin-result]');
  if (!/^[1-9][0-9]{5}$/.test(pin)) { out.className = 'pin-result err'; out.textContent = 'Please enter a valid 6-digit PIN code.'; return; }
  const d = deliveryEstimate(pin);
  out.className = 'pin-result';
  out.innerHTML = `✓ Delivery by <b>${d.date}</b>${d.metro ? ' · Express next-day available' : ''}<br><span class="muted">Cash on Delivery available for ${pin}</span>`;
  localStorage.setItem('ar_pin', pin);
});
qs('[data-pin]').value = localStorage.getItem('ar_pin') || '';

// ---------- 3D viewer ----------
function setViewBtn(v) { qsa('[data-view]').forEach((x) => x.classList.toggle('on', x.dataset.view === v)); }
function showMonoSide() { if (!viewer) return; const v = isFolio(p) ? 'front' : 'back'; viewer.setPose(v); if (isFolio(p)) viewer.setFolio(false); setViewBtn(v); }
import('./phone3d.js').then((mod) => {
  const host = qs('[data-viewer]');
  const startView = isFolio(p) ? (S.mono.on ? 'front' : 'folio') : p.type === 'guard' ? 'guard' : (S.mono.on ? 'back' : 'hero');
  viewer = new mod.PhoneViewer(host, { pose: startView });
  if (isFolio(p)) viewer.setFolio(startView === 'folio');
  viewer.setConfig(cfg(), { instant: true }).then(() => { qs('.viewer-loading')?.remove(); if (p.type === 'guard') viewer.explodeTarget = 1; });
  setViewBtn(startView);
  qsa('[data-view]').forEach((b) => b.addEventListener('click', () => {
    setViewBtn(b.dataset.view); viewer.setPose(b.dataset.view);
    if (p.type === 'guard') viewer.explodeTarget = b.dataset.view === 'guard' ? 1 : 0;
    if (isFolio(p)) viewer.setFolio(b.dataset.view === 'folio');
  }));
  qsa('[data-zoom]').forEach((b) => b.addEventListener('click', () => viewer.setZoom(viewer.zoomTarget + +b.dataset.zoom * 0.25)));
}).catch((e) => {
  console.warn(e);
  qs('.viewer-loading').textContent = '3D preview unavailable offline.';
});
