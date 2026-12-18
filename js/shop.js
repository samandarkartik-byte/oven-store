// Shop / catalogue page: filters, sort, search, wishlist view, live 3D preview.
import { boot, qs, qsa, productCard, wireCards, searchProducts, getWish, inr, configFor, esc } from './store.js';
import { PRODUCTS, BRANDS, MATERIALS, KINDS } from './data.js';

boot();

const params = new URLSearchParams(location.search);
const PMIN = Math.min(...PRODUCTS.map((p) => p.price)), PMAX = Math.max(...PRODUCTS.map((p) => p.price));
const F = {
  brand: params.get('brand') || '',
  model: params.get('model') || '',
  types: params.get('type') ? [params.get('type')] : [],
  materials: params.get('material') ? [params.get('material')] : [],
  kinds: params.get('kind') ? [params.get('kind')] : [],
  price: PMAX,
  q: params.get('q') || '',
  wish: params.get('wish') === '1',
  sort: 'featured',
};

// ---- build filter UI ----
const count = (fn) => PRODUCTS.filter(fn).length;
qs('[data-f-brand]').innerHTML = `<label><input type="radio" name="brand" value="" ${!F.brand ? 'checked' : ''}> All devices</label>` +
  Object.values(BRANDS).map((b) => `<label><input type="radio" name="brand" value="${b.id}" ${F.brand === b.id ? 'checked' : ''}> ${b.label}</label>`).join('');
qs('[data-f-type]').innerHTML = [['case', 'Phone Cases'], ['guard', 'Screen Guards']].map(([v, l]) =>
  `<label><input type="checkbox" value="${v}" ${F.types.includes(v) ? 'checked' : ''}> ${l}<small>${count((p) => p.type === v)}</small></label>`).join('');
qs('[data-f-kind]').innerHTML = Object.entries(KINDS).map(([k, l]) =>
  `<label><input type="checkbox" value="${k}" ${F.kinds.includes(k) ? 'checked' : ''}> ${l}<small>${count((p) => p.kind === k)}</small></label>`).join('');
const range = qs('[data-f-price]');
Object.assign(range, { min: PMIN, max: PMAX, value: PMAX });
qs('[data-price-min]').textContent = inr(PMIN); qs('[data-price-out]').textContent = 'Up to ' + inr(PMAX);
qs('[data-f-material]').innerHTML = Object.entries(MATERIALS).map(([k, m]) =>
  `<label><input type="checkbox" value="${k}" ${F.materials.includes(k) ? 'checked' : ''}> ${m.short}<small>${count((p) => p.material === k)}</small></label>`).join('');

function fillModels() {
  const sel = qs('[data-f-model]');
  const brands = F.brand ? [BRANDS[F.brand]] : Object.values(BRANDS);
  sel.innerHTML = '<option value="">All models</option>' + brands.map((b) => `<optgroup label="${b.label}">${b.models.map((m) => `<option ${m === F.model ? 'selected' : ''}>${m}</option>`).join('')}</optgroup>`).join('');
}
fillModels();

qsa('[data-f-brand] input').forEach((i) => i.addEventListener('change', () => { F.brand = i.value; F.model = ''; fillModels(); render(); }));
qs('[data-f-model]').addEventListener('change', (e) => {
  F.model = e.target.value;
  if (F.model && !F.brand) { F.brand = Object.values(BRANDS).find((b) => b.models.includes(F.model)).id; qs(`[data-f-brand] input[value="${F.brand}"]`).checked = true; }
  render();
});
qsa('[data-f-type] input').forEach((i) => i.addEventListener('change', () => { F.types = qsa('[data-f-type] input:checked').map((x) => x.value); render(); }));
qsa('[data-f-kind] input').forEach((i) => i.addEventListener('change', () => { F.kinds = qsa('[data-f-kind] input:checked').map((x) => x.value); render(); }));
qsa('[data-f-material] input').forEach((i) => i.addEventListener('change', () => { F.materials = qsa('[data-f-material] input:checked').map((x) => x.value); render(); }));
qs('[data-f-price]').addEventListener('input', (e) => { F.price = +e.target.value; qs('[data-price-out]').textContent = 'Up to ' + inr(F.price); render(); });
qs('[data-sort]').addEventListener('change', (e) => { F.sort = e.target.value; render(); });
qsa('[data-f-reset]').forEach((b) => b.addEventListener('click', () => {
  Object.assign(F, { brand: '', model: '', types: [], kinds: [], materials: [], price: PMAX, q: '', wish: false });
  qsa('.filters input[type=checkbox]').forEach((i) => { i.checked = false; });
  qs('[data-f-brand] input[value=""]').checked = true;
  qs('[data-f-price]').value = PMAX; qs('[data-price-out]').textContent = 'Up to ' + inr(PMAX);
  fillModels(); render();
}));
qs('[data-filters-open]').addEventListener('click', () => { qs('[data-filters]').classList.add('open'); qs('[data-scrim]').classList.add('show'); });
qs('[data-filters-close]').addEventListener('click', () => { qs('[data-filters]').classList.remove('open'); qs('[data-scrim]').classList.remove('show'); });
qs('[data-scrim]').addEventListener('click', () => qs('[data-filters]').classList.remove('open'));

// ---- render ----
let viewer = null;
let pendingCfg = null;
function render() {
  let list = searchProducts(F.q);
  if (F.wish) { const w = getWish(); list = list.filter((p) => w.includes(p.id)); }
  if (F.types.length) list = list.filter((p) => F.types.includes(p.type));
  if (F.kinds.length) list = list.filter((p) => F.kinds.includes(p.kind));
  if (F.materials.length) list = list.filter((p) => F.materials.includes(p.material));
  list = list.filter((p) => p.price <= F.price);
  const sorters = {
    featured: () => 0, low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating, discount: (a, b) => (1 - b.price / b.mrp) - (1 - a.price / a.mrp),
  };
  list = [...list].sort(sorters[F.sort]);

  const brand = F.brand || 'apple';
  const grid = qs('[data-grid]');
  grid.innerHTML = list.map((p) => productCard(p, brand)).join('');
  if (F.model) qsa('a', grid).forEach((a) => { a.href += '&model=' + encodeURIComponent(F.model); });
  wireCards(grid);
  qs('[data-empty]').hidden = list.length > 0;
  qs('[data-count]').textContent = `${list.length} piece${list.length === 1 ? '' : 's'}`;

  // heading
  const b = F.brand ? BRANDS[F.brand] : null;
  const typeOnly = F.types.length === 1 ? F.types[0] : '';
  let title = 'The Collection';
  if (F.wish) title = 'Your Wishlist';
  else if (F.q) title = `“${esc(F.q)}”`;
  else if (typeOnly === 'guard') title = b ? `Screen Guards for ${b.label}` : 'Screen Guards';
  else if (F.kinds.length === 1 && !b) title = KINDS[F.kinds[0]] + ' Cases';
  else if (b) title = `Cases for ${F.model || b.label}`;
  qs('[data-shop-title]').innerHTML = title;
  qs('[data-shop-sub]').textContent = F.q ? `Search results across our collection.` : b ? b.blurb : 'Leather, folios, rugged armour, clear hybrids and glass — cut for iPhone, Galaxy, OnePlus and Pixel.';
  qs('[data-crumb-extra]').innerHTML = b ? `<span>/</span>${b.label}` : '';

  // active filter chips
  const chips = [];
  if (F.q) chips.push(['q', `Search: ${esc(F.q)}`]);
  if (F.wish) chips.push(['wish', 'Wishlist']);
  if (F.brand) chips.push(['brand', BRANDS[F.brand].label]);
  if (F.model) chips.push(['model', F.model]);
  F.types.forEach((t) => chips.push(['type:' + t, t === 'case' ? 'Cases' : 'Screen Guards']));
  F.kinds.forEach((k) => chips.push(['kind:' + k, KINDS[k]]));
  F.materials.forEach((m) => chips.push(['mat:' + m, MATERIALS[m].short]));
  if (F.price < PMAX) chips.push(['price', 'Up to ' + inr(F.price)]);
  qs('[data-active-chips]').innerHTML = chips.map(([k, l]) => `<button class="chip" data-chip="${k}">${l} ✕</button>`).join('');
  qsa('[data-chip]').forEach((c) => c.addEventListener('click', () => {
    const k = c.dataset.chip;
    if (k === 'q') F.q = ''; if (k === 'wish') F.wish = false; if (k === 'model') F.model = '';
    if (k === 'brand') { F.brand = ''; F.model = ''; qs('[data-f-brand] input[value=""]').checked = true; fillModels(); }
    if (k.startsWith('type:')) { F.types = F.types.filter((t) => t !== k.slice(5)); qs(`[data-f-type] input[value="${k.slice(5)}"]`).checked = false; }
    if (k.startsWith('kind:')) { F.kinds = F.kinds.filter((t) => t !== k.slice(5)); qs(`[data-f-kind] input[value="${k.slice(5)}"]`).checked = false; }
    if (k.startsWith('mat:')) { F.materials = F.materials.filter((t) => t !== k.slice(4)); qs(`[data-f-material] input[value="${k.slice(4)}"]`).checked = false; }
    if (k === 'price') { F.price = 1799; qs('[data-f-price]').value = PMAX; qs('[data-price-out]').textContent = 'Up to ' + inr(PMAX); }
    render();
  }));

  // keep URL shareable
  const u = new URLSearchParams();
  if (F.brand) u.set('brand', F.brand); if (F.model) u.set('model', F.model); if (F.q) u.set('q', F.q);
  if (F.types.length === 1) u.set('type', F.types[0]); if (F.kinds.length === 1) u.set('kind', F.kinds[0]); if (F.wish) u.set('wish', '1');
  history.replaceState(null, '', 'shop.html' + (u.toString() ? '?' + u : ''));

  // 3D preview follows the current filter
  const hero = list[0] || PRODUCTS[0];
  if (viewer) viewer.setConfig(configFor(hero, brand));
  else pendingCfg = configFor(hero, brand);
}

render();

// small live 3D preview in the page header (desktop only)
if (matchMedia('(min-width: 901px)').matches) {
  import('./phone3d.js').then((mod) => {
    viewer = new mod.PhoneViewer(qs('[data-shop-viewer]'), { pose: 'hero' });
    viewer.setConfig(pendingCfg, { instant: true });
  }).catch(() => {});
}
