/**
 * AI assistant tests with a fake DeepSeek server (no API cost).
 * Starts its own app server on a throwaway database:
 *   node --test test/agent.test.js
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn, execFileSync } = require('node:child_process');
const path = require('node:path');
const mongoose = require('mongoose');

const ROOT = path.resolve(__dirname, '..');
const PORT = 5070; // not 5060/5061: fetch blocks those ports
const BASE = `http://localhost:${PORT}`;
const MONGO = 'mongodb://localhost:27017/aquatic_agent_test';
const ORIGIN = require('../src/config/env').corsOrigin;

// ---------- fake DeepSeek ----------
// `script` is a queue of replies; each is { text } or { calls: [[name, args], ...] }.
let script = [];
const requests = [];
let callSeq = 0;
const fake = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    requests.push(JSON.parse(body));
    const reply = script.shift() || { text: 'ok' };
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const send = (delta, finish = null) =>
      res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 0, model: 'fake', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
    send({ role: 'assistant', reasoning_content: 'thinking...' });
    if (reply.text) for (const word of reply.text.split(/(?= )/)) send({ content: word });
    (reply.calls || []).forEach(([name, args], index) => {
      const json = JSON.stringify(args);
      const id = `call_${++callSeq}`;
      send({ tool_calls: [{ index, id, type: 'function', function: { name, arguments: json.slice(0, 5) } }] });
      send({ tool_calls: [{ index, function: { arguments: json.slice(5) } }] }); // split like a real stream
    });
    send({}, reply.calls ? 'tool_calls' : 'stop');
    res.end('data: [DONE]\n\n');
  });
});

// ---------- helpers ----------
let app;
async function call(p, { method = 'GET', body, cookie } = {}) {
  const res = await fetch(BASE + p, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...(cookie && { Cookie: cookie }) },
    body: body && JSON.stringify(body),
  });
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('text/event-stream')) {
    const events = (await res.text()).split('\n\n').filter(Boolean).map((l) => JSON.parse(l.replace(/^data: /, '')));
    return { status: res.status, events };
  }
  return { status: res.status, json: await res.json().catch(() => null), cookie: res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') };
}
const signIn = async (email, password) => (await call('/api/auth/sign-in/email', { method: 'POST', body: { email, password } })).cookie;
const text = (events) => events.filter((e) => e.type === 'text').map((e) => e.delta).join('');

let admin, productId;

before(async () => {
  await new Promise((r) => fake.listen(0, r));
  const env = { ...process.env, PORT: String(PORT), MONGO_URI: MONGO, BETTER_AUTH_URL: BASE,
    DEEPSEEK_API_KEY: 'test', DEEPSEEK_BASE_URL: `http://127.0.0.1:${fake.address().port}` };
  await mongoose.connect(MONGO);
  await mongoose.connection.dropDatabase();
  execFileSync('node', ['src/seed.js'], { cwd: ROOT, env, stdio: 'ignore' });
  app = spawn('node', ['src/server.js'], { cwd: ROOT, env, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(BASE + '/health')).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  admin = await signIn('admin@aquaticbogura.com', 'admin123');
  const cat = (await call('/api/categories', { cookie: admin })).json.data[0]._id;
  productId = (await call('/api/products', { method: 'POST', cookie: admin,
    body: { name: 'Agent Test Food', SKU: 'AGENT-1', category: cat, price: 100, stockQuantity: 10 } })).json.data._id;
});

after(async () => {
  app?.kill();
  fake.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('read runs at once, change waits for approval, approve runs it', async () => {
  const chat = (await call('/api/agent/chats', { method: 'POST', cookie: admin })).json.data;
  script = [
    { text: 'Looking it up.', calls: [['find_products', { search: 'Agent' }]] },
    { calls: [['update_product', { id: productId, price: 90 }]] },
    { text: 'Price updated to 90.' },
  ];
  const r1 = await call(`/api/agent/chats/${chat._id}/messages`, { method: 'POST', cookie: admin, body: { text: 'Set Agent Test Food to 90' } });
  assert.equal(r1.status, 200);
  assert.ok(r1.events.some((e) => e.type === 'action' && e.label === 'Find products' && e.status === 'done'));
  const approval = r1.events.find((e) => e.type === 'approval');
  assert.equal(approval.action.target, 'Agent Test Food');
  assert.deepEqual(approval.action.changes, [{ field: 'price', from: 100, to: 90 }]);
  assert.equal((await call(`/api/products/${productId}`)).json.data.price, 100, 'not changed before approval');

  // The read result reached the model, without base64, and reasoning_content was sent back.
  const second = requests.at(-1).messages;
  assert.ok(second.some((m) => m.role === 'tool' && m.content.includes('Agent Test Food')));
  assert.ok(second.filter((m) => m.role === 'assistant').every((m) => 'reasoning_content' in m));

  const r2 = await call(`/api/agent/chats/${chat._id}/decisions`, { method: 'POST', cookie: admin,
    body: { decisions: [{ callId: approval.action.callId, approve: true }] } });
  assert.ok(r2.events.some((e) => e.type === 'action' && e.status === 'done'));
  assert.equal(text(r2.events), 'Price updated to 90.');
  assert.equal((await call(`/api/products/${productId}`)).json.data.price, 90);

  const saved = (await call(`/api/agent/chats/${chat._id}`, { cookie: admin })).json.data;
  assert.equal(saved.title, 'Set Agent Test Food to 90');
  assert.equal(saved.actions.find((a) => a.callId === approval.action.callId).status, 'done');
});

test('reject does not change anything and tells the model', async () => {
  const chat = (await call('/api/agent/chats', { method: 'POST', cookie: admin })).json.data;
  script = [{ calls: [['update_product', { id: productId, price: 1 }]] }, { text: 'OK, left it.' }];
  const r1 = await call(`/api/agent/chats/${chat._id}/messages`, { method: 'POST', cookie: admin, body: { text: 'price 1' } });
  const callId = r1.events.find((e) => e.type === 'approval').action.callId;
  const r2 = await call(`/api/agent/chats/${chat._id}/decisions`, { method: 'POST', cookie: admin, body: { decisions: [{ callId, approve: false }] } });
  assert.equal(text(r2.events), 'OK, left it.');
  assert.ok(requests.at(-1).messages.some((m) => m.role === 'tool' && /rejected/.test(m.content)));
  assert.equal((await call(`/api/products/${productId}`)).json.data.price, 90);
});

test('new message auto-rejects waiting changes', async () => {
  const chat = (await call('/api/agent/chats', { method: 'POST', cookie: admin })).json.data;
  script = [{ calls: [['delete_product', { id: productId }]] }, { text: 'Sure.' }];
  await call(`/api/agent/chats/${chat._id}/messages`, { method: 'POST', cookie: admin, body: { text: 'delete it' } });
  await call(`/api/agent/chats/${chat._id}/messages`, { method: 'POST', cookie: admin, body: { text: 'never mind' } });
  const saved = (await call(`/api/agent/chats/${chat._id}`, { cookie: admin })).json.data;
  assert.equal(saved.actions[0].status, 'rejected');
  assert.equal((await call(`/api/products/${productId}`)).status, 200, 'product still there');
});

test('step limit stops a looping model', async () => {
  const chat = (await call('/api/agent/chats', { method: 'POST', cookie: admin })).json.data;
  script = Array.from({ length: 12 }, () => ({ calls: [['stock_alerts', {}]] }));
  const before = requests.length;
  const r = await call(`/api/agent/chats/${chat._id}/messages`, { method: 'POST', cookie: admin, body: { text: 'loop' } });
  assert.equal(requests.length - before, 10);
  assert.match(text(r.events), /Stopped after 10 steps/);
  script = [];
});

test('only the owner admin can see a chat; customers are blocked', async () => {
  const chat = (await call('/api/agent/chats', { method: 'POST', cookie: admin })).json.data;
  await call('/api/users', { method: 'POST', cookie: admin, body: { name: 'Admin Two', email: 'admin2@test.com', password: 'pass12345', role: 'admin' } });
  const admin2 = await signIn('admin2@test.com', 'pass12345');
  assert.equal((await call(`/api/agent/chats/${chat._id}`, { cookie: admin2 })).status, 404);
  await call('/api/auth/sign-up/email', { method: 'POST', body: { name: 'Cust', email: 'cust-agent@test.com', password: 'pass12345' } });
  const customer = await signIn('cust-agent@test.com', 'pass12345');
  assert.equal((await call('/api/agent/chats', { cookie: customer })).status, 403);
  assert.equal((await call('/api/agent/chats')).status, 401);
});

test('action paths accept ids only', () => {
  const { fillPath } = require('../src/services/agent/actions');
  assert.deepEqual(fillPath('/products/:id/toggle', { id: 'abc-123', x: 1 }), ['/products/abc-123/toggle', { x: 1 }]);
  for (const id of ['..', '../users', 'a/b', 'a%2Fb', 'a?b']) assert.throws(() => fillPath('/products/:id', { id }));
});
