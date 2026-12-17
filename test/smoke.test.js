/**
 * Smoke test against a running server (Better Auth cookie sessions).
 * Needs a seeded admin (npm run seed). Use a throwaway database.
 *   BASE_URL=http://localhost:5050 node --test test/
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import env from '../src/config/env.js';

const BASE = process.env.BASE_URL || 'http://localhost:5000';
const ORIGIN = env.corsOrigin; // must be a trusted origin
const RUN = Date.now();
const ADDRESS = { shippingAddress: { street: '1 Test Road', city: 'Bogura' } };

async function call(path, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Origin: ORIGIN,
      ...(cookie && { Cookie: cookie }),
    },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  const setCookie = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  return { status: res.status, json, cookie: setCookie };
}

const signUp = async (name) => {
  const r = await call('/api/auth/sign-up/email', {
    method: 'POST',
    body: { name, email: `${name}-${RUN}@test.com`, password: 'pass12345' },
  });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.cookie;
};

test('store flow', async () => {
  const admin = (await call('/api/auth/sign-in/email', {
    method: 'POST',
    body: { email: 'admin@aquaticbogura.com', password: 'admin123' },
  })).cookie;
  const alice = await signUp('alice');
  const bob = await signUp('bob');

  // Each session resolves to its own user, not "first user in DB"
  const me = await call('/api/users/profile', { cookie: alice });
  assert.equal(me.json.data.email, `alice-${RUN}@test.com`);
  assert.equal((await call('/api/users', { cookie: alice })).status, 403);
  assert.equal((await call('/api/users')).status, 401);

  // Sign-up creates exactly one user record
  const list = await call(`/api/users?search=alice-${RUN}`, { cookie: admin });
  assert.equal(list.json.data.length, 1);
  const aliceId = list.json.data[0]._id;

  // Category reorder route is reachable
  const cat = await call('/api/categories', {
    method: 'POST', cookie: admin, body: { name: `Cat ${RUN}` },
  });
  assert.equal(cat.status, 201, JSON.stringify(cat.json));
  const reorder = await call('/api/categories/reorder', {
    method: 'PATCH', cookie: admin, body: { items: [{ id: cat.json.data._id, sortOrder: 99 }] },
  });
  assert.equal(reorder.status, 200, JSON.stringify(reorder.json));

  const prod = await call('/api/products', {
    method: 'POST', cookie: admin,
    body: { name: `Food ${RUN}`, SKU: `SKU-${RUN}`, category: cat.json.data._id, price: 100, stockQuantity: 10 },
  });
  assert.equal(prod.status, 201, JSON.stringify(prod.json));
  const productId = prod.json.data._id;

  const order = async (cookie) => {
    await call('/api/cart/items', { method: 'POST', cookie, body: { productId, quantity: 2 } });
    const r = await call('/api/orders', { method: 'POST', cookie, body: ADDRESS });
    assert.equal(r.status, 201, JSON.stringify(r.json));
    return r.json.data._id;
  };

  // Cart: cannot add more than stock
  const tooMany = await call('/api/cart/items', { method: 'POST', cookie: alice, body: { productId, quantity: 999 } });
  assert.equal(tooMany.status, 400);

  const o1 = await order(alice);
  const o2 = await order(alice);
  const bobOrder = await order(bob);

  // Customer cannot read another customer's order
  assert.equal((await call(`/api/orders/${bobOrder}`, { cookie: alice })).status, 404);

  // Customer cancels own pending order; admin cancels a confirmed one
  assert.equal((await call(`/api/orders/${o1}/cancel`, { method: 'PATCH', cookie: alice })).status, 200);
  await call(`/api/orders/${o2}/status`, { method: 'PATCH', cookie: admin, body: { status: 'confirmed' } });
  const adminCancel = await call(`/api/orders/${o2}/cancel`, { method: 'PATCH', cookie: admin });
  assert.equal(adminCancel.status, 200, JSON.stringify(adminCancel.json));
  await call(`/api/orders/${bobOrder}/status`, { method: 'PATCH', cookie: admin, body: { status: 'confirmed' } });

  // Stock: 10 - 2 (bob, confirmed) = 8; both alice orders restored
  const p = await call(`/api/products/${productId}`);
  assert.equal(p.json.data.stockQuantity, 8);

  // Confirming more than is in stock fails and leaves stock alone
  const carol = await signUp('carol');
  const carolOrder = await order(carol);
  await call('/api/inventory/adjust', { method: 'PATCH', cookie: admin, body: { productId, quantity: -7, reason: 'test' } });
  const over = await call(`/api/orders/${carolOrder}/status`, { method: 'PATCH', cookie: admin, body: { status: 'confirmed' } });
  assert.equal(over.status, 400);
  assert.equal((await call(`/api/products/${productId}`)).json.data.stockQuantity, 1);

  // Customer dashboard
  const dash = await call('/api/users/dashboard', { cookie: alice });
  assert.equal(dash.status, 200, JSON.stringify(dash.json));
  assert.equal(dash.json.data.totalOrders, 2);
  assert.equal(dash.json.data.ordersByStatus.cancelled, 2);
  assert.equal(dash.json.data.totalSpent, 0);

  // Deactivate logs out and blocks login; activate allows login again
  const signIn = (email) => call('/api/auth/sign-in/email', { method: 'POST', body: { email, password: 'pass12345' } });
  await call(`/api/users/${aliceId}/deactivate`, { method: 'PATCH', cookie: admin });
  assert.equal((await call('/api/users/profile', { cookie: alice })).status, 401);
  assert.equal((await signIn(`alice-${RUN}@test.com`)).status, 403);
  await call(`/api/users/${aliceId}/activate`, { method: 'PATCH', cookie: admin });
  const again = await signIn(`alice-${RUN}@test.com`);
  assert.equal((await call('/api/users/profile', { cookie: again.cookie })).status, 200);
});

test('QA sweep fixes', async () => {
  const admin = (await call('/api/auth/sign-in/email', {
    method: 'POST', body: { email: 'admin@aquaticbogura.com', password: 'admin123' },
  })).cookie;
  const carol = await signUp('qa-carol');

  // #3 category with empty parent (form sends null)
  const cat = await call('/api/categories', { method: 'POST', cookie: admin, body: { name: `QA Cat ${RUN}`, parent: null } });
  assert.equal(cat.status, 201, JSON.stringify(cat.json));
  // #12 reorder with _id (what the admin page sends)
  await call('/api/categories/reorder', { method: 'PATCH', cookie: admin, body: { items: [{ _id: cat.json.data._id, sortOrder: 42 }] } });
  assert.equal((await call(`/api/categories/${cat.json.data._id}`, { cookie: admin })).json.data.sortOrder, 42);

  const mk = async (extra) => (await call('/api/products', {
    method: 'POST', cookie: admin,
    body: { name: `QA Thermo ${RUN} ${extra.SKU}`, category: cat.json.data._id, price: 100, costPrice: 60, stockQuantity: 20, ...extra },
  })).json.data;
  const featured = await mk({ SKU: `QAF-${RUN}`, featured: true });
  const hidden = await mk({ SKU: `QAH-${RUN}` });
  const doomed = await mk({ SKU: `QAD-${RUN}` });
  await call(`/api/products/${hidden._id}/toggle`, { method: 'PATCH', cookie: admin });

  // #2 featured='' does not filter; #26 partial-word search
  const pub = await call(`/api/products?featured=&search=Thermo%20${RUN}`);
  assert.deepEqual(pub.json.data.map((p) => p._id).sort(), [featured._id, doomed._id].sort());
  // #11 public: no cost price, no hidden products, status filter ignored
  assert.equal(pub.json.data[0].costPrice, undefined);
  const pubInactive = await call(`/api/products?status=inactive&search=QA%20Thermo%20${RUN}`);
  assert.ok(pubInactive.json.data.every((p) => p.status === 'active'));
  assert.ok(!pubInactive.json.data.some((p) => p._id === hidden._id));
  assert.equal((await call(`/api/products/${hidden._id}`)).status, 404);
  // public sort by a hidden field falls back to newest first (no cost-price ordering leak)
  const byCost = await call(`/api/products?sort=costPrice&search=QA%20Thermo%20${RUN}`);
  const byNew = await call(`/api/products?sort=-createdAt&search=QA%20Thermo%20${RUN}`);
  assert.deepEqual(byCost.json.data.map((p) => p._id), byNew.json.data.map((p) => p._id));
  // #10 admin: all statuses, then the deleted bin
  assert.equal((await call(`/api/products?search=QA%20Thermo%20${RUN}`, { cookie: admin })).json.data.length, 3);
  await call(`/api/products/${doomed._id}`, { method: 'DELETE', cookie: admin });
  const bin = await call(`/api/products?status=deleted&search=QA%20Thermo%20${RUN}`, { cookie: admin });
  assert.deepEqual(bin.json.data.map((p) => p._id), [doomed._id]);

  // #15 quantity as text is a number
  await call('/api/cart/items', { method: 'POST', cookie: carol, body: { productId: featured._id, quantity: '2' } });
  const c2 = await call('/api/cart/items', { method: 'POST', cookie: carol, body: { productId: featured._id, quantity: '3' } });
  assert.equal(c2.json.data.items[0].quantity, 5);

  // #24 address required
  assert.equal((await call('/api/orders', { method: 'POST', cookie: carol, body: { notes: 'x' } })).status, 400);
  const placed = await call('/api/orders', { method: 'POST', cookie: carol, body: ADDRESS });
  assert.equal(placed.status, 201, JSON.stringify(placed.json));
  const orderId = placed.json.data._id;
  // #20 history starts with pending; admin change names the admin
  assert.equal(placed.json.data.statusHistory[0].status, 'pending');
  const conf = await call(`/api/orders/${orderId}/status`, { method: 'PATCH', cookie: admin, body: { status: 'confirmed' } });
  assert.equal(conf.status, 200, JSON.stringify(conf.json));
  assert.ok(conf.json.data.statusHistory.at(-1).updatedBy);
  // #26 soldCount follows stock
  assert.equal((await call(`/api/products/${featured._id}`, { cookie: admin })).json.data.soldCount, 5);

  // #4 status filter on my orders
  assert.equal((await call('/api/orders/my?status=pending', { cookie: carol })).json.data.length, 0);
  assert.equal((await call('/api/orders/my?status=confirmed', { cookie: carol })).json.data.length, 1);

  // #23 total follows shipping and discount
  const upd = await call(`/api/orders/${orderId}`, { method: 'PATCH', cookie: admin, body: { shipping: '60', discount: 30 } });
  assert.equal(upd.json.data.total, 500 + 60 - 30);

  // #18 order stats on the customer
  const carolId = (await call('/api/users/profile', { cookie: carol })).json.data._id;
  const cust = await call(`/api/users/${carolId}`, { cookie: admin });
  assert.equal(cust.json.data.orderCount, 1);
  assert.equal(cust.json.data.totalSpent, 530);

  // #21 admin order for a missing customer
  const ghost = await call('/api/orders/admin', { method: 'POST', cookie: admin, body: { customerId: '6b1ff1f42ae6dedbca000000', items: [{ productId: featured._id, quantity: 1 }] } });
  assert.equal(ghost.status, 404);

  // #27 review checks
  assert.equal((await call('/api/reviews', { method: 'POST', cookie: carol, body: { product: cat.json.data._id, rating: 5 } })).status, 404);
  // only buyers: refused until the order is delivered
  assert.equal((await call('/api/reviews', { method: 'POST', cookie: carol, body: { product: featured._id, rating: 5 } })).status, 403);
  for (const status of ['processing', 'packed', 'shipped', 'delivered']) {
    await call(`/api/orders/${orderId}/status`, { method: 'PATCH', cookie: admin, body: { status } });
  }
  const rev = await call('/api/reviews', { method: 'POST', cookie: carol, body: { product: featured._id, rating: 5 } });
  assert.equal(rev.status, 201, JSON.stringify(rev.json));
  assert.equal((await call(`/api/reviews/${rev.json.data._id}/status`, { method: 'PATCH', cookie: admin, body: { status: 'hacked' } })).status, 400);

  // #16 deleted product drops out of the cart
  await call('/api/cart/items', { method: 'POST', cookie: carol, body: { productId: hidden._id, quantity: 1 } }); // hidden -> refused
  await call(`/api/products/${hidden._id}/toggle`, { method: 'PATCH', cookie: admin });
  await call('/api/cart/items', { method: 'POST', cookie: carol, body: { productId: hidden._id, quantity: 1 } });
  await call(`/api/products/${hidden._id}`, { method: 'DELETE', cookie: admin });
  assert.equal((await call('/api/cart', { cookie: carol })).json.data.items.length, 0);

  // #14 deactivation ends the session
  await call(`/api/users/${carolId}/deactivate`, { method: 'PATCH', cookie: admin });
  assert.equal((await call('/api/users/profile', { cookie: carol })).status, 401);
});
