// Demo mode for static hosting (GitHub Pages), where serve.pl and Razorpay can't run.
// Orders are created in the visitor's own browser: no payment is taken and nothing is sent anywhere.
// To try it locally, run  sessionStorage.oven_demo = 1  in the console and reload.
import { totals, unitPrice, colorOf } from './store.js';
import { getProduct } from './data.js';

export const DEMO = /\.github\.io$/i.test(location.hostname) || sessionStorage.getItem('oven_demo') === '1';

const KEY = 'ar_demo_orders_v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

/** Same order shape that serve.pl returns from /api/orders/<id>. */
export function placeDemoOrder({ shipping, payment, customer }) {
  const t = totals({ shipping, payment });
  if (!t.cart.length) throw new Error('Your bag is empty.');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const id = 'DEMO' + Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => chars[n % chars.length]).join('');
  const orders = load();
  orders[id] = {
    id, demo: true, status: 'demo', payment, customer,
    shipping_method: shipping === 'express' ? 'express' : 'standard',
    lines: t.cart.map((i) => {
      const p = getProduct(i.id);
      return { name: p.name, color: p.type === 'case' ? colorOf(p, i.color).name : '', qty: i.qty, unit: unitPrice(i) };
    }),
    discount: t.discount, coupon: t.code, shipping: t.shipping, cod: t.cod, total: t.total,
  };
  localStorage.setItem(KEY, JSON.stringify(orders));
  return id;
}
export const getDemoOrder = (id) => load()[id] || null;
