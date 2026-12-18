// ============================================================
//  OVÉN — shared store logic
//  cart (localStorage), formatting, header/footer, cart drawer,
//  toasts, search, and lazy 3D-rendered product thumbnails.
// ============================================================
import { PRODUCTS, BRANDS, MATERIALS, MONOGRAM_PRICE, COUPONS, getProduct } from './data.js';

const CART_KEY = 'ar_cart_v1';
const COUPON_KEY = 'ar_coupon_v1';
const WISH_KEY = 'ar_wish_v1';

// ---------- formatting ----------
export const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const pctOff = (p, m) => Math.round((1 - p / m) * 100);
export const qs = (s, r = document) => r.querySelector(s);
export const qsa = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function stars(r) {
  let out = '';
  for (let i = 1; i <= 5; i++) {
    const fill = r >= i ? 1 : r > i - 1 ? r - (i - 1) : 0;
    out += `<span class="star" style="--f:${Math.round(fill * 100)}%">★</span>`;
  }
  return `<span class="stars" aria-label="${r} out of 5">${out}</span>`;
}

// ---------- product helpers ----------
export function unitPrice(item) {
  const p = getProduct(item.id);
  if (!p) return 0;
  let price = p.price;
  if (item.monogram && item.monogram.text) price += MONOGRAM_PRICE;
  if (item.pack && p.packs) price += (p.packs.find((k) => k.id === item.pack) || { add: 0 }).add;
  return price;
}
export function unitMrp(item) {
  const p = getProduct(item.id);
  let m = p.mrp;
  if (item.monogram && item.monogram.text) m += MONOGRAM_PRICE;
  if (item.pack === 2) m = m * 2;
  return m;
}
export const STYLE_LABELS = { folio: 'Book Folio', wallet: 'Card Wallet', armor: 'Kickstand Armour', hybrid: 'Clear Hybrid', slim: 'Ultra-Slim' };
export function typeLabel(p) {
  if (p.type === 'guard') return MATERIALS[p.material].short;
  const s = STYLE_LABELS[p.style];
  return s ? `${s} · ${MATERIALS[p.material].short}` : MATERIALS[p.material].short + (p.magsafe ? ' · MagSafe' : '');
}
export function colorOf(p, colorId) {
  return p.colors.find((c) => c.id === colorId) || p.colors[0];
}
export function configFor(p, brand = 'apple', colorId, monogram) {
  const c = colorOf(p, colorId);
  return {
    brand,
    type: p.type,
    style: p.style || 'shell',
    material: p.material,
    magsafe: !!p.magsafe,
    lining: c.lining,
    color: c.hex,
    thread: c.thread,
    alt: c.alt,
    stripe: c.stripe,
    tint: c.tint,
    monogram: monogram && monogram.text ? monogram : null,
  };
}

// ---------- cart ----------
export function getCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
}
function saveCart(c) {
  localStorage.setItem(CART_KEY, JSON.stringify(c));
  document.dispatchEvent(new CustomEvent('cart:change', { detail: c }));
  updateBagCount();
}
function itemKey(i) {
  return [i.id, i.brand, i.model, i.color, i.pack || '', i.monogram ? i.monogram.text + '|' + i.monogram.foil : ''].join('~');
}
export function addToCart(item, { openDrawer = true } = {}) {
  const cart = getCart();
  item.key = itemKey(item);
  const existing = cart.find((c) => c.key === item.key);
  if (existing) existing.qty = Math.min(10, existing.qty + item.qty);
  else cart.push(item);
  saveCart(cart);
  if (openDrawer) showDrawer();
}
export function setQty(key, qty) {
  let cart = getCart();
  const it = cart.find((c) => c.key === key);
  if (!it) return;
  if (qty <= 0) cart = cart.filter((c) => c.key !== key);
  else it.qty = Math.min(10, qty);
  saveCart(cart);
}
export function removeItem(key) { saveCart(getCart().filter((c) => c.key !== key)); }
export function clearCart() { saveCart([]); localStorage.removeItem(COUPON_KEY); }

export function getCoupon() { return localStorage.getItem(COUPON_KEY) || ''; }
export function setCoupon(code) {
  if (code) localStorage.setItem(COUPON_KEY, code); else localStorage.removeItem(COUPON_KEY);
  document.dispatchEvent(new CustomEvent('cart:change'));
}

/** Validate coupon against the current cart; returns {ok, msg} */
export function checkCoupon(code, cart = getCart()) {
  const c = COUPONS[(code || '').trim().toUpperCase()];
  if (!c) return { ok: false, msg: 'This code is not valid.' };
  const sub = cart.reduce((s, i) => s + unitPrice(i) * i.qty, 0);
  if (c.min && sub < c.min) return { ok: false, msg: `Add ${inr(c.min - sub)} more to use this code.` };
  if (c.type === 'monogram' && !cart.some((i) => i.monogram)) return { ok: false, msg: 'Add a monogrammed case to use this code.' };
  return { ok: true, msg: c.label };
}

/** Full price breakdown. opts: {shipping: 'standard'|'express', payment: 'cod'|...} */
export function totals(opts = {}) {
  const cart = getCart();
  const subtotal = cart.reduce((s, i) => s + unitPrice(i) * i.qty, 0);
  const mrpTotal = cart.reduce((s, i) => s + unitMrp(i) * i.qty, 0);
  const count = cart.reduce((s, i) => s + i.qty, 0);
  let discount = 0;
  const code = getCoupon();
  const cp = COUPONS[code];
  if (cp && checkCoupon(code, cart).ok) {
    if (cp.type === 'pct') discount = Math.round(subtotal * cp.value / 100);
    if (cp.type === 'flat') discount = cp.value;
    if (cp.type === 'monogram') discount = cart.filter((i) => i.monogram).reduce((s, i) => s + MONOGRAM_PRICE * i.qty, 0);
  }
  const afterDiscount = subtotal - discount;
  let shipping = 0;
  if (count > 0) {
    if (opts.shipping === 'express') shipping = 149;
    else shipping = afterDiscount >= 999 ? 0 : 79;
  }
  const cod = opts.payment === 'cod' && count > 0 ? 49 : 0;
  const total = afterDiscount + shipping + cod;
  const gst = Math.round(total - total / 1.18); // GST already included in prices
  return { cart, count, subtotal, mrpTotal, savings: mrpTotal - subtotal + discount, discount, code: discount || cp?.type === 'monogram' ? code : '', shipping, cod, total, gst };
}

export function updateBagCount() {
  const n = getCart().reduce((s, i) => s + i.qty, 0);
  qsa('[data-bag-count]').forEach((el) => { el.textContent = n; el.classList.toggle('show', n > 0); });
}

// ---------- wishlist ----------
export function getWish() { try { return JSON.parse(localStorage.getItem(WISH_KEY)) || []; } catch { return []; } }
export function toggleWish(id) {
  const w = getWish();
  const i = w.indexOf(id);
  if (i >= 0) w.splice(i, 1); else w.push(id);
  localStorage.setItem(WISH_KEY, JSON.stringify(w));
  toast(i >= 0 ? 'Removed from your wishlist' : 'Saved to your wishlist');
  return i < 0;
}

// ---------- toast ----------
export function toast(msg) {
  let t = qs('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------- crest / icons ----------
export const CREST = `<svg class="crest" viewBox="0 0 64 72" aria-hidden="true"><path d="M32 3 L58 11 V34 C58 51 46 63 32 69 C18 63 6 51 6 34 V11 Z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M32 8 L53 14.5 V34 C53 48 43 58.5 32 63.5 C21 58.5 11 48 11 34 V14.5 Z" fill="none" stroke="currentColor" stroke-width=".7"/><text x="32" y="42" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="21" font-style="italic" fill="currentColor">OV</text><path d="M20 50 q12 6 24 0" fill="none" stroke="currentColor" stroke-width=".8"/></svg>`;

export const ICONS = {
  search: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></svg>',
  truck: '<svg viewBox="0 0 24 24"><path d="M2 6h11v10H2zM13 9h5l3 3v4h-8z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>',
  return: '<svg viewBox="0 0 24 24"><path d="M4 9h11a5 5 0 0 1 0 10H8"/><path d="M8 5 4 9l4 4"/></svg>',
  cash: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="1.5"/><circle cx="12" cy="12" r="2.6"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="1.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20l4-1L19 8l-3-3L5 16l-1 4Z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12Z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  rotate: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
};

// ---------- header / footer ----------
function headerHTML() {
  const page = document.body.dataset.page || '';
  return `
  <div class="announce" role="region" aria-label="Announcements">
    <div class="announce-track">
      <span>Complimentary shipping on orders above ₹999</span><span>Cash on Delivery available across India</span><span>Free monogramming this week — use code <b>MONOGRAM</b></span><span>7-day easy returns · 1-year warranty</span>
      <span>Complimentary shipping on orders above ₹999</span><span>Cash on Delivery available across India</span><span>Free monogramming this week — use code <b>MONOGRAM</b></span><span>7-day easy returns · 1-year warranty</span>
    </div>
  </div>
  <header class="site-header">
    <div class="wrap header-inner">
      <button class="icon-btn menu-btn" aria-label="Open menu" data-menu-open>${ICONS.menu}</button>
      <nav class="nav nav-left" aria-label="Primary">
        <a href="shop.html" class="${page === 'shop' ? 'active' : ''}">Shop All</a>
        <a href="shop.html?brand=apple">iPhone</a>
        <a href="shop.html?brand=samsung">Galaxy</a>
        <a href="shop.html?brand=oneplus">OnePlus</a>
        <a href="shop.html?brand=google">Pixel</a>
        <a href="shop.html?type=guard">Screen Guards</a>
      </nav>
      <a href="index.html" class="logo" aria-label="OVÉN home">
        ${CREST}
        <span class="logo-word"><span class="logo-name">OVÉN</span><span class="logo-est">Est. 2019 · Bombay</span></span>
      </a>
      <div class="nav nav-right">
        <a href="index.html#atelier" class="hide-md">The Atelier</a>
        <button class="icon-btn" aria-label="Search" data-search-open>${ICONS.search}</button>
        <a class="icon-btn hide-sm" aria-label="Wishlist" href="shop.html?wish=1">${ICONS.heart}</a>
        <button class="icon-btn bag-btn" aria-label="Shopping bag" data-drawer-open>${ICONS.bag}<span class="bag-count" data-bag-count>0</span></button>
      </div>
    </div>
  </header>
  <div class="mobile-menu" data-menu>
    <div class="mm-head">${CREST}<button class="icon-btn" aria-label="Close menu" data-menu-close>${ICONS.close}</button></div>
    <a href="shop.html">Shop All</a><a href="shop.html?brand=apple">iPhone Cases</a><a href="shop.html?brand=samsung">Galaxy Cases</a>
    <a href="shop.html?brand=oneplus">OnePlus Cases</a><a href="shop.html?brand=google">Pixel Cases</a><a href="shop.html?type=guard">Screen Guards</a>
    <a href="index.html#monogram">Monogramming</a><a href="index.html#atelier">The Atelier</a><a href="cart.html">Your Bag</a>
  </div>
  <div class="search-overlay" data-search>
    <div class="wrap">
      <form class="search-form" action="shop.html">
        ${ICONS.search}<input name="q" type="search" placeholder="Search ‘oxblood’, ‘Pixel 10’, ‘tempered glass’…" autocomplete="off" aria-label="Search the store">
        <button type="button" class="icon-btn" aria-label="Close search" data-search-close>${ICONS.close}</button>
      </form>
      <div class="search-suggest" data-suggest></div>
    </div>
  </div>
  <aside class="drawer" data-drawer aria-label="Shopping bag">
    <div class="drawer-head"><h3>Your Bag</h3><button class="icon-btn" aria-label="Close bag" data-drawer-close>${ICONS.close}</button></div>
    <div class="drawer-body" data-drawer-body></div>
    <div class="drawer-foot" data-drawer-foot></div>
  </aside>
  <div class="scrim" data-scrim></div>`;
}

function footerHTML() {
  return `
  <section class="promise">
    <div class="wrap promise-grid">
      <div>${ICONS.truck}<b>Free Shipping</b><span>On orders above ₹999</span></div>
      <div>${ICONS.cash}<b>Cash on Delivery</b><span>Across 19,000+ PIN codes</span></div>
      <div>${ICONS.return}<b>7-Day Returns</b><span>No questions asked</span></div>
      <div>${ICONS.shield}<b>1-Year Warranty</b><span>On every case</span></div>
      <div>${ICONS.lock}<b>Secure Payments</b><span>UPI · Cards · Net Banking</span></div>
    </div>
  </section>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div class="footer-brand">
        <a href="index.html" class="logo logo-light">${CREST}<span class="logo-word"><span class="logo-name">OVÉN</span><span class="logo-est">Est. 2019 · Bombay</span></span></a>
        <p>Quiet luxury for the things you carry every day. Hand-finished leather and fine materials, priced for real life.</p>
        <form class="newsletter" data-newsletter>
          <input type="email" required placeholder="Your email address" aria-label="Email address">
          <button class="btn btn-gold btn-sm" type="submit">Join</button>
        </form>
        <small>Join The Register for 10% off your first order.</small>
      </div>
      <div><h4>Shop</h4><a href="shop.html?brand=apple">iPhone Cases</a><a href="shop.html?brand=samsung">Galaxy Cases</a><a href="shop.html?brand=oneplus">OnePlus Cases</a><a href="shop.html?brand=google">Pixel Cases</a><a href="shop.html?type=guard">Screen Guards</a></div>
      <div><h4>Assistance</h4><a href="#" data-info="shipping">Shipping &amp; Delivery</a><a href="#" data-info="returns">Returns &amp; Exchanges</a><a href="#" data-info="warranty">Warranty</a><a href="#" data-info="care">Care Guide</a><a href="order.html">Track your order</a></div>
      <div><h4>The House</h4><a href="index.html#atelier">Our Atelier</a><a href="index.html#monogram">Monogramming</a><a href="#" data-info="contact">Contact Us</a>
        <p class="contact-line">${ICONS.pin} Kala Ghoda, Fort, Mumbai 400001</p>
        <p class="contact-line">Mon–Sat · 10am–7pm IST</p></div>
    </div>
    <div class="wrap footer-base">
      <span>© ${new Date().getFullYear()} OVÉN. All prices inclusive of GST.</span>
      <span class="pay-marks"><i>UPI</i><i>RuPay</i><i>VISA</i><i>Mastercard</i><i>COD</i></span>
      <span class="disclaimer">A college e-commerce project. No real orders or payments are processed. Brand names are used only to describe device compatibility.</span>
    </div>
  </footer>
  <div class="modal" data-info-modal><div class="modal-card"><button class="icon-btn modal-x" data-info-close aria-label="Close">${ICONS.close}</button><div data-info-body></div></div></div>`;
}

const INFO = {
  shipping: ['Shipping & Delivery', '<p>Orders are dispatched from our Mumbai atelier within 24 hours (48 hours for monogrammed pieces).</p><ul><li><b>Standard</b> — free above ₹999, otherwise ₹79. Metros: 2–3 days. Rest of India: 4–6 days.</li><li><b>Express</b> — ₹149. Metros: next day. Rest of India: 2–3 days.</li><li>Cash on Delivery — ₹49 handling fee.</li></ul>'],
  returns: ['Returns & Exchanges', '<p>Not quite right? Return any unused item within 7 days of delivery for a full refund to your original payment method or UPI ID. Monogrammed items can be exchanged for a different model if the wrong device was chosen.</p>'],
  warranty: ['Warranty', '<p>Every OVÉN case carries a one-year warranty against stitching, peeling and manufacturing defects. Screen guards that crack within 30 days are replaced free.</p>'],
  care: ['Care Guide', '<p>Leather: wipe dry, condition twice a year. Suede: brush gently. Linen &amp; tweed: spot clean. Resin &amp; clear: mild soap and water.</p>'],
  contact: ['Contact Us', '<p>OVÉN is a fictional store made for a college project, so there is no customer care line or inbox.</p>'],
};

function wireChrome() {
  const scrim = qs('[data-scrim]');
  const closeAll = () => {
    qs('[data-drawer]').classList.remove('open');
    qs('[data-menu]').classList.remove('open');
    qs('[data-search]').classList.remove('open');
    scrim.classList.remove('show');
    document.body.classList.remove('locked');
  };
  scrim.addEventListener('click', closeAll);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeAll(); qs('[data-info-modal]')?.classList.remove('open'); } });
  qsa('[data-drawer-open]').forEach((b) => b.addEventListener('click', showDrawer));
  qs('[data-drawer-close]').addEventListener('click', closeAll);
  qs('[data-menu-open]').addEventListener('click', () => { qs('[data-menu]').classList.add('open'); scrim.classList.add('show'); });
  qs('[data-menu-close]').addEventListener('click', closeAll);
  qs('[data-search-open]').addEventListener('click', () => {
    qs('[data-search]').classList.add('open'); scrim.classList.add('show');
    setTimeout(() => qs('[data-search] input').focus(), 50);
  });
  qs('[data-search-close]').addEventListener('click', closeAll);
  const input = qs('[data-search] input');
  input.addEventListener('input', () => renderSuggest(input.value));
  renderSuggest('');

  // header shadow on scroll
  const header = qs('.site-header');
  const onScroll = () => header.classList.toggle('scrolled', scrollY > 10);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // info modal
  const modal = qs('[data-info-modal]');
  qsa('[data-info]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const [t, b] = INFO[a.dataset.info];
    qs('[data-info-body]').innerHTML = `<h3>${t}</h3>${b}`;
    modal.classList.add('open');
  }));
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-info-close]')) modal.classList.remove('open'); });

  qsa('[data-newsletter]').forEach((f) => f.addEventListener('submit', (e) => {
    e.preventDefault();
    f.reset();
    toast('Welcome to The Register. Use WELCOME10 for 10% off.');
  }));
}

function renderSuggest(q) {
  const box = qs('[data-suggest]');
  q = q.trim().toLowerCase();
  if (!q) {
    box.innerHTML = `<p class="eyebrow">Popular searches</p><div class="chips">${['Oxblood leather', 'iPhone 17 Pro', 'Galaxy S25 Ultra', 'Tempered glass', 'Tortoise', 'Monogram'].map((s) => `<a class="chip" href="shop.html?q=${encodeURIComponent(s)}">${s}</a>`).join('')}</div>`;
    return;
  }
  const hits = searchProducts(q).slice(0, 5);
  box.innerHTML = hits.length
    ? hits.map((p) => `<a class="suggest-row" href="product.html?id=${p.id}"><span>${p.name}</span><small>${MATERIALS[p.material].short} · ${inr(p.price)}</small></a>`).join('') + `<a class="suggest-all" href="shop.html?q=${encodeURIComponent(q)}">See all results →</a>`
    : `<p class="muted">No results for “${esc(q)}”. Try a colour, material or phone model.</p>`;
}

export function searchProducts(q) {
  q = q.toLowerCase().trim();
  if (!q) return PRODUCTS;
  const words = q.split(/\s+/);
  return PRODUCTS.filter((p) => {
    const hay = [p.name, p.tagline, MATERIALS[p.material].name, typeLabel(p), p.magsafe ? 'magsafe magnetic' : '', p.style === 'armor' ? 'rugged tough kickstand armour armor' : '', p.style === 'wallet' || p.style === 'folio' ? 'wallet card holder flip cover' : '', p.type === 'guard' ? 'screen guard protector tempered glass' : 'case cover monogram', ...p.colors.map((c) => c.name),
      ...Object.values(BRANDS).flatMap((b) => [b.name, b.label, ...b.models])].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

// ---------- drawer ----------
export function showDrawer() {
  renderDrawer();
  qs('[data-drawer]').classList.add('open');
  qs('[data-scrim]').classList.add('show');
}
function lineHTML(i, compact = true) {
  const p = getProduct(i.id);
  const c = colorOf(p, i.color);
  const opts = [i.model, p.type === 'case' ? c.name : (p.packs.find((k) => k.id === i.pack) || {}).label];
  if (i.monogram) opts.push(`Monogram “${esc(i.monogram.text)}” · ${i.monogram.foil}`);
  return `<div class="line" data-key="${esc(i.key)}">
    <a href="product.html?id=${p.id}&brand=${i.brand}&color=${i.color}" class="line-img"><img alt="${p.name}" data-thumb='${esc(JSON.stringify(configFor(p, i.brand, i.color, i.monogram)))}'></a>
    <div class="line-info">
      <a href="product.html?id=${p.id}&brand=${i.brand}&color=${i.color}" class="line-name">${p.name}</a>
      <div class="line-opts">${opts.map(esc).join('<br>')}</div>
      <div class="line-row">
        <div class="stepper"><button data-dec aria-label="Decrease">−</button><span>${i.qty}</span><button data-inc aria-label="Increase">+</button></div>
        <div class="line-price">${inr(unitPrice(i) * i.qty)}${compact ? '' : `<s>${inr(unitMrp(i) * i.qty)}</s>`}</div>
      </div>
      <button class="link-btn" data-remove>Remove</button>
    </div>
  </div>`;
}
export function wireLines(root) {
  qsa('.line', root).forEach((row) => {
    const key = row.dataset.key;
    const item = () => getCart().find((c) => c.key === key);
    qs('[data-inc]', row).onclick = () => setQty(key, item().qty + 1);
    qs('[data-dec]', row).onclick = () => setQty(key, item().qty - 1);
    qs('[data-remove]', row).onclick = () => { removeItem(key); toast('Removed from your bag'); };
  });
  hydrateThumbs(root);
}
export { lineHTML };

function renderDrawer() {
  const body = qs('[data-drawer-body]');
  const foot = qs('[data-drawer-foot]');
  const t = totals();
  if (!t.count) {
    body.innerHTML = `<div class="empty"><p class="serif-lg">Your bag is empty.</p><p class="muted">Begin with a classic.</p><a href="shop.html" class="btn btn-dark">Shop the collection</a></div>`;
    foot.innerHTML = '';
    return;
  }
  const remaining = 999 - (t.subtotal - t.discount);
  body.innerHTML = `<div class="ship-meter"><p>${remaining > 0 ? `You are <b>${inr(remaining)}</b> away from complimentary shipping.` : 'Your order ships <b>complimentary</b>.'}</p><div class="meter"><i style="width:${Math.min(100, ((t.subtotal - t.discount) / 999) * 100)}%"></i></div></div>` + t.cart.map((i) => lineHTML(i)).join('');
  foot.innerHTML = `<div class="sum-row"><span>Subtotal (${t.count} item${t.count > 1 ? 's' : ''})</span><b>${inr(t.subtotal)}</b></div>
    ${t.discount ? `<div class="sum-row gold"><span>Code ${t.code}</span><b>−${inr(t.discount)}</b></div>` : ''}
    <p class="muted small">Inclusive of GST. Shipping calculated at checkout.</p>
    <a href="checkout.html" class="btn btn-dark btn-block">Checkout · ${inr(t.subtotal - t.discount)}</a>
    <a href="cart.html" class="btn btn-ghost btn-block">View bag</a>`;
  wireLines(body);
}
document.addEventListener('cart:change', () => { if (qs('[data-drawer]')?.classList.contains('open')) renderDrawer(); });

// ---------- 3D thumbnails (lazy, rendered by phone3d.js) ----------
let thumbMod = null;
async function thumbEngine() {
  if (!thumbMod) thumbMod = import('./phone3d.js').catch((e) => { console.warn('3D engine unavailable', e); return null; });
  return thumbMod;
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
  entries.forEach((en) => { if (en.isIntersecting) { io.unobserve(en.target); paintThumb(en.target); } });
}, { rootMargin: '300px' }) : null;

async function paintThumb(img) {
  const mod = await thumbEngine();
  const cfg = JSON.parse(img.dataset.thumb);
  if (!mod) { img.replaceWith(Object.assign(document.createElement('div'), { className: 'thumb-fallback', style: `background:${cfg.color}` })); return; }
  const url = await mod.renderThumbnail(cfg, { width: +img.dataset.w || 480, height: +img.dataset.h || 600, view: img.dataset.view || 'hero' });
  img.src = url;
  img.classList.add('ready');
}
export function hydrateThumbs(root = document) {
  qsa('img[data-thumb]:not([data-hydrated])', root).forEach((img) => {
    img.dataset.hydrated = '1';
    if (io) io.observe(img); else paintThumb(img);
  });
}

// ---------- product card ----------
export function productCard(p, brand = 'apple') {
  const off = pctOff(p.price, p.mrp);
  const wished = getWish().includes(p.id);
  return `<article class="card" data-id="${p.id}">
    <a class="card-media" href="product.html?id=${p.id}&brand=${brand}">
      ${p.badge ? `<span class="badge">${p.badge}</span>` : ''}
      <img alt="${p.name} for ${BRANDS[brand].label}" data-thumb='${esc(JSON.stringify(configFor(p, brand)))}'>
    </a>
    <button class="wish ${wished ? 'on' : ''}" aria-label="Save to wishlist" data-wish="${p.id}">${ICONS.heart}</button>
    <div class="card-body">
      <p class="eyebrow">${typeLabel(p)}</p>
      <h3><a href="product.html?id=${p.id}&brand=${brand}">${p.name}</a></h3>
      <div class="card-rating">${stars(p.rating)}<small>(${p.reviews.toLocaleString('en-IN')})</small></div>
      <div class="price-row"><b>${inr(p.price)}</b><s>${inr(p.mrp)}</s><em>${off}% off</em></div>
      ${p.colors.length > 1 ? `<div class="mini-swatches">${p.colors.map((c) => `<i title="${c.name}" style="background:${c.stripe ? `repeating-linear-gradient(90deg,${c.hex} 0 3px,${c.stripe} 3px 5px)` : c.hex}"></i>`).join('')}</div>` : `<div class="mini-swatches muted small">${p.packs ? 'Single or pack of 2' : ''}</div>`}
    </div>
  </article>`;
}
export function wireCards(root = document) {
  qsa('[data-wish]', root).forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    b.classList.toggle('on', toggleWish(b.dataset.wish));
  }));
  hydrateThumbs(root);
}

// ---------- reveal-on-scroll ----------
function reveals() {
  const els = qsa('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const o = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('in'); o.unobserve(en.target); } }), { threshold: 0.12 });
  els.forEach((e) => o.observe(e));
}

// ---------- delivery estimate (PIN based) ----------
const METRO_PREFIX = ['11', '40', '56', '60', '70', '50', '41', '12', '20', '38'];
export function deliveryEstimate(pin, express = false) {
  const metro = METRO_PREFIX.some((p) => pin.startsWith(p));
  const days = express ? (metro ? 1 : 3) : (metro ? 3 : 6);
  const d = new Date();
  d.setDate(d.getDate() + days);
  if (d.getDay() === 0) d.setDate(d.getDate() + 1); // no Sunday deliveries
  return { metro, date: d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) };
}

// ---------- boot ----------
export function boot() {
  const h = qs('#site-header'); if (h) h.innerHTML = headerHTML();
  const f = qs('#site-footer'); if (f) f.innerHTML = footerHTML();
  if (h) wireChrome();
  updateBagCount();
  reveals();
}
