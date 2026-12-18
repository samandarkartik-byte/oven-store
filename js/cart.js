// Bag page: line items, coupon, totals, and a 3D preview of the selected item.
import { boot, qs, qsa, inr, totals, lineHTML, wireLines, getCoupon, setCoupon, checkCoupon, configFor, productCard, wireCards, ICONS } from './store.js';
import { PRODUCTS, getProduct } from './data.js';

boot();

let viewer = null, selected = 0, engine = null;

function render() {
  const t = totals();
  const root = qs('[data-cart]');
  if (!t.count) {
    root.style.display = 'block';
    root.innerHTML = `<div class="empty" style="padding:40px 0 20px"><p class="serif-lg">Your bag is empty.</p><p class="muted">Perhaps one of these?</p></div><div class="grid-4" data-sugg></div><p class="center" style="margin-top:40px"><a href="shop.html" class="btn btn-dark">Continue shopping</a></p>`;
    qs('[data-sugg]').innerHTML = PRODUCTS.slice(0, 4).map((p) => productCard(p)).join('');
    wireCards(qs('[data-sugg]'));
    viewer?.dispose(); viewer = null;
    return;
  }
  root.style.display = '';
  const code = getCoupon();
  const remaining = 999 - (t.subtotal - t.discount);
  root.innerHTML = `
    <div>
      <div class="ship-meter" style="padding-top:0"><p>${remaining > 0 ? `Add <b>${inr(remaining)}</b> more for complimentary shipping.` : '✓ Your order qualifies for <b>complimentary shipping</b>.'}</p><div class="meter"><i style="width:${Math.min(100, ((t.subtotal - t.discount) / 999) * 100)}%"></i></div></div>
      <div class="cart-lines">${t.cart.map((i) => lineHTML(i, false)).join('')}</div>
      <p style="margin-top:24px"><a href="shop.html" class="text-link">← Continue shopping</a></p>
    </div>
    <aside class="summary">
      <div class="viewer" data-cart-viewer title="Drag to turn"></div>
      <h3>Order Summary</h3>
      <div class="sum-row"><span>Bag total (MRP)</span><span>${inr(t.mrpTotal)}</span></div>
      <div class="sum-row gold"><span>Discount on MRP</span><span>−${inr(t.mrpTotal - t.subtotal)}</span></div>
      ${t.discount ? `<div class="sum-row gold"><span>Code ${t.code}</span><span>−${inr(t.discount)}</span></div>` : ''}
      <div class="sum-row"><span>Shipping</span><span>${t.shipping ? inr(t.shipping) : 'Complimentary'}</span></div>
      <div class="sum-row total"><span>Total</span><b>${inr(t.total)}</b></div>
      <p class="small muted" style="margin:-6px 0 0">Inclusive of ${inr(t.gst)} GST</p>
      <div class="savings">You save ${inr(t.savings)} on this order</div>
      <form class="coupon" data-coupon><input placeholder="Promo code" value="${code}" aria-label="Promo code"><button class="btn btn-ghost btn-sm">${code && t.code ? 'Remove' : 'Apply'}</button></form>
      <p class="coupon-msg" data-coupon-msg></p>
      <p class="small muted" style="margin:-6px 0 0">Try <b>WELCOME10</b>, <b>HERITAGE</b> or <b>MONOGRAM</b></p>
      <a href="checkout.html" class="btn btn-dark btn-block">Proceed to checkout</a>
      <p class="secure-note">${ICONS.lock} Secure checkout · UPI · Cards · COD</p>
    </aside>`;
  wireLines(root);

  // coupon
  const form = qs('[data-coupon]'), msg = qs('[data-coupon-msg]');
  if (code && t.code) { msg.className = 'coupon-msg ok'; msg.textContent = '✓ ' + checkCoupon(code).msg; }
  else if (code) { msg.className = 'coupon-msg err'; msg.textContent = checkCoupon(code).msg; }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (getCoupon() && t.code) { setCoupon(''); return; }
    const v = form.querySelector('input').value.trim().toUpperCase();
    const r = checkCoupon(v);
    if (r.ok) setCoupon(v); else { msg.className = 'coupon-msg err'; msg.textContent = r.msg; }
  });

  // click a line to preview it in 3D
  selected = Math.min(selected, t.cart.length - 1);
  qsa('.cart-lines .line').forEach((row, i) => {
    row.style.cursor = 'pointer';
    row.addEventListener('click', (e) => { if (e.target.closest('button,a')) return; selected = i; show3D(); });
  });
  viewer?.dispose(); viewer = null;
  show3D();
}

async function show3D() {
  const cart = totals().cart; const it = cart[selected]; if (!it) return;
  qsa('.cart-lines .line').forEach((r, i) => r.style.background = i === selected ? 'rgba(201,169,110,.08)' : '');
  engine = engine || await import('./phone3d.js').catch(() => null);
  if (!engine) return;
  const host = qs('[data-cart-viewer]');
  const p = getProduct(it.id);
  if (!viewer) viewer = new engine.PhoneViewer(host, { pose: p.type === 'guard' ? 'guard' : it.monogram ? 'back' : 'hero' });
  viewer.setConfig(configFor(p, it.brand, it.color, it.monogram));
}

document.addEventListener('cart:change', render);
render();
