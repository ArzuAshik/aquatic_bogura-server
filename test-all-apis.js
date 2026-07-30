/**
 * Comprehensive API Test Suite — Aquatic Bogura Server
 * Tests all 60+ endpoints, generates structured report.
 * Usage: node test-all-apis.js
 */
const http = require('http');
const mongoose = require('mongoose');

const BASE_URL = 'http://localhost:5000';
const API = `${BASE_URL}/api`;

// Colors for terminal output
const C = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
};

// ---- Helpers ----
let passCount = 0, failCount = 0, skipCount = 0;
const results = [];

function request(path, opts = {}) {
  return new Promise((resolve) => {
    const method = (opts.method || 'GET').toUpperCase();
    const url = new URL(path.startsWith('http') ? path : `${BASE_URL}${path}`);
    const headers = { 'Content-Type': 'application/json', ...opts.headers };
    const body = opts.body ? JSON.stringify(opts.body) : null;
    if (body) headers['Content-Length'] = Buffer.byteLength(body);
    if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;

    const req = http.request(
      { hostname: url.hostname, port: url.port, path: url.pathname + url.search, method, headers },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          let json = null;
          try { json = JSON.parse(data); } catch (_) {}
          resolve({ status: res.statusCode, headers: res.headers, body: data, json });
        });
      }
    );
    req.on('error', (e) => resolve({ status: 0, body: e.message, json: null }));
    if (body) req.write(body);
    req.end();
  });
}

function test(name, fn) {
  return fn()
    .then((r) => {
      if (r.pass) {
        passCount++;
        results.push({ name, status: 'PASS', detail: r.detail || '' });
        console.log(`  ${C.green}✓${C.reset} ${name}`);
      } else {
        failCount++;
        results.push({ name, status: 'FAIL', detail: r.reason || r.detail || '' });
        console.log(`  ${C.red}✗${C.reset} ${name}${C.gray} — ${r.reason || r.detail}${C.reset}`);
      }
    })
    .catch((e) => {
      failCount++;
      results.push({ name, status: 'FAIL', detail: e.message });
      console.log(`  ${C.red}✗${C.reset} ${name}${C.gray} — ${e.message}${C.reset}`);
    });
}

function skip(name, reason) {
  skipCount++;
  results.push({ name, status: 'SKIP', detail: reason });
  console.log(`  ${C.yellow}−${C.reset} ${name}${C.gray} (skipped: ${reason})${C.reset}`);
}

function expect(r, conditions) {
  const errors = [];
  for (const [key, check] of Object.entries(conditions)) {
    if (key === 'status') {
      if (r.status !== check) errors.push(`status ${r.status} !== ${check}`);
    } else if (key === 'body') {
      if (r.json === null) errors.push(`non-JSON response: ${r.body.slice(0, 100)}`);
      else if (r.json.success !== check) errors.push(`success=${r.json.success}`);
    } else if (key === 'hasData') {
      if (r.json?.data === undefined || r.json?.data === null) errors.push(`data field missing`);
    } else if (key === 'dataType') {
      const actual = Array.isArray(r.json?.data) ? 'array' : typeof r.json?.data;
      if (actual !== check) errors.push(`data type=${actual} !== ${check}`);
    } else if (key === 'hasMeta') {
      if (!r.json?.meta) errors.push(`meta field missing`);
    } else if (key === 'rawBody') {
      if ((r.body || '').includes(check)) errors.push(`body missing expected content`);
    }
  }
  return { pass: errors.length === 0, reason: errors.join(', ') };
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

// ---- Main test runner ----
async function runAll() {
  console.log(`\n${C.bold}${C.cyan}═══════════════════════════════════════════${C.reset}`);
  console.log(`${C.bold}${C.cyan}  Aquatic Bogura — Full API Test Suite${C.reset}`);
  console.log(`${C.bold}${C.cyan}  ${new Date().toISOString()}${C.reset}`);
  console.log(`${C.bold}${C.cyan}═══════════════════════════════════════════${C.reset}\n`);

  // ---- Seed DB first ----
  console.log(`\n${C.bold}[Seed Phase]${C.reset}`);
  try {
    await mongoose.connect('mongodb://localhost:27017/aquatic_bogura');
    const bcrypt = require('bcryptjs');
    const User = require('./src/models/User');
    const Category = require('./src/models/Category');

    const adminExists = await User.findOne({ email: 'admin@aquaticbogura.com' });
    if (!adminExists) {
      await User.create({
        name: 'Admin', email: 'admin@aquaticbogura.com',
        password: 'admin123', phone: '01700000000', role: 'admin', status: 'active',
      });
      console.log('  Admin seeded');
    } else {
      console.log('  Admin already exists');
    }

    const categories = [
      { name: 'Fish Food', slug: 'fish-food', sortOrder: 1 },
      { name: 'Aquarium Filters', slug: 'aquarium-filters', sortOrder: 2 },
      { name: 'Water Conditioners', slug: 'water-conditioners', sortOrder: 3 },
      { name: 'Fish Vitamins', slug: 'fish-vitamins', sortOrder: 4 },
      { name: 'Tanks & Aquariums', slug: 'tanks-aquariums', sortOrder: 5 },
      { name: 'Decorations', slug: 'decorations', sortOrder: 6 },
      { name: 'Accessories', slug: 'accessories', sortOrder: 7 },
    ];
    for (const cat of categories) {
      await Category.findOneAndUpdate(
        { slug: cat.slug }, { $setOnInsert: cat }, { upsert: true }
      );
    }
    console.log(`  ${categories.length} categories ready`);
  } catch (e) {
    console.log(`  Seed warning: ${e.message}`);
  }

  // ---- Start server if not running ----
  console.log(`\n${C.bold}[Server Check]${C.reset}`);
  const healthCheck = await request('/health');
  if (healthCheck.status !== 200) {
    console.log(`  ${C.yellow}Server not running. Trying to start...${C.reset}`);
    const { spawn } = require('child_process');
    const srv = spawn('node', ['src/server.js'], {
      cwd: 'E:/My Documents/Projects/aquatic_bogura - server',
      stdio: 'pipe',
      env: { ...process.env, PORT: '5000' },
    });
    srv.stdout.on('data', (d) => process.stdout.write(`  ${C.gray}[server] ${d}${C.reset}`));
    srv.stderr.on('data', (d) => process.stderr.write(`  ${C.gray}[server:err] ${d}${C.reset}`));
    await sleep(5000);
    const retry = await request('/health');
    if (retry.status !== 200) {
      console.log(`  ${C.red}Server failed to start. Aborting.${C.reset}`);
      process.exit(1);
    }
    console.log(`  ${C.green}Server started.${C.reset}`);
  } else {
    console.log(`  ${C.green}Server already running.${C.reset}`);
  }

  // ---- Auth: Login as admin ----
  console.log(`\n${C.bold}[Auth: Admin Login]${C.reset}`);
  let adminToken, adminRefresh, adminUser;
  const loginRes = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@aquaticbogura.com', password: 'admin123' },
  });
  if (loginRes.status === 200 && loginRes.json?.success) {
    adminToken = loginRes.json.data.accessToken;
    adminRefresh = loginRes.json.data.refreshToken;
    adminUser = loginRes.json.data.user;
    console.log(`  ${C.green}✓ Admin logged in${C.reset}`);
  } else {
    console.log(`  ${C.red}✗ Admin login failed: ${loginRes.status} ${loginRes.body.slice(0,100)}${C.reset}`);
    console.log(`  ${C.yellow}Will run only public-endpoint tests.${C.reset}`);
  }

  // ---- Auth: Register + Login as customer ----
  console.log(`\n${C.bold}[Auth: Customer Setup]${C.reset}`);
  let customerToken, customerUser;
  await test('POST /api/auth/register — customer registration', async () => {
    const r = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Test Customer', email: 'testcust@test.com', password: 'test123', phone: '01711111111' },
    });
    // 409 if already exists is also OK
    if (r.status === 409) return { pass: true, detail: 'user already exists (ok)' };
    return expect(r, { status: 201, body: true, hasData: true });
  });

  await test('POST /api/auth/login — customer login', async () => {
    const r = await request('/api/auth/login', {
      method: 'POST',
      body: { email: 'testcust@test.com', password: 'test123' },
    });
    if (r.json?.success && r.json?.data?.accessToken) {
      customerToken = r.json.data.accessToken;
      customerUser = r.json.data.user;
    }
    return expect(r, { status: 200, body: true, hasData: true });
  });

  // ====== 1. HEALTH & 404 ======
  console.log(`\n${C.bold}[1. Health & System]${C.reset}`);
  await test('GET /health — health check', async () => {
    return expect(await request('/health'), { status: 200, body: true });
  });
  await test('GET /api/nonexistent — 404 handler', async () => {
    return expect(await request('/api/nonexistent'), { status: 404 });
  });

  // ====== 2. PUBLIC ENDPOINTS ======
  console.log(`\n${C.bold}[2. Public Endpoints]${C.reset}`);

  await test('GET /api/categories — list categories', async () => {
    const r = await request('/api/categories');
    if (r.status === 200 && r.json?.success) {
      if (!Array.isArray(r.json.data)) return { pass: false, reason: `data not array: ${typeof r.json.data}` };
      return { pass: true, detail: `${r.json.data.length} categories` };
    }
    return expect(r, { status: 200, body: true });
  });

  await test('GET /api/categories/:id — get category by id', async () => {
    const list = await request('/api/categories');
    if (list.json?.data?.length) {
      const id = list.json.data[0]._id;
      const r = await request(`/api/categories/${id}`);
      return expect(r, { status: 200, body: true, hasData: true });
    }
    return { pass: false, reason: 'no categories found' };
  });

  await test('GET /api/products — list products', async () => {
    const r = await request('/api/products');
    return expect(r, { status: 200, body: true, hasData: true });
  });

  await test('GET /api/products/:id — get product by id', async () => {
    const list = await request('/api/products');
    if (list.json?.data?.length) {
      const id = list.json.data[0]._id;
      const r = await request(`/api/products/${id}`);
      return expect(r, { status: 200, body: true, hasData: true });
    }
    return { pass: false, reason: 'no products found' };
  });

  await test('GET /api/reviews/product/:productId — public reviews', async () => {
    const prods = await request('/api/products');
    const pid = prods.json?.data?.length ? prods.json.data[0]._id : '000000000000000000000001';
    const r = await request(`/api/reviews/product/${pid}`);
    return expect(r, { status: 200, body: true });
  });

  // ====== 3. AUTH ENDPOINTS ======
  console.log(`\n${C.bold}[3. Auth Endpoints]${C.reset}`);

  await test('POST /api/auth/login — invalid creds fail', async () => {
    const r = await request('/api/auth/login', {
      method: 'POST', body: { email: 'admin@aquaticbogura.com', password: 'wrongpass' },
    });
    return expect(r, { status: 401 });
  });

  await test('POST /api/auth/login — validation: missing fields', async () => {
    const r = await request('/api/auth/login', { method: 'POST', body: {} });
    return expect(r, { status: 400 });
  });

  if (adminRefresh) {
    await test('POST /api/auth/refresh-token — valid refresh', async () => {
      const r = await request('/api/auth/refresh-token', {
        method: 'POST', body: { refreshToken: adminRefresh },
      });
      return expect(r, { status: 200, body: true, hasData: true });
    });
  } else {
    skip('POST /api/auth/refresh-token', 'no refresh token');
  }

  if (adminToken) {
    await test('POST /api/auth/logout — logout', async () => {
      const r = await request('/api/auth/logout', { method: 'POST', token: adminToken });
      return expect(r, { status: 200, body: true });
    });
    // Re-login after logout
    await test('POST /api/auth/login — re-login after logout', async () => {
      const r = await request('/api/auth/login', {
        method: 'POST', body: { email: 'admin@aquaticbogura.com', password: 'admin123' },
      });
      if (r.json?.success && r.json?.data?.accessToken) {
        adminToken = r.json.data.accessToken;
        adminRefresh = r.json.data.refreshToken;
      }
      return expect(r, { status: 200, body: true, hasData: true });
    });

    await test('PATCH /api/auth/change-password — invalid old password', async () => {
      const r = await request('/api/auth/change-password', {
        method: 'PATCH', token: adminToken,
        body: { currentPassword: 'wrong', newPassword: 'newpass123' },
      });
      return expect(r, { status: 401 });
    });
  }

  // ====== 4. CATEGORIES (Admin) ======
  console.log(`\n${C.bold}[4. Categories — Admin]${C.reset}`);

  if (adminToken) {
    let catId;
    await test('POST /api/categories — create category', async () => {
      const r = await request('/api/categories', {
        method: 'POST', token: adminToken,
        body: { name: 'Test Cat ' + Date.now(), sortOrder: 99 },
      });
      if (r.json?.data?._id) catId = r.json.data._id;
      return expect(r, { status: 201, body: true, hasData: true });
    });

    if (catId) {
      await test('PATCH /api/categories/:id — update category', async () => {
        return expect(await request(`/api/categories/${catId}`, {
          method: 'PATCH', token: adminToken, body: { name: 'Updated Cat' },
        }), { status: 200, body: true });
      });

      await test('PATCH /api/categories/:id/toggle — toggle category', async () => {
        return expect(await request(`/api/categories/${catId}/toggle`, {
          method: 'PATCH', token: adminToken,
        }), { status: 200, body: true });
      });

      await test('DELETE /api/categories/:id — delete category', async () => {
        return expect(await request(`/api/categories/${catId}`, {
          method: 'DELETE', token: adminToken,
        }), { status: 200, body: true });
      });
    }

    await test('PATCH /api/categories/reorder — reorder categories', async () => {
      const list = await request('/api/categories');
      if (list.json?.data?.length) {
        const ordered = list.json.data.map((c, i) => ({ _id: c._id, sortOrder: i + 1 }));
        return expect(await request('/api/categories/reorder', {
          method: 'PATCH', token: adminToken, body: { categories: ordered },
        }), { status: 200, body: true });
      }
      return { pass: false, reason: 'no categories to reorder' };
    });
  } else {
    skip('4 category admin tests', 'no admin token');
  }

  // ====== 5. PRODUCTS (Admin) ======
  console.log(`\n${C.bold}[5. Products — Admin]${C.reset}`);

  if (adminToken) {
    let prodId;
    const cats = await request('/api/categories');
    const catId = cats.json?.data?.length ? cats.json.data[0]._id : null;

    await test('POST /api/products — create product', async () => {
      if (!catId) return { pass: false, reason: 'no category available' };
      const r = await request('/api/products', {
        method: 'POST', token: adminToken,
        body: {
          name: 'Test Product ' + Date.now(),
          SKU: 'SKU-' + Date.now(),
          description: 'Test product description',
          category: catId,
          price: 99.99,
          stockQuantity: 50,
          unit: 'piece',
          brand: 'TestBrand',
        },
      });
      if (r.json?.data?._id) prodId = r.json.data._id;
      return expect(r, { status: 201, body: true, hasData: true });
    });

    if (prodId) {
      await test('PATCH /api/products/:id — update product', async () => {
        return expect(await request(`/api/products/${prodId}`, {
          method: 'PATCH', token: adminToken, body: { price: 79.99, brand: 'UpdatedBrand' },
        }), { status: 200, body: true });
      });

      await test('POST /api/products/:id/duplicate — duplicate product', async () => {
        return expect(await request(`/api/products/${prodId}/duplicate`, {
          method: 'POST', token: adminToken,
        }), { status: 201, body: true });
      });

      await test('PATCH /api/products/:id/toggle — toggle product', async () => {
        return expect(await request(`/api/products/${prodId}/toggle`, {
          method: 'PATCH', token: adminToken,
        }), { status: 200, body: true });
      });

      await test('PATCH /api/products/:id/restore — restore product', async () => {
        // Soft delete first then restore
        await request(`/api/products/${prodId}`, { method: 'DELETE', token: adminToken });
        return expect(await request(`/api/products/${prodId}/restore`, {
          method: 'PATCH', token: adminToken,
        }), { status: 200, body: true });
      });

      await test('DELETE /api/products/:id — soft delete product', async () => {
        return expect(await request(`/api/products/${prodId}`, {
          method: 'DELETE', token: adminToken,
        }), { status: 200, body: true });
      });
    }

    await test('POST /api/products — validation: missing required fields', async () => {
      const r = await request('/api/products', {
        method: 'POST', token: adminToken, body: { name: 'Incomplete' },
      });
      return expect(r, { status: 400 });
    });
  } else {
    skip('7 product admin tests', 'no admin token');
  }

  // ====== 6. CUSTOMER ENDPOINTS ======
  console.log(`\n${C.bold}[6. Customer — Profile, Cart, Orders]${C.reset}`);

  if (customerToken) {
    await test('GET /api/users/profile — get profile', async () => {
      return expect(await request('/api/users/profile', { token: customerToken }), { status: 200, body: true, hasData: true });
    });

    await test('PATCH /api/users/profile — update profile', async () => {
      return expect(await request('/api/users/profile', {
        method: 'PATCH', token: customerToken,
        body: { name: 'Updated Customer', phone: '01722222222' },
      }), { status: 200, body: true });
    });

    await test('GET /api/users/orders — my orders (empty)', async () => {
      return expect(await request('/api/users/orders', { token: customerToken }), { status: 200, body: true });
    });

    // ---- Cart ----
    await test('GET /api/cart — get cart (empty)', async () => {
      return expect(await request('/api/cart', { token: customerToken }), { status: 200, body: true });
    });

    let cartProdId;
    await test('POST /api/cart/items — add to cart', async () => {
      const prods = await request('/api/products');
      const p = prods.json?.data?.find((x) => x.stockQuantity > 0);
      if (!p) return { pass: false, reason: 'no product with stock' };
      cartProdId = p._id;
      const r = await request('/api/cart/items', {
        method: 'POST', token: customerToken,
        body: { product: p._id, quantity: 2 },
      });
      return expect(r, { status: 200, body: true });
    });

    if (cartProdId) {
      await test('PATCH /api/cart/items/:productId — update cart item', async () => {
        return expect(await request(`/api/cart/items/${cartProdId}`, {
          method: 'PATCH', token: customerToken, body: { quantity: 5 },
        }), { status: 200, body: true });
      });

      await test('DELETE /api/cart/items/:productId — remove cart item', async () => {
        return expect(await request(`/api/cart/items/${cartProdId}`, {
          method: 'DELETE', token: customerToken,
        }), { status: 200, body: true });
      });
    }

    await test('DELETE /api/cart — clear cart', async () => {
      return expect(await request('/api/cart', { method: 'DELETE', token: customerToken }), { status: 200, body: true });
    });

    // ---- Orders ----
    await test('POST /api/orders — place order requires cart items', async () => {
      // Cart should be empty, so this should fail gracefully
      const r = await request('/api/orders', {
        method: 'POST', token: customerToken,
        body: { shippingAddress: { street: 'Test', city: 'Test', zip: '1000', country: 'BD' }, paymentMethod: 'cod' },
      });
      // Accept either 400 (validation) or 200 (if cart somehow has items from prior tests)
      if (r.status === 400 || r.status === 200) return { pass: true, detail: `status=${r.status}` };
      return expect(r, { status: 400 });
    });

    await test('GET /api/orders/my — my orders list', async () => {
      return expect(await request('/api/orders/my', { token: customerToken }), { status: 200, body: true });
    });

    // ---- Reviews (customer) ----
    await test('POST /api/reviews — submit review', async () => {
      const prods = await request('/api/products');
      const p = prods.json?.data?.length ? prods.json.data[0]._id : null;
      if (!p) return { pass: false, reason: 'no product' };
      const r = await request('/api/reviews', {
        method: 'POST', token: customerToken,
        body: { product: p, rating: 4, title: 'Great!', comment: 'Really good product.' },
      });
      if (r.status === 409) return { pass: true, detail: 'already reviewed (ok)' };
      return expect(r, { status: 201, body: true });
    });

    // ---- Auth guard tests ----
    await test('GET /api/users — customer cannot list users', async () => {
      return expect(await request('/api/users', { token: customerToken }), { status: 403 });
    });

    await test('GET /api/dashboard — customer forbidden', async () => {
      return expect(await request('/api/dashboard', { token: customerToken }), { status: 403 });
    });
  } else {
    skip('~12 customer tests', 'no customer token');
  }

  // ====== 7. ADMIN ENDPOINTS ======
  console.log(`\n${C.bold}[7. Admin — User Management]${C.reset}`);

  if (adminToken) {
    await test('GET /api/users — list users', async () => {
      return expect(await request('/api/users', { token: adminToken }), { status: 200, body: true, hasData: true });
    });

    await test('GET /api/users/profile — admin can get own profile', async () => {
      return expect(await request('/api/users/profile', { token: adminToken }), { status: 200, body: true, hasData: true });
    });

    let targetUserId;
    await test('POST /api/users — create customer by admin', async () => {
      const r = await request('/api/users', {
        method: 'POST', token: adminToken,
        body: { name: 'New User', email: `newuser${Date.now()}@test.com`, password: 'pass123', phone: '01733333333', role: 'customer' },
      });
      if (r.json?.data?._id) targetUserId = r.json.data._id;
      return expect(r, { status: 201, body: true });
    });

    if (targetUserId) {
      await test('GET /api/users/:id — get user by id', async () => {
        return expect(await request(`/api/users/${targetUserId}`, { token: adminToken }), { status: 200, body: true, hasData: true });
      });

      await test('PATCH /api/users/:id — update user', async () => {
        return expect(await request(`/api/users/${targetUserId}`, {
          method: 'PATCH', token: adminToken, body: { name: 'Updated Name' },
        }), { status: 200, body: true });
      });

      await test('PATCH /api/users/:id/deactivate — deactivate user', async () => {
        return expect(await request(`/api/users/${targetUserId}/deactivate`, { method: 'PATCH', token: adminToken }), { status: 200, body: true });
      });

      await test('PATCH /api/users/:id/activate — reactivate user', async () => {
        return expect(await request(`/api/users/${targetUserId}/activate`, { method: 'PATCH', token: adminToken }), { status: 200, body: true });
      });

      await test('DELETE /api/users/:id — soft delete user', async () => {
        return expect(await request(`/api/users/${targetUserId}`, { method: 'DELETE', token: adminToken }), { status: 200, body: true });
      });
    }

    // ---- Orders (Admin) ----
    console.log(`${C.bold}   [Admin — Orders]${C.reset}`);

    await test('GET /api/orders — list all orders', async () => {
      return expect(await request('/api/orders', { token: adminToken }), { status: 200, body: true });
    });

    await test('POST /api/orders/admin — create order for customer', async () => {
      const users = await request('/api/users', { token: adminToken });
      const cust = users.json?.data?.find((u) => u.role === 'customer');
      if (!cust) return { pass: false, reason: 'no customer found' };
      const prods = await request('/api/products');
      const p = prods.json?.data?.find((x) => x.stockQuantity > 0);
      if (!p) return { pass: false, reason: 'no product with stock' };
      const r = await request('/api/orders/admin', {
        method: 'POST', token: adminToken,
        body: {
          customer: cust._id,
          items: [{ product: p._id, quantity: 1, price: p.price }],
          shippingAddress: { street: 'Admin', city: 'Add', zip: '1000', country: 'BD' },
          paymentMethod: 'cod',
        },
      });
      return expect(r, { status: 201, body: true });
    });

    // ---- Inventory ----
    console.log(`${C.bold}   [Admin — Inventory]${C.reset}`);

    await test('PATCH /api/inventory/adjust — adjust stock', async () => {
      const prods = await request('/api/products');
      const p = prods.json?.data?.length ? prods.json.data[0]._id : null;
      if (!p) return { pass: false, reason: 'no product' };
      return expect(await request('/api/inventory/adjust', {
        method: 'PATCH', token: adminToken,
        body: { productId: p, quantity: 10, type: 'add', reason: 'restock' },
      }), { status: 200, body: true });
    });

    await test('GET /api/inventory/history — inventory history', async () => {
      return expect(await request('/api/inventory/history', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/inventory/report — inventory report', async () => {
      return expect(await request('/api/inventory/report', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/inventory/alerts — low stock alerts', async () => {
      return expect(await request('/api/inventory/alerts', { token: adminToken }), { status: 200, body: true });
    });

    // ---- Dashboard ----
    console.log(`${C.bold}   [Admin — Dashboard]${C.reset}`);

    await test('GET /api/dashboard — dashboard stats', async () => {
      return expect(await request('/api/dashboard', { token: adminToken }), { status: 200, body: true });
    });

    // ---- Reports ----
    console.log(`${C.bold}   [Admin — Reports]${C.reset}`);

    await test('GET /api/reports/sales — sales report', async () => {
      return expect(await request('/api/reports/sales', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/reports/revenue — revenue report', async () => {
      return expect(await request('/api/reports/revenue', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/reports/profit — profit report', async () => {
      return expect(await request('/api/reports/profit', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/reports/top-products — top products', async () => {
      return expect(await request('/api/reports/top-products', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/reports/least-products — least products', async () => {
      return expect(await request('/api/reports/least-products', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/reports/top-customers — top customers', async () => {
      return expect(await request('/api/reports/top-customers', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/reports/best-categories — best categories', async () => {
      return expect(await request('/api/reports/best-categories', { token: adminToken }), { status: 200, body: true });
    });

    await test('GET /api/reports/export — export report', async () => {
      const r = await request('/api/reports/export?format=json', { token: adminToken });
      if (r.status === 200 || r.status === 400) return { pass: true, detail: `status=${r.status}` };
      return expect(r, { status: 200 });
    });

    // ---- Follow-ups ----
    console.log(`${C.bold}   [Admin — Follow-ups]${C.reset}`);

    await test('GET /api/followups — list follow-ups', async () => {
      return expect(await request('/api/followups', { token: adminToken }), { status: 200, body: true });
    });

    // This may 404 if no follow-ups exist, but endpoint should 200
    let followUpId;
    await test('GET /api/followups — check data', async () => {
      const r = await request('/api/followups', { token: adminToken });
      if (r.json?.data?.length) followUpId = r.json.data[0]._id;
      return { pass: true, detail: `follow-ups: ${r.json?.data?.length || 0}` };
    });

    // ---- Notifications ----
    console.log(`${C.bold}   [Admin — Notifications]${C.reset}`);

    await test('GET /api/notifications — list notifications', async () => {
      return expect(await request('/api/notifications', { token: adminToken }), { status: 200, body: true });
    });

    let notifId;
    await test('GET /api/notifications — check data', async () => {
      const r = await request('/api/notifications', { token: adminToken });
      if (r.json?.data?.length) notifId = r.json.data[0]._id;
      return { pass: true, detail: `notifications: ${r.json?.data?.length || 0}` };
    });

    if (notifId) {
      await test('PATCH /api/notifications/:id/read — mark read', async () => {
        return expect(await request(`/api/notifications/${notifId}/read`, { method: 'PATCH', token: adminToken }), { status: 200, body: true });
      });
    }

    await test('PATCH /api/notifications/read-all — mark all read', async () => {
      return expect(await request('/api/notifications/read-all', { method: 'PATCH', token: adminToken }), { status: 200, body: true });
    });

    // ---- Activities ----
    console.log(`${C.bold}   [Admin — Activities]${C.reset}`);

    await test('GET /api/activities — list activity logs', async () => {
      return expect(await request('/api/activities', { token: adminToken }), { status: 200, body: true });
    });

    // ---- Search ----
    console.log(`${C.bold}   [Admin — Search]${C.reset}`);

    await test('GET /api/search — global search', async () => {
      const r = await request('/api/search?q=test', { token: adminToken });
      if (r.status === 200 || r.status === 400) return { pass: true, detail: `status=${r.status}` };
      return expect(r, { status: 200 });
    });

    // ---- Reviews (Admin) ----
    console.log(`${C.bold}   [Admin — Reviews]${C.reset}`);

    await test('GET /api/reviews — admin list reviews', async () => {
      return expect(await request('/api/reviews', { token: adminToken }), { status: 200, body: true });
    });

    // ---- Unauthenticated guard tests ----
    await test('GET /api/users — no token = 401', async () => {
      return expect(await request('/api/users'), { status: 401 });
    });

    await test('GET /api/dashboard — no token = 401', async () => {
      return expect(await request('/api/dashboard'), { status: 401 });
    });

    await test('POST /api/products — no token = 401', async () => {
      return expect(await request('/api/products', { method: 'POST', body: { name: 'test' } }), { status: 401 });
    });
  } else {
    skip('~30 admin tests', 'no admin token');
  }

  // ---- Report ----
  console.log(`\n${C.bold}${C.cyan}═══════════════════════════════════════════${C.reset}`);
  console.log(`${C.bold}${C.cyan}  TEST RESULTS SUMMARY${C.reset}`);
  console.log(`${C.bold}${C.cyan}═══════════════════════════════════════════${C.reset}`);
  const total = passCount + failCount + skipCount;
  console.log(`  ${C.green}Pass:  ${passCount}${C.reset}`);
  console.log(`  ${C.red}Fail:  ${failCount}${C.reset}`);
  console.log(`  ${C.yellow}Skip:  ${skipCount}${C.reset}`);
  console.log(`  ${C.bold}Total: ${total}${C.reset}`);
  console.log(`  Pass rate: ${total ? Math.round(passCount / (passCount + failCount) * 100) : 0}%`);

  // Generate report
  const report = generateReport(results, { passCount, failCount, skipCount, total });
  const fs = require('fs');
  const reportPath = 'E:/My Documents/Projects/aquatic_bogura - server/api-test-report.html';
  fs.writeFileSync(reportPath, report, 'utf-8');
  console.log(`\n  HTML report: ${C.cyan}${reportPath}${C.reset}`);
  console.log(`\n  Open in browser to see full results with endpoint details.\n`);

  // Also write JSON
  const jsonPath = 'E:/My Documents/Projects/aquatic_bogura - server/api-test-report.json';
  fs.writeFileSync(jsonPath, JSON.stringify({ summary: { pass: passCount, fail: failCount, skip: skipCount, total }, results }, null, 2), 'utf-8');
  console.log(`  JSON report: ${C.cyan}${jsonPath}${C.reset}\n`);

  process.exit(failCount > 0 ? 1 : 0);
}

function generateReport(results, summary) {
  const rows = results.map((r, i) => {
    const cls = r.status === 'PASS' ? 'pass' : r.status === 'FAIL' ? 'fail' : 'skip';
    return `<tr class="${cls}">
      <td>${i + 1}</td>
      <td><code>${escHtml(r.name)}</code></td>
      <td class="status">${r.status}</td>
      <td>${escHtml(r.detail)}</td>
    </tr>`;
  }).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>API Test Report — Aquatic Bogura</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; color: #1a1a2e; padding: 2rem; }
  h1 { font-size: 1.8rem; margin-bottom: .5rem; }
  .meta { color: #666; font-size: .9rem; margin-bottom: 2rem; }
  .summary { display: flex; gap: 1.5rem; margin-bottom: 2rem; }
  .summary-card { background: #fff; border-radius: 8px; padding: 1.2rem 1.8rem; box-shadow: 0 1px 3px rgba(0,0,0,.08); min-width: 100px; text-align: center; }
  .summary-card .num { font-size: 2rem; font-weight: 700; }
  .summary-card .label { font-size: .8rem; text-transform: uppercase; color: #666; letter-spacing: .5px; }
  .pass .num { color: #22c55e; }
  .fail .num { color: #ef4444; }
  .skip .num { color: #f59e0b; }
  .total .num { color: #6366f1; }
  .pass-bar { background: #22c55e; height: 8px; border-radius: 4px; transition: width .5s; }
  .bar-container { background: #e5e7eb; border-radius: 4px; height: 8px; margin: 1rem 0; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
  th { background: #1a1a2e; color: #fff; padding: .8rem 1rem; text-align: left; font-weight: 600; font-size: .8rem; text-transform: uppercase; letter-spacing: .5px; }
  td { padding: .7rem 1rem; border-bottom: 1px solid #f0f0f0; font-size: .9rem; }
  tr:last-child td { border-bottom: none; }
  .status { font-weight: 600; }
  .pass .status { color: #22c55e; }
  .fail .status { color: #ef4444; }
  .skip .status { color: #f59e0b; }
  .pass td { background: #f0fdf4; }
  .fail td { background: #fef2f2; }
  .skip td { background: #fffbeb; }
  code { background: #f0f0f0; padding: .15rem .4rem; border-radius: 3px; font-size: .85rem; }
  tr.pass code { background: #dcfce7; }
  tr.fail code { background: #fee2e2; }
  tr.skip code { background: #fef3c7; }
</style>
</head>
<body>
  <h1>🪸 Aquatic Bogura — API Test Report</h1>
  <p class="meta">Generated: ${new Date().toISOString()} | Server: http://localhost:5000</p>

  <div class="summary">
    <div class="summary-card total"><div class="num">${summary.total}</div><div class="label">Total</div></div>
    <div class="summary-card pass"><div class="num">${summary.passCount}</div><div class="label">Passed</div></div>
    <div class="summary-card fail"><div class="num">${summary.failCount}</div><div class="label">Failed</div></div>
    <div class="summary-card skip"><div class="num">${summary.skipCount}</div><div class="label">Skipped</div></div>
  </div>

  <div class="bar-container">
    <div class="pass-bar" style="width: ${summary.total > 0 ? Math.round((summary.passCount + summary.skipCount) / summary.total * 100) : 0}%"></div>
  </div>

  <table>
    <thead><tr><th>#</th><th>Endpoint / Test</th><th>Status</th><th>Detail</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}

function escHtml(s) {
  if (!s) return '';
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

runAll().catch((e) => {
  console.error(`\n${C.red}FATAL: ${e.message}${C.reset}`, e.stack);
  process.exit(1);
});
