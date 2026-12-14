// Builds the ER diagram page (HTML + inline SVG) from the Mongoose models in src/models.
// Sized for one A4 landscape page; also fine on screen. Icons: Lucide (ISC), read from the
// client's node_modules so the page has no outside requests.
//   node docs/er-diagram.build.mjs docs/er-diagram.html
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ICON_DIR = fileURLToPath(new URL('../../aquatic_bogura-client/node_modules/lucide-react/dist/esm/icons/', import.meta.url));
const OUT = process.argv[2];

const ICONS = ['user', 'key-round', 'shield-check', 'shopping-cart', 'package-2', 'receipt', 'list-ordered',
  'rotate-ccw-clock', 'hash', 'package', 'folder-tree', 'star', 'phone-call', 'notebook-pen', 'bot', 'workflow',
  'link', 'database', 'layers-2'];
const icon = {};
for (const name of ICONS) {
  const { __iconNode } = await import(ICON_DIR + name + '.mjs');
  icon[name] = __iconNode
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`)
    .join('');
}
const symbols = Object.entries(icon)
  .map(([n, body]) => `<symbol id="i-${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</symbol>`)
  .join('');

// ---------- the model ----------
const ZONES = {
  identity: { name: 'Identity & Access', hue: '#6366f1', soft: '#eef2ff', deep: '#4338ca' },
  sales: { name: 'Sales', hue: '#10b981', soft: '#ecfdf5', deep: '#047857' },
  catalog: { name: 'Catalog', hue: '#f59e0b', soft: '#fffbeb', deep: '#b45309' },
  care: { name: 'Customer Care', hue: '#f43f5e', soft: '#fff1f2', deep: '#be123c' },
  ai: { name: 'AI Assistant', hue: '#8b5cf6', soft: '#f5f3ff', deep: '#6d28d9' },
};

// field: [name, type, flags, note]   flags: PK FK UQ IDX   note = hover text
// embeds: sub-documents stored inside the parent, drawn as a section of its card
const E = [
  { id: 'session', name: 'Session', coll: 'session', zone: 'identity', icon: 'key-round', col: 0, tag: 'Better Auth', fields: [
    ['_id', 'ObjectId', 'PK'], ['userId', 'ObjectId', 'FK'], ['token', 'string', 'UQ'], ['expiresAt', 'Date'],
    ['ipAddress', 'string'], ['userAgent', 'string']] },
  { id: 'account', name: 'Account', coll: 'account', zone: 'identity', icon: 'shield-check', col: 0, tag: 'Better Auth', fields: [
    ['_id', 'ObjectId', 'PK'], ['userId', 'ObjectId', 'FK'], ['providerId', 'string', '', '"credential"'],
    ['accountId', 'string'], ['password', 'string', '', 'scrypt hash']] },
  { id: 'user', name: 'User', coll: 'user', zone: 'identity', icon: 'user', col: 1, tag: 'Better Auth', fields: [
    ['_id', 'ObjectId', 'PK'], ['name', 'string'], ['email', 'string', 'UQ'], ['emailVerified', 'boolean'],
    ['phone', 'string'], ['role', 'enum', '', 'admin · customer'], ['status', 'enum', '', 'active · inactive'],
    ['addresses', 'Address[]'], ['deletedAt', 'Date', '', 'soft delete'], ['timestamps', 'Date']] },

  { id: 'cart', name: 'Cart', coll: 'carts', zone: 'sales', icon: 'shopping-cart', col: 2, fields: [
    ['_id', 'ObjectId', 'PK'], ['customer', 'ObjectId', 'FK UQ', 'one cart per customer'], ['timestamps', 'Date']],
    embeds: [{ id: 'cartItem', name: 'items', type: 'CartItem', card: '0..*', icon: 'package-2', fields: [
      ['product', 'ObjectId', 'FK'], ['quantity', 'number', '', '≥ 1']] }] },
  { id: 'counter', name: 'Counter', coll: 'counters', zone: 'sales', icon: 'hash', col: 2, fields: [
    ['_id', 'ObjectId', 'PK'], ['name', 'string', 'UQ', '"orderNumber"'], ['seq', 'number', '', 'atomic $inc']] },
  { id: 'order', name: 'Order', coll: 'orders', zone: 'sales', icon: 'receipt', col: 3, fields: [
    ['_id', 'ObjectId', 'PK'], ['orderNumber', 'string', 'UQ', 'ORD-000123'], ['customer', 'ObjectId', 'FK'],
    ['subtotal · discount', 'number'], ['shipping · total', 'number', '', 'total = subtotal + shipping − discount'],
    ['status', 'enum', '', 'pending → confirmed → processing → packed → shipped → delivered · cancelled · returned'],
    ['shippingAddress', 'object', '', 'street · city · state · zip · country'], ['paymentMethod', 'string'],
    ['paymentStatus', 'enum', '', 'pending · paid · refunded'], ['notes', 'string'],
    ['placedAt…returnedAt', 'Date×8', '', 'one timestamp per status']],
    embeds: [
      { id: 'orderItem', name: 'items', type: 'OrderItem', card: '1..*', icon: 'list-ordered', fields: [
        ['product', 'ObjectId', 'FK'], ['name · SKU', 'string', '', 'snapshot at purchase'],
        ['quantity · total', 'number'], ['price', 'number', '', 'list price at purchase'], ['discountPrice', 'number', '', 'price paid']] },
      { id: 'statusEntry', name: 'statusHistory', type: 'StatusEntry', card: '1..*', icon: 'rotate-ccw-clock', fields: [
        ['status · timestamp', 'string'], ['updatedBy', 'ObjectId', 'FK', 'admin or customer']] }] },

  { id: 'product', name: 'Product', coll: 'products', zone: 'catalog', icon: 'package', col: 0, row: 1, fields: [
    ['_id', 'ObjectId', 'PK'], ['name', 'string'], ['description', 'string'], ['slug', 'string', 'UQ'], ['SKU', 'string', 'UQ'],
    ['category', 'ObjectId', 'FK'], ['brand · unit', 'string'], ['price', 'number'],
    ['discountPrice', 'number', '', 'must be < price'], ['costPrice', 'number', '', 'admin only'],
    ['stockQuantity', 'number', '', '≥ 0'], ['soldCount', 'number'], ['images', 'string[]', '', 'base64 WebP'],
    ['thumbnail', 'string'], ['status', 'enum', '', 'active · inactive · deleted'], ['featured', 'boolean'],
    ['tags', 'string[]'], ['similarProducts', 'ObjectId[]', 'FK'], ['relatedProducts', 'ObjectId[]', 'FK'],
    ['replacementProduct', 'ObjectId', 'FK'], ['consumptionDays', 'number', '', 'expectedConsumptionDays: drives follow-ups'],
    ['deletedAt', 'Date', '', 'soft delete']] },
  { id: 'category', name: 'Category', coll: 'categories', zone: 'catalog', icon: 'folder-tree', col: 1, row: 1, fields: [
    ['_id', 'ObjectId', 'PK'], ['name · description', 'string'], ['slug', 'string', 'UQ'], ['image', 'string'],
    ['parent', 'ObjectId', 'FK', 'null = top level'], ['sortOrder', 'number'], ['status', 'enum', '', 'active · inactive']] },
  { id: 'review', name: 'Review', coll: 'reviews', zone: 'catalog', icon: 'star', col: 1, row: 1, fields: [
    ['_id', 'ObjectId', 'PK'], ['customer', 'ObjectId', 'FK'], ['product', 'ObjectId', 'FK'],
    ['rating', 'number', '', '1 – 5'], ['title · comment', 'string'], ['status', 'enum', '', 'pending · approved · rejected'],
    ['customer+product', 'index', 'UQ', 'one review each; buyers only (delivered order)']] },

  { id: 'agentChat', name: 'AgentChat', coll: 'agentchats', zone: 'ai', icon: 'bot', col: 3, row: 1, fields: [
    ['_id', 'ObjectId', 'PK'], ['owner', 'ObjectId', 'FK IDX', 'admin'], ['title', 'string'],
    ['messages', 'Mixed[]', '', 'DeepSeek chat format'], ['timestamps', 'Date']],
    embeds: [{ id: 'agentAction', name: 'actions', type: 'AgentAction', card: '0..*', icon: 'workflow', fields: [
      ['callId · name', 'string'], ['kind', 'enum', '', 'read · change'], ['changes', '{field,from,to}[]'],
      ['args', 'Mixed', '', 'the exact call that runs on approval'],
      ['status', 'enum', '', 'pending · running · done · error · rejected'], ['result', 'string']] }] },
  { id: 'followup', name: 'FollowUp', coll: 'followups', zone: 'care', icon: 'phone-call', col: 2, row: 1, fields: [
    ['_id', 'ObjectId', 'PK'], ['customer', 'ObjectId', 'FK'], ['order', 'ObjectId', 'FK'], ['product', 'ObjectId', 'FK'],
    ['productSnapshot', 'object'], ['purchaseDate', 'Date'], ['expectedFinishDate', 'Date', '', 'call the customer by'],
    ['daysRemaining', 'number'], ['status', 'enum', '', 'pending · contacted · snoozed'],
    ['contactedAt', 'Date'], ['snoozedUntil', 'Date']],
    embeds: [{ id: 'note', name: 'notes', type: 'Note', card: '0..*', icon: 'notebook-pen', fields: [
      ['text · createdAt', 'string']] }] },
];

// edges: [from, fromField, to, toField|null, fromEnd, toEnd, label, kind]
// ends: one · zeroOne · many (one or more) · zeroMany     kind: ref · logical · self
const R = [
  ['session', 'userId', 'user', null, 'zeroMany', 'one', 'authenticates', 'ref'],
  ['account', 'userId', 'user', null, 'zeroMany', 'one', 'signs in with', 'ref'],
  ['cart', 'customer', 'user', null, 'zeroOne', 'one', 'owns', 'ref'],
  ['cartItem', 'product', 'product', null, 'zeroMany', 'one', 'refers to', 'ref'],
  ['order', 'customer', 'user', null, 'zeroMany', 'one', 'places', 'ref'],
  ['orderItem', 'product', 'product', null, 'zeroMany', 'one', 'snapshot of', 'ref'],
  ['statusEntry', 'updatedBy', 'user', null, 'zeroMany', 'zeroOne', 'changed by', 'ref'],
  ['counter', 'seq', 'order', 'orderNumber', 'one', 'zeroMany', 'numbers', 'logical'],
  ['product', 'category', 'category', null, 'zeroMany', 'one', 'belongs to', 'ref'],
  ['category', 'parent', 'category', '_id', 'zeroMany', 'zeroOne', 'subcategory of', 'self'],
  ['product', 'similarProducts', 'product', '_id', 'zeroMany', 'zeroMany', 'similar · related', 'self'],
  ['review', 'product', 'product', null, 'zeroMany', 'one', 'rates', 'ref'],
  ['review', 'customer', 'user', null, 'zeroMany', 'one', 'writes', 'ref'],
  ['followup', 'customer', 'user', null, 'zeroMany', 'one', 'reminds', 'ref'],
  ['followup', 'order', 'order', null, 'zeroMany', 'one', 'created on delivery', 'ref'],
  ['followup', 'product', 'product', null, 'zeroMany', 'one', 'runs out', 'ref'],
  ['agentChat', 'owner', 'user', null, 'zeroMany', 'one', 'owned by', 'ref'],
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const flagBadge = (f) => ({ UQ: '<b class="bdg uq">UQ</b>', IDX: '<b class="bdg idx">IDX</b>' })[f] || '';

const rows = (fields) => fields.map(([name, type, flags = '', note]) => {
  const f = flags.split(' ').filter(Boolean);
  const lead = f.includes('PK') ? '<svg class="k pk"><use href="#i-key-round"/></svg>'
    : f.includes('FK') ? '<svg class="k fk"><use href="#i-link"/></svg>' : '<span class="k"></span>';
  return `<div class="row${f.includes('PK') ? ' pkrow' : ''}${note ? ' hasnote' : ''}" data-f="${esc(name)}"${note ? ` title="${esc(note)}"` : ''}>${lead}
    <span class="nm">${esc(name)}</span>${f.map(flagBadge).join('')}<span class="ty">${esc(type)}</span></div>`;
}).join('');

const card = (e) => {
  const z = ZONES[e.zone];
  const embeds = (e.embeds || []).map((m) => `
    <section class="embed" id="${m.id}">
      <div class="eh" title="${m.type}[] — embedded sub-documents"><svg class="k emb"><use href="#i-layers-2"/></svg><span class="nm">${m.name}</span>
        <span class="et"><svg><use href="#i-${m.icon}"/></svg></span><b class="bdg emb">${m.card}</b></div>
      ${rows(m.fields)}
    </section>`).join('');
  return `<article class="card" id="${e.id}" data-zone="${e.zone}" data-col="${e.col}" data-row="${e.row || 0}"
    style="--hue:${z.hue};--soft:${z.soft};--deep:${z.deep}">
    <header><span class="tile"><svg><use href="#i-${e.icon}"/></svg></span>
      <div><h3>${e.name}</h3><code>${esc(e.coll)}</code></div>
      ${e.tag ? `<span class="chip">${esc(e.tag)}</span>` : ''}
    </header><div class="rows">${rows(e.fields)}${embeds}</div></article>`;
};

const embedCount = E.reduce((n, e) => n + (e.embeds?.length || 0), 0);
const marker = (m, c, sw) => {
  const base = `markerWidth="22" markerHeight="18" refX="21" refY="9" orient="auto-start-reverse" markerUnits="userSpaceOnUse"`;
  const g = (d, circle) => `<g stroke="${c}" stroke-width="${sw}"><path d="${d}" fill="none"/>${circle ? `<circle cx="${circle}" cy="9" r="3.6" fill="#fff"/>` : ''}</g>`;
  return {
    one: `<marker id="${m}-one" ${base}>${g('M0 9H21M12 3v12M16 3v12')}</marker>`,
    zeroOne: `<marker id="${m}-zeroOne" ${base}>${g('M0 9H21M16 3v12', 7.5)}</marker>`,
    many: `<marker id="${m}-many" ${base}>${g('M0 9H21M9 3v12M12 9L21 2.5M12 9L21 15.5')}</marker>`,
    zeroMany: `<marker id="${m}-zeroMany" ${base}>${g('M0 9H21M12 9L21 2.5M12 9L21 15.5', 6)}</marker>`,
  };
};
const markers = Object.values(marker('line', '#8492a6', 1.5)).join('');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Aquatic Bogura — Entity Relationship Diagram</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  @page { size: A4 portrait; margin: 0; }
  :root { --ink:#0f172a; --mute:#64748b; --line:#8492a6; }
  * { box-sizing:border-box; }
  html, body { margin:0; }
  body { font-family: Inter, "SF Pro Text", "Segoe UI", system-ui, sans-serif; color:var(--ink);
    background:#f4f6fb radial-gradient(#dde3ee 1px, transparent 1px) 0 0/18px 18px;
    -webkit-print-color-adjust:exact; print-color-adjust:exact; }
  #canvas { position:relative; margin:0 auto; transform-origin:0 0; }
  /* title */
  .title { position:absolute; left:34px; top:26px; display:flex; gap:14px; align-items:center; }
  .logo { width:50px; height:50px; border-radius:14px; display:grid; place-items:center; color:#fff;
    background:linear-gradient(145deg,#38bdf8,#0369a1); box-shadow:0 8px 18px -6px #0369a199, inset 0 1px 0 #ffffff66, inset 0 -5px 10px #0c4a6e55; }
  .logo svg { width:26px; height:26px; filter:drop-shadow(0 2px 2px #0c4a6e88); }
  .title h1 { line-height:1.15; margin:0; font-size:23px; letter-spacing:-.02em; }
  .title p { margin:2px 0 0; color:var(--mute); font-size:13px; }
  .meta { display:flex; gap:6px; margin-top:7px; }
  .meta span { font-size:11.5px; padding:3px 9px; border-radius:999px; background:#fff; border:1px solid #e2e8f0; color:#334155; }
  /* zones */
  .zone { position:absolute; border-radius:22px; border:1.5px solid color-mix(in srgb, var(--hue) 28%, transparent);
    background:linear-gradient(180deg, color-mix(in srgb, var(--soft) 92%, transparent), color-mix(in srgb, var(--soft) 55%, transparent)); }
  .zone .zl { z-index:4; position:absolute; left:18px; top:-12px; padding:3px 12px 3px 9px; border-radius:999px; font-size:11px; font-weight:700;
    letter-spacing:.06em; text-transform:uppercase; color:var(--deep); background:#fff; border:1.5px solid color-mix(in srgb, var(--hue) 35%, transparent);
    display:flex; align-items:center; gap:6px; }
  .zone .zl i { width:7px; height:7px; border-radius:50%; background:var(--hue); box-shadow:0 0 0 3px color-mix(in srgb, var(--hue) 25%, transparent); }
  /* cards */
  .card { position:absolute; width:236px; background:#fff; border-radius:13px; overflow:hidden; z-index:2;
    border:1px solid #e2e8f0; box-shadow:0 1px 1px #0f172a08, 0 3px 8px -2px #0f172a12, 0 14px 28px -12px color-mix(in srgb, var(--hue) 45%, transparent); }
  .card header { display:flex; align-items:center; gap:10px; padding:9px 11px;
    background:linear-gradient(135deg, var(--soft), #fff 85%); border-bottom:1px solid #eef2f7; position:relative; }
  .card header::before { content:""; position:absolute; inset:0 0 auto 0; height:3px; background:linear-gradient(90deg, var(--hue), color-mix(in srgb, var(--hue) 30%, #fff)); }
  .tile { width:32px; height:32px; border-radius:10px; display:grid; place-items:center; color:#fff; flex:none;
    background:linear-gradient(150deg, color-mix(in srgb, var(--hue) 70%, #fff) 0%, var(--hue) 45%, var(--deep) 100%);
    box-shadow:0 5px 12px -4px color-mix(in srgb, var(--hue) 75%, transparent), inset 0 1px 0 #ffffff80, inset 0 -4px 8px color-mix(in srgb, var(--deep) 55%, transparent); }
  .tile svg { width:17px; height:17px; filter:drop-shadow(0 1.2px 1.2px color-mix(in srgb, var(--deep) 80%, #000)); }
  .card h3 { margin:0; font-size:14.5px; letter-spacing:-.01em; line-height:1.15; }
  .card code { font: 11px "JetBrains Mono", ui-monospace, monospace; color:var(--mute); }
  .chip { margin-left:auto; font-size:10px; font-weight:600; padding:2px 7px; border-radius:999px; white-space:nowrap;
    color:var(--deep); background:color-mix(in srgb, var(--hue) 12%, #fff); border:1px solid color-mix(in srgb, var(--hue) 30%, transparent); }
  .rows { padding:2px 0 3px; }
  .row { display:flex; align-items:center; gap:5px; padding:0 10px; height:20px; font-size:12px; }
  .row + .row { border-top:1px solid #f1f5f9; }
  .row.pkrow { background:linear-gradient(90deg, #fef9c3aa, transparent 70%); }
  .row.hasnote .nm { text-decoration: underline dotted #cbd5e1; text-underline-offset:3px; }
  .k { width:12px; height:12px; flex:none; }
  .k.pk { color:#ca8a04; } .k.fk { color:#2563eb; } .k.emb { color:#7c3aed; }
  .nm { font: 500 12px "JetBrains Mono", ui-monospace, monospace; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .ty { margin-left:auto; padding-left:6px; font: 11.5px "JetBrains Mono", ui-monospace, monospace; color:#7c8aa0; white-space:nowrap; }
  .bdg { font-size:9px; font-weight:700; padding:1px 4px; border-radius:4px; letter-spacing:.03em; flex:none; }
  .bdg.uq { color:#9333ea; background:#f3e8ff; } .bdg.idx { color:#0891b2; background:#cffafe; } .bdg.emb { color:#6d28d9; background:#ede9fe; }
  /* embedded sections */
  .embed { margin:4px 7px 5px; border:1.3px dashed #c4b5fd; border-radius:9px; background:linear-gradient(180deg,#faf7ff,#fff); overflow:hidden; }
  .embed .row { padding:0 8px; }
  .eh { display:flex; align-items:center; gap:6px; height:22px; padding:0 8px; background:#f3efff; border-bottom:1px solid #e9e3ff; }
  .eh .nm { color:#5b21b6; font-weight:600; }
  .et { display:flex; align-items:center; gap:3px; margin-left:auto; font: 10.5px "JetBrains Mono", ui-monospace, monospace; color:#7c3aed; }
  .et svg { width:12px; height:12px; }
  /* lines */
  svg#wires { position:absolute; inset:0; z-index:1; overflow:visible; pointer-events:none; }
  svg#labels { position:absolute; inset:0; z-index:3; overflow:visible; pointer-events:none; }
  .wire { fill:none; stroke:var(--line); stroke-width:1.5; }
  .wire.logical { stroke-dasharray:2 4.5; stroke-linecap:round; stroke-width:1.8; }
  .halo { fill:none; stroke:#f4f6fb; stroke-width:5; opacity:.9; }
  .lbl rect { fill:#fff; stroke:#dfe5ee; }
  .lbl text { font: 600 10px Inter, system-ui, sans-serif; fill:#475569; }
  /* legend */
  .legend { position:absolute; z-index:2; width:236px; background:#fff; border:1px solid #e2e8f0; border-radius:13px; padding:12px 14px;
    box-shadow:0 3px 8px -2px #0f172a12, 0 14px 28px -12px #0f172a26; font-size:11px; }
  .legend h4 { margin:0 0 6px; font-size:10.5px; letter-spacing:.08em; text-transform:uppercase; color:var(--mute); }
  .legend .li { display:flex; align-items:center; gap:8px; margin:4px 0; }
  .legend .li svg.s { width:58px; height:18px; flex:none; overflow:visible; }
  .legend hr { border:0; border-top:1px solid #eef2f7; margin:8px 0; }
  .legend .demo { margin:0; border-radius:6px; flex:none; width:58px; height:16px; }
  .foot { position:absolute; right:34px; font-size:10.5px; color:#94a3b8; }
  @media print { body { background:#fff; height:auto !important; } #canvas { margin:0; transform:none !important; zoom:var(--ps); } }
</style></head>
<body>
<svg width="0" height="0" style="position:absolute"><defs>${symbols}${markers}</defs></svg>

<div id="canvas">
  <div class="title">
    <span class="logo"><svg><use href="#i-database"/></svg></span>
    <div><h1>Aquatic Bogura<br>Entity Relationship Diagram</h1>
      <p>MongoDB data model of the shop, admin dashboard and AI assistant</p>
      <div class="meta"><span>MongoDB 7 · Mongoose</span><span>Better Auth</span><span>${E.length} collections · ${embedCount} embedded</span><span>Crow's foot notation</span><span>14 Dec 2026</span></div>
    </div>
  </div>
  <svg id="wires"></svg>
  ${E.map(card).join('\n')}
  <svg id="labels"></svg>
  <div class="legend" id="legend">
    <h4>Cardinality</h4>
    ${[['one', 'exactly one'], ['zeroOne', 'zero or one'], ['many', 'one or more'], ['zeroMany', 'zero or more']]
      .map(([m, t]) => `<div class="li"><svg class="s"><path d="M2 9H52" stroke="#8492a6" stroke-width="1.5" marker-end="url(#line-${m})"/></svg>${t}</div>`).join('')}
    <hr><h4>Notation</h4>
    <div class="li"><svg class="s"><path d="M2 9H56" stroke="#8492a6" stroke-width="1.5"/></svg>reference (ObjectId)</div>
    <div class="li"><svg class="s"><path d="M2 9H56" stroke="#8492a6" stroke-width="1.8" stroke-dasharray="2 4.5" stroke-linecap="round"/></svg>logical link, no key</div>
    <div class="li"><span class="embed demo"></span>embedded sub-document</div>
    <div class="li"><svg class="k pk"><use href="#i-key-round"/></svg>primary key &nbsp;<svg class="k fk"><use href="#i-link"/></svg>foreign key</div>
    <div class="li"><b class="bdg uq">UQ</b> unique &nbsp;<b class="bdg idx">IDX</b> indexed</div>
    <div class="li"><span style="font:500 11px 'JetBrains Mono',monospace;text-decoration:underline dotted #94a3b8;text-underline-offset:3px">field</span> has a note (hover in browser)</div>
  </div>
  <div class="foot" id="foot">Generated from aquatic_bogura-server/src/models · docs/er-diagram.build.mjs</div>
</div>

<script>
const R = ${JSON.stringify(R)};
const ZONES = ${JSON.stringify(ZONES)};
const CARD_W = 236, GAP_X = 42, GAP_Y = 30, LEFT = 54, TOP = 196, ZPAD = 20, ROW_GAP = 90, COLS = 4;

const canvas = document.getElementById('canvas');
const cards = [...document.querySelectorAll('.card')];
const colX = (c) => LEFT + c * (CARD_W + GAP_X);
const place = (row, y0) => {
  const cols = {};
  cards.filter((c) => +c.dataset.row === row).forEach((c) => (cols[c.dataset.col] ||= []).push(c));
  let bottom = y0;
  for (const [col, list] of Object.entries(cols)) {
    let y = y0;
    for (const c of list) { c.style.left = colX(+col) + 'px'; c.style.top = y + 'px'; y += c.offsetHeight + GAP_Y; }
    bottom = Math.max(bottom, y - GAP_Y);
  }
  return bottom;
};
const row0Bottom = place(0, TOP);
const row1Top = row0Bottom + ROW_GAP;
const row1Bottom = place(1, row1Top);
const legend = document.getElementById('legend');
const col3 = cards.filter((c) => c.dataset.row === '1' && c.dataset.col === '3');
legend.style.left = colX(3) + 'px';
legend.style.top = (Math.max(...col3.map((c) => c.offsetTop + c.offsetHeight)) + 44) + 'px';
const W = colX(COLS) - GAP_X + LEFT;
// A4 portrait is 210 × 297 mm: keep that shape; spare height goes between the two bands
const contentH = Math.max(row1Bottom, legend.offsetTop + legend.offsetHeight) + 56;
const H = Math.max(contentH, Math.round(W * 297 / 210));
const spare = H - contentH;
for (const el of [...cards.filter((c) => c.dataset.row === '1'), legend]) el.style.top = (el.offsetTop + spare * 0.75) + 'px';
canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
// A4 landscape at 96 dpi = 1122.5 × 793.7 px
canvas.style.setProperty('--ps', Math.min(793.7 / W, 1122.5 / H));
document.getElementById('foot').style.top = (H - 30) + 'px';

// absolute box of any element inside the canvas
const cr = () => canvas.getBoundingClientRect();
const box = (el) => { const r = el.getBoundingClientRect(), c = cr(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; };
const node = (id) => document.getElementById(id);
const outer = (id) => node(id).closest('.card');
const fieldY = (id, f) => { const b = box(node(id).querySelector('[data-f="' + f + '"]')); return b.y + b.h / 2; };

// zones
for (const [key, z] of Object.entries(ZONES)) {
  const bs = cards.filter((c) => c.dataset.zone === key).map(box);
  const x1 = Math.min(...bs.map((b) => b.x)) - ZPAD, y1 = Math.min(...bs.map((b) => b.y)) - ZPAD - 6;
  const x2 = Math.max(...bs.map((b) => b.x + b.w)) + ZPAD, y2 = Math.max(...bs.map((b) => b.y + b.h)) + ZPAD;
  const d = document.createElement('div');
  d.className = 'zone';
  d.style.cssText = 'left:' + x1 + 'px;top:' + y1 + 'px;width:' + (x2 - x1) + 'px;height:' + (y2 - y1) + 'px;--hue:' + z.hue + ';--soft:' + z.soft + ';--deep:' + z.deep;
  const tag = document.createElement('span'); tag.className = 'zl';
  tag.append(document.createElement('i'), z.name);
  d.append(tag);
  canvas.prepend(d);
}

// wires
const NS = 'http://www.w3.org/2000/svg';
const wires = document.getElementById('wires'), labels = document.getElementById('labels');
[wires, labels].forEach((s) => { s.setAttribute('width', W); s.setAttribute('height', H); });
const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent.appendChild(n); return n; };

function sides(a, b) {
  if (a.dataset.row !== b.dataset.row) return +a.dataset.row > +b.dataset.row ? ['t', 'b'] : ['b', 't'];
  const A = box(a), B = box(b);
  if (B.x >= A.x + A.w) return ['r', 'l'];
  if (B.x + B.w <= A.x) return ['l', 'r'];
  return B.y > A.y ? ['b', 't'] : ['t', 'b'];
}
const DIR = { r: [1, 0], l: [-1, 0], t: [0, -1], b: [0, 1] };

const plans = R.filter((r) => r[7] !== 'self').map(([from, ff, to, tf, fe, te, label, kind]) => {
  const [sa, sb] = sides(outer(from), outer(to));
  return { from, ff, to, tf, fe, te, label, kind, sa, sb };
});
// parent ends spread along the parent's side, ordered by where each line comes from
const slots = {};
plans.forEach((p) => { if (!p.tf) (slots[p.to + p.sb] ||= []).push(p); });
for (const list of Object.values(slots)) {
  const vertical = list[0].sb === 'l' || list[0].sb === 'r';
  list.sort((p, q) => vertical ? fieldY(p.from, p.ff) - fieldY(q.from, q.ff) : box(outer(p.from)).x - box(outer(q.from)).x);
  list.forEach((p, i) => { p.slot = (i + 1) / (list.length + 1); });
}
function point(id, side, f, slot) {
  const b = box(outer(id));
  if (side === 'l' || side === 'r') return [side === 'r' ? b.x + b.w : b.x, f ? fieldY(id, f) : b.y + 50 + (b.h - 70) * slot];
  return [f ? b.x + b.w / 2 : b.x + 34 + (b.w - 68) * slot, side === 'b' ? b.y + b.h : b.y];
}

const placed = [];
const blockers = () => [...cards.map(box), box(legend)];
function draw(d, kind, fe, te, label, mid) {
  el('path', { d, class: 'halo' }, wires);
  const p = el('path', { d, class: 'wire ' + (kind === 'logical' ? 'logical' : ''), 'marker-start': 'url(#line-' + fe + ')', 'marker-end': 'url(#line-' + te + ')' }, wires);
  const g = el('g', { class: 'lbl' }, labels);
  const t = el('text', { 'text-anchor': 'middle' }, g); t.textContent = label;
  const w = t.getComputedTextLength() + 14, h = 16, len = p.getTotalLength(), bl = blockers();
  const hits = (x, y) => [...placed, ...bl].some((r) => x - w / 2 < r.x + r.w + 3 && x + w / 2 > r.x - 3 && y - h / 2 < r.y + r.h + 3 && y + h / 2 > r.y - 3);
  let pt = mid;
  if (!pt) {
    const tries = Array.from({ length: 37 }, (_, i) => 0.05 + i * 0.025).sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5));
    for (const f of tries) { const q = p.getPointAtLength(len * f); if (!hits(q.x, q.y)) { pt = q; break; } }
    if (!pt) { // nowhere free: take the spot that covers the least
      const cover = (x, y) => [...placed, ...bl].reduce((sum, r) => sum + Math.max(0, Math.min(x + w / 2, r.x + r.w) - Math.max(x - w / 2, r.x)) * Math.max(0, Math.min(y + h / 2, r.y + r.h) - Math.max(y - h / 2, r.y)), 0);
      pt = tries.map((f) => p.getPointAtLength(len * f)).reduce((best, q) => (cover(q.x, q.y) < cover(best.x, best.y) ? q : best));
    }
  }
  placed.push(pt.vertical ? { x: pt.x - h / 2, y: pt.y - w / 2, w: h, h: w } : { x: pt.x - w / 2, y: pt.y - h / 2, w, h });
  t.setAttribute('x', pt.x); t.setAttribute('y', pt.y + 3.4);
  g.insertBefore(el('rect', { x: pt.x - w / 2, y: pt.y - h / 2, width: w, height: h, rx: 8 }, g), t);
  if (pt.vertical) g.setAttribute('transform', 'rotate(-90 ' + pt.x + ' ' + pt.y + ')');
}

for (const p of plans) {
  const a = point(p.from, p.sa, p.ff, 0.5), b = point(p.to, p.sb, p.tf, p.slot ?? 0.5);
  const da = DIR[p.sa], db = DIR[p.sb], L = 22;
  const k = Math.max(50, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6);
  const a2 = [a[0] + da[0] * L, a[1] + da[1] * L], b2 = [b[0] + db[0] * L, b[1] + db[1] * L];
  draw('M' + a + ' L' + a2 + ' C' + [a2[0] + da[0] * k, a2[1] + da[1] * k] + ' ' + [b2[0] + db[0] * k, b2[1] + db[1] * k] + ' ' + b2 + ' L' + b, p.kind, p.fe, p.te, p.label);
}
// self references: loops on the card's right edge
for (const [id, ff, , tf, fe, te, label] of R.filter((r) => r[7] === 'self')) {
  const left = id === 'product', s = left ? -1 : 1;
  const b = box(outer(id)), x = left ? b.x : b.x + b.w, y1 = fieldY(id, ff), y2 = fieldY(id, tf), out = 34;
  draw('M' + x + ',' + y1 + ' L' + (x + s * 16) + ',' + y1 + ' C' + (x + s * out) + ',' + y1 + ' ' + (x + s * out) + ',' + y2 + ' ' + (x + s * 16) + ',' + y2 + ' L' + x + ',' + y2,
    'ref', fe, te, label, { x: x + s * out, y: (y1 + y2) / 2, vertical: true });
}

// screen: shrink to fit the window width; print: fill the A4 page
const fit = () => { const s = Math.min(1, innerWidth / W); canvas.style.transform = 'scale(' + s + ')'; document.body.style.height = H * s + 'px'; };
if (!matchMedia('print').matches && !location.hash.includes('raw')) { fit(); addEventListener('resize', fit); }
document.body.dataset.ready = '1'; document.body.dataset.w = W; document.body.dataset.h = H;
</script>
</body></html>`;

writeFileSync(OUT, html);
console.log('wrote', OUT, (html.length / 1024).toFixed(0) + ' KB');
