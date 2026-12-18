// Order confirmation page: reads the order back from the server.
import { boot, qs, inr, esc } from './store.js';
import { DEMO, getDemoOrder } from './demo.js';

boot();
const root = qs('[data-order]');
const id = new URLSearchParams(location.search).get('id') || '';

const find = DEMO
  ? Promise.resolve(getDemoOrder(id)).then((o) => o || Promise.reject())
  : fetch(`/api/orders/${encodeURIComponent(id)}`).then((r) => r.ok ? r.json() : Promise.reject());

find.then((o) => {
  const paid = o.status === 'paid', cod = o.payment === 'cod', demo = !!o.demo;
  const tick = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  root.innerHTML = `
    <div class="confirm-hero">
      <div class="tick">${tick}</div>
      <p class="order-id">Order ${esc(o.id)}</p>
      <h1 style="font-size:clamp(2.4rem,5vw,3.6rem)">${paid || cod || demo ? `Thank you, ${esc(o.customer.name.split(' ')[0])}.` : 'Awaiting payment'}</h1>
      <p class="muted">${demo ? 'Demo order for a college project: no payment was taken and nothing will be delivered.' : paid ? `Payment of ${inr(o.total)} received${o.method ? ' via ' + esc(o.method.toUpperCase()) : ''}.` : cod ? `Please keep ${inr(o.total)} ready at delivery.` : 'We have not received payment for this order yet.'}</p>
    </div>
    <div class="timeline"><div class="done"><i></i>Placed</div><div class="${paid || cod || demo ? 'done' : ''}"><i></i>Confirmed</div><div><i></i>Dispatched</div><div><i></i>Delivered</div></div>
    <div class="confirm-grid">
      <div class="panel"><h4>Items</h4>${o.lines.map((l) => `<div class="sum-row"><span>${esc(l.name)}${l.color ? ' · ' + esc(l.color) : ''} × ${l.qty}</span><span>${inr(l.unit * l.qty)}</span></div>`).join('')}
        ${o.discount ? `<div class="sum-row gold"><span>Code ${esc(o.coupon)}</span><span>−${inr(o.discount)}</span></div>` : ''}
        <div class="sum-row"><span>Shipping (${esc(o.shipping_method)})</span><span>${o.shipping ? inr(o.shipping) : 'Free'}</span></div>
        ${o.cod ? `<div class="sum-row"><span>COD fee</span><span>${inr(o.cod)}</span></div>` : ''}
        <div class="sum-row total"><span>Total</span><b>${inr(o.total)}</b></div></div>
      <div class="panel"><h4>Delivering to</h4>${esc(o.customer.name)}<br>${esc(o.customer.address)}<br>${esc(o.customer.city)}, ${esc(o.customer.state)} ${esc(o.customer.pin)}</div>
    </div>
    <p class="center" style="margin-top:40px"><a href="shop.html" class="btn btn-dark">Continue shopping</a></p>`;
}).catch(() => { root.innerHTML = '<p class="center serif-lg">We couldn’t find that order.</p><p class="center"><a href="shop.html" class="btn btn-dark">Continue shopping</a></p>'; });
