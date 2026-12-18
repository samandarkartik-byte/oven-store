// Checkout: delivery details, shipping, payment via Razorpay (or COD).
// The server re-prices the bag and creates the Razorpay order; the browser never sees the secret key.
import { qs, qsa, inr, esc, totals, getCart, getCoupon, clearCart, unitPrice, colorOf, configFor, hydrateThumbs, deliveryEstimate, CREST, ICONS } from './store.js';
import { getProduct } from './data.js';
import { DEMO, placeDemoOrder } from './demo.js';

qsa('[data-crest]').forEach((el) => { el.innerHTML = el.classList.contains('logo') ? `${CREST}<span class="logo-word"><span class="logo-name">OVÉN</span><span class="logo-est">Est. 2019 · Bombay</span></span>` : CREST; });
qs('[data-secure]').innerHTML = `${ICONS.lock} Payments processed securely by Razorpay`;

if (!getCart().length) location.replace('cart.html');

if (DEMO) {
  qs('[data-demo-note]').hidden = false;
  qs('[data-online-note]').textContent = 'Simulated on this demo — no payment is taken';
  qs('[data-secure]').innerHTML = `${ICONS.lock} Demo checkout — no payment details are asked for`;
} else {
  if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const n = qs('[data-demo-note]');
    n.innerHTML = '<b>College project in Razorpay Test Mode.</b> No real money is charged and nothing will be delivered. Please use made-up details.';
    n.hidden = false;
  }
  const s = document.createElement('script'); s.src = 'https://checkout.razorpay.com/v1/checkout.js'; document.head.append(s);
}

const form = qs('[data-checkout]');
const errBox = qs('[data-error]');
const btn = qs('[data-place]');
const state = () => ({ shipping: form.shipping?.value || 'standard', payment: form.payment.value });

// restore details typed earlier
const SAVED = 'ar_details_v1';
try { const d = JSON.parse(localStorage.getItem(SAVED)) || {}; for (const k in d) if (form[k] && form[k].type !== 'radio') form[k].value = d[k]; } catch {}

function renderShipping() {
  const t = totals();
  const pin = form.pin.value.length === 6 ? form.pin.value : '';
  const eta = (x) => (pin ? `Arrives by ${deliveryEstimate(pin, x).date}` : x ? '1–3 business days' : '3–6 business days');
  const cur = form.shipping?.value || 'standard';
  qs('[data-ship]').innerHTML = [
    ['standard', 'Standard delivery', eta(false), (t.subtotal - t.discount) >= 999 ? 'Free' : inr(79)],
    ['express', 'Express delivery', eta(true), inr(149)],
  ].map(([v, b, s, p]) => `<label class="rc ${cur === v ? 'on' : ''}"><input type="radio" name="shipping" value="${v}" ${cur === v ? 'checked' : ''}><span><b>${b}</b><small>${s}</small></span><span class="rc-price">${p}</span></label>`).join('');
}

function renderSummary() {
  const t = totals(state());
  qs('[data-summary]').innerHTML = `
    <h3 style="font-size:1.8rem;margin:0">Your order</h3>
    <div class="co-items">${t.cart.map((i) => {
      const p = getProduct(i.id);
      return `<div class="co-item"><div class="ci-img"><img alt="" data-thumb='${esc(JSON.stringify(configFor(p, i.brand, i.color, i.monogram)))}'><em>${i.qty}</em></div>
        <div><b>${esc(p.name)}</b><small>${esc([i.model, p.type === 'case' ? colorOf(p, i.color).name : '', i.monogram ? `“${i.monogram.text}”` : ''].filter(Boolean).join(' · '))}</small></div>
        <span class="p">${inr(unitPrice(i) * i.qty)}</span></div>`;
    }).join('')}</div>
    <div class="sum-row"><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
    ${t.discount ? `<div class="sum-row gold"><span>Code ${esc(t.code)}</span><span>−${inr(t.discount)}</span></div>` : ''}
    <div class="sum-row"><span>Shipping</span><span>${t.shipping ? inr(t.shipping) : 'Complimentary'}</span></div>
    ${t.cod ? `<div class="sum-row"><span>Cash on delivery fee</span><span>${inr(t.cod)}</span></div>` : ''}
    <div class="sum-row total"><span>Total</span><b>${inr(t.total)}</b></div>
    <p class="small muted" style="margin:-6px 0 0">Inclusive of ${inr(t.gst)} GST</p>`;
  hydrateThumbs(qs('[data-summary]'));
  btn.textContent = DEMO ? `Place demo order · ${inr(t.total)}` : state().payment === 'cod' ? `Place order · ${inr(t.total)}` : `Pay ${inr(t.total)}`;
}

function render() { renderShipping(); renderSummary(); }

form.addEventListener('change', (e) => {
  if (e.target.name === 'shipping' || e.target.name === 'payment') {
    qsa(`input[name="${e.target.name}"]`).forEach((r) => r.closest('.rc').classList.toggle('on', r.checked));
    renderSummary();
  }
});
form.pin.addEventListener('input', () => { form.pin.value = form.pin.value.replace(/\D/g, ''); if (form.pin.value.length === 6 || !form.pin.value) renderShipping(); });
form.phone.addEventListener('input', () => { form.phone.value = form.phone.value.replace(/\D/g, ''); });
qsa('.field input').forEach((i) => i.addEventListener('input', () => i.closest('.field').classList.remove('invalid')));

function details() {
  const d = {}; for (const k of ['name', 'email', 'phone', 'address', 'city', 'state', 'pin']) d[k] = form[k].value.trim();
  return d;
}
function validate() {
  let first = null;
  qsa('.field input', form).forEach((i) => {
    const bad = !i.checkValidity() || !i.value.trim();
    i.closest('.field').classList.toggle('invalid', bad);
    if (bad && !first) first = i;
  });
  first?.focus();
  return !first;
}

async function api(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || (r.status === 404
    ? 'Payments are not available on this server. Restart it with "perl serve.pl" and try again.'
    : `Something went wrong (error ${r.status}). Please try again.`));
  return data;
}

function busy(on, msg) {
  btn.disabled = on;
  qs('[data-processing]').classList.toggle('show', !!msg);
  if (msg) qs('[data-processing] p').textContent = msg;
}
function done(orderId) { clearCart(); location.href = `order.html?id=${encodeURIComponent(orderId)}`; }

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errBox.textContent = '';
  if (!validate()) return;
  const customer = details();
  localStorage.setItem(SAVED, JSON.stringify(customer));
  const s = state();
  busy(true);
  try {
    if (DEMO) return done(placeDemoOrder({ ...s, customer }));
    const order = await api('/api/checkout/order', { cart: getCart(), coupon: getCoupon(), ...s, customer });
    if (s.payment === 'cod') return done(order.order_id);
    if (!window.Razorpay) throw new Error('Could not load the payment window. Check your connection and try again.');

    const rzp = new window.Razorpay({
      key: order.key_id,
      order_id: order.razorpay_order_id,
      amount: order.amount,
      currency: order.currency,
      name: 'OVÉN',
      description: `Order ${order.order_id}`,
      prefill: { name: customer.name, email: customer.email, contact: '+91' + customer.phone },
      notes: { store_order: order.order_id },
      theme: { color: '#1e3a2c' },
      handler: async (resp) => {
        busy(true, 'Confirming your payment…');
        try {
          await api('/api/checkout/verify', resp);
          done(order.order_id);
        } catch (err) {
          busy(false);
          errBox.textContent = `${err.message} Payment reference: ${resp.razorpay_payment_id}.`;
        }
      },
      modal: { ondismiss: () => { busy(false); errBox.textContent = 'Payment was cancelled. Your bag is still here.'; } },
    });
    rzp.on('payment.failed', (r) => { errBox.textContent = `Payment failed: ${r.error?.description || 'please try again.'}`; });
    rzp.open();
  } catch (err) {
    busy(false);
    errBox.textContent = err.message;
  }
});

document.addEventListener('cart:change', render);
render();
