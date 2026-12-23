// Fills the database with a large set of fake shop data for demos:
// products (each with a picture), customers, a year of orders, reviews,
// follow-ups and carts. Run `npm run seed` first (it makes the admin).
//
//   node src/seed-fake.js           refuses if the database already has orders
//   node src/seed-fake.js --reset   deletes shop data and fake customers first
//
// Product photos: set PIXABAY_KEY (free key from pixabay.com/api/docs) to download
// the real photos listed in seed-data/photos.json. Without it, or if a download
// fails, a product gets a drawn icon picture instead.
//
// The same random seed is used every run, so the data is the same each time.
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import sharp from 'sharp';
import env from './config/env.js';
import { initAuth, getAuth } from './lib/auth.js';
import User from './models/User.js';
import Category from './models/Category.js';
import Product from './models/Product.js';
import Order from './models/Order.js';
import Review from './models/Review.js';
import FollowUp from './models/FollowUp.js';
import Cart from './models/Cart.js';

const ICONS = JSON.parse(readFileSync(new URL('./seed-data/icons.json', import.meta.url)));
const PHOTOS = JSON.parse(readFileSync(new URL('./seed-data/photos.json', import.meta.url)));
const FAKE_EMAIL = /@example\.com$/;
const DAY = 86400000;
const NOW = Date.now();
const STOCK_HELD = ['confirmed', 'processing', 'packed', 'shipped', 'delivered'];
const FLOW = ['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered'];
const STAMP = { pending: 'placedAt', confirmed: 'confirmedAt', processing: 'processingAt', packed: 'packedAt', shipped: 'shippedAt', delivered: 'deliveredAt', cancelled: 'cancelledAt', returned: 'returnedAt' };

// --- seeded random (mulberry32) ---
let seed = 20261223;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;
const round10 = (n) => Math.max(10, Math.round(n / 10) * 10);
const weighted = (pairs) => {
  let r = rand() * pairs.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of pairs) if ((r -= w) < 0) return v;
  return pairs[0][0];
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// --- catalog ---
// items: [name, unit, [minPrice, maxPrice]]; days = expectedConsumptionDays for consumables
const CATALOG = [
  { name: 'Fish Food', slug: 'fish-food', icon: 'fish-symbol', color: ['#f97316', '#c2410c'], days: [30, 45, 60],
    brands: ['Tetra', 'Hikari', 'Sera', 'Ocean Nutrition', 'Optimum', 'Taiyo', 'Okiko'],
    items: [['Tropical Flakes 100g', 'can', [250, 650]], ['Goldfish Pellets 250g', 'bag', [300, 800]], ['Cichlid Gold Sticks', 'can', [450, 1200]], ['Betta Bites 20g', 'bottle', [180, 420]], ['Spirulina Wafers', 'pack', [380, 900]], ['Freeze-Dried Bloodworms', 'bottle', [350, 850]], ['Koi Growth Food 1kg', 'kg', [900, 2200]], ['Shrimp Pellets 50g', 'bottle', [220, 520]], ['Arowana Sticks 500g', 'pack', [800, 1900]], ['Micro Granules Fry Food', 'bottle', [200, 480]], ['Algae Rounds 100g', 'can', [320, 700]], ['Brine Shrimp Eggs 50g', 'can', [650, 1500]]] },
  { name: 'Aquarium Filters', slug: 'aquarium-filters', icon: 'funnel', color: ['#0ea5e9', '#0369a1'],
    brands: ['SunSun', 'Eheim', 'Fluval', 'AquaClear', 'Sobo', 'RS Electrical'],
    items: [['Hang-On-Back Filter 300L/h', 'piece', [1200, 3200]], ['Canister Filter 1000L/h', 'piece', [4500, 12000]], ['Sponge Filter Double', 'piece', [180, 450]], ['Internal Power Filter', 'piece', [650, 1800]], ['Filter Media Bio Balls', 'bag', [250, 600]], ['Ceramic Rings 1kg', 'kg', [450, 1100]], ['Filter Sponge Pack', 'pack', [150, 380]], ['Activated Carbon 500g', 'pack', [280, 650]], ['Top Filter Box', 'piece', [900, 2400]], ['UV Sterilizer 9W', 'piece', [1800, 4200]]] },
  { name: 'Water Conditioners', slug: 'water-conditioners', icon: 'droplets', color: ['#06b6d4', '#0e7490'], days: [60, 90],
    brands: ['Seachem', 'API', 'Tetra', 'Sera', 'Fluval'],
    items: [['Dechlorinator 250ml', 'bottle', [350, 850]], ['Stress Coat 500ml', 'bottle', [550, 1300]], ['Quick Start Bacteria', 'bottle', [450, 1100]], ['pH Down 250ml', 'bottle', [300, 700]], ['pH Up 250ml', 'bottle', [300, 700]], ['Aquarium Salt 1kg', 'kg', [180, 420]], ['Ammonia Remover', 'bottle', [400, 950]], ['Water Clarifier 100ml', 'bottle', [280, 600]], ['Prime 100ml', 'bottle', [500, 1100]], ['Black Water Extract', 'bottle', [350, 800]]] },
  { name: 'Fish Vitamins', slug: 'fish-vitamins', icon: 'pill', color: ['#22c55e', '#15803d'], days: [45, 60],
    brands: ['Sera', 'Seachem', 'Tetra', 'JBL', 'Vitalis'],
    items: [['Multivitamin Drops 50ml', 'bottle', [300, 700]], ['Garlic Guard 100ml', 'bottle', [450, 950]], ['Color Enhancer Tabs', 'pack', [250, 600]], ['Immune Booster', 'bottle', [380, 850]], ['Calcium Supplement', 'bottle', [320, 720]], ['Vitamin C Liquid', 'bottle', [280, 650]], ['Breeding Conditioner', 'bottle', [400, 900]], ['Fish Tonic 250ml', 'bottle', [260, 600]]] },
  { name: 'Tanks & Aquariums', slug: 'tanks-aquariums', icon: 'box', color: ['#3b82f6', '#1d4ed8'],
    brands: ['Aqua Bogura', 'Boyu', 'Dophin', 'Jebo', 'Atman'],
    items: [['Nano Tank 20L', 'piece', [1800, 3500]], ['Starter Kit 45L', 'set', [3500, 6500]], ['Rimless Tank 60cm', 'piece', [5500, 9500]], ['Curved Glass Tank 90L', 'piece', [7500, 14000]], ['Betta Cube 5L', 'piece', [650, 1400]], ['Cabinet Aquarium 4ft', 'set', [22000, 45000]], ['Bowl Aquarium 10L', 'piece', [450, 1200]], ['Turtle Tank 40L', 'piece', [2500, 5000]], ['Breeding Box', 'piece', [250, 650]]] },
  { name: 'Decorations', slug: 'decorations', icon: 'castle', color: ['#a855f7', '#7e22ce'],
    brands: ['Aqua Bogura', 'Penn-Plax', 'Marina', 'Resun'],
    items: [['Castle Ornament', 'piece', [450, 1500]], ['Driftwood Medium', 'piece', [550, 1800]], ['Dragon Stone 2kg', 'kg', [700, 1800]], ['Aquarium Gravel 5kg', 'bag', [350, 900]], ['White Sand 5kg', 'bag', [400, 950]], ['Artificial Plant Set', 'set', [300, 850]], ['Coconut Cave', 'piece', [150, 380]], ['Background Poster 60cm', 'piece', [200, 500]], ['Shipwreck Ornament', 'piece', [650, 1700]], ['Air Stone Bubble Wall', 'piece', [250, 600]], ['Seiryu Stone 3kg', 'kg', [900, 2200]]] },
  { name: 'Accessories', slug: 'accessories', icon: 'wrench', color: ['#64748b', '#334155'],
    brands: ['Sobo', 'Hailea', 'RS Electrical', 'Boyu', 'Eheim', 'Chihiros'],
    items: [['Air Pump Double Outlet', 'piece', [450, 1200]], ['Aquarium Heater 100W', 'piece', [600, 1500]], ['LED Light 60cm', 'piece', [1500, 4200]], ['Digital Thermometer', 'piece', [180, 450]], ['Fish Net 4 inch', 'piece', [60, 160]], ['Gravel Cleaner Siphon', 'piece', [250, 650]], ['Algae Scraper Magnet', 'piece', [300, 800]], ['Air Tubing 5m', 'pack', [80, 200]], ['Check Valve Pack', 'pack', [60, 150]], ['Auto Fish Feeder', 'piece', [900, 2200]], ['CO2 Diffuser', 'piece', [350, 900]], ['Water Test Kit', 'set', [1200, 3200]]] },
  { name: 'Live Fish', slug: 'live-fish', icon: 'fish', color: ['#ec4899', '#be185d'],
    brands: ['Bogura Fish Farm', 'Local Breeder', 'Imported'],
    items: [['Halfmoon Betta Male', 'piece', [350, 1200]], ['Neon Tetra (10 pcs)', 'pack', [400, 700]], ['Guppy Pair', 'set', [120, 350]], ['Goldfish Oranda', 'piece', [250, 900]], ['Angelfish Pair', 'set', [400, 1100]], ['Flowerhorn Juvenile', 'piece', [800, 3500]], ['Platy (5 pcs)', 'pack', [200, 450]], ['Corydoras (3 pcs)', 'pack', [350, 750]], ['Molly Black', 'piece', [60, 150]], ['Oscar Tiger', 'piece', [450, 1200]]] },
  { name: 'Aquatic Plants', slug: 'aquatic-plants', icon: 'sprout', color: ['#10b981', '#047857'],
    brands: ['Bogura Plant Farm', 'Tropica', 'Dennerle'],
    items: [['Java Fern', 'piece', [150, 400]], ['Anubias Nana', 'piece', [180, 450]], ['Amazon Sword', 'piece', [120, 350]], ['Java Moss Portion', 'pack', [100, 250]], ['Cryptocoryne Wendtii', 'piece', [150, 380]], ['Water Wisteria', 'pack', [90, 220]], ['Plant Fertilizer 250ml', 'bottle', [350, 850]], ['Root Tabs (10 pcs)', 'pack', [250, 550]], ['Aqua Soil 3L', 'bag', [900, 1800]]] },
];

const FIRST = ['Rahim', 'Karim', 'Sakib', 'Tamim', 'Nusrat', 'Farzana', 'Sumaiya', 'Arif', 'Hasan', 'Mehedi', 'Tanvir', 'Rakib', 'Sadia', 'Jannat', 'Mim', 'Rifat', 'Imran', 'Shuvo', 'Nadia', 'Tania', 'Fahim', 'Ashik', 'Sohel', 'Rubel', 'Shanta', 'Lima', 'Riya', 'Asif', 'Habib', 'Monir'];
const LAST = ['Ahmed', 'Hossain', 'Islam', 'Rahman', 'Khan', 'Chowdhury', 'Sarker', 'Akter', 'Uddin', 'Mia', 'Biswas', 'Talukder', 'Sheikh', 'Molla', 'Pramanik'];
const AREAS = [['Satmatha', 'Bogura'], ['Sherpur', 'Bogura'], ['Kahaloo', 'Bogura'], ['Shibganj', 'Bogura'], ['Dhunat', 'Bogura'], ['Malotinagar', 'Bogura'], ['Jaleshwaritola', 'Bogura'], ['Mirpur 10', 'Dhaka'], ['Dhanmondi', 'Dhaka'], ['Uttara', 'Dhaka'], ['Shaheb Bazar', 'Rajshahi'], ['Gaibandha Sadar', 'Gaibandha'], ['Joypurhat Sadar', 'Joypurhat'], ['Sirajganj Sadar', 'Sirajganj']];
const NOTES = ['Please call before delivery', 'Deliver after 5pm', 'Gift wrap please', 'Handle with care, glass', 'Leave at the shop counter', ''];
const REVIEW = {
  5: [['Excellent quality', 'My fish love it. Will buy again.'], ['Highly recommended', 'Fast delivery and well packed.'], ['Best in Bogura', 'Original product, good price.'], ['Perfect', 'Works exactly as described.']],
  4: [['Very good', 'Good product, delivery took a day longer.'], ['Happy with it', 'Does the job well. Price could be lower.'], ['Nice', 'Fish are active and healthy since I started using it.']],
  3: [['Okay', 'Average. Does what it says.'], ['Not bad', 'Packaging could be better.']],
  2: [['Disappointed', 'Expected better quality for the price.'], ['Below average', 'Box was damaged on arrival.']],
  1: [['Bad', 'Did not work for my tank.'], ['Not recommended', 'Product was different from the picture.']],
};

// --- product pictures: a Lucide icon on a gradient, rendered to WebP ---
const svgFor = (icon, [c1, c2], variant) => {
  const shapes = ICONS[icon].map(([tag, attrs]) =>
    `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  const bubbles = [0, 1, 2, 3, 4].map((i) =>
    `<circle cx="${60 + ((i * 157 + variant * 89) % 680)}" cy="${80 + ((i * 211 + variant * 53) % 640)}" r="${10 + ((i + variant) % 4) * 8}" fill="#fff" fill-opacity="0.12"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
    <rect width="800" height="800" fill="url(#g)"/>${bubbles}
    <circle cx="400" cy="400" r="250" fill="#fff" fill-opacity="0.15"/>
    <g transform="translate(160 160) scale(20)" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${shapes}</g>
  </svg>`;
};
const webp = async (input, width, quality) =>
  `data:image/webp;base64,${(await sharp(input).resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer()).toString('base64')}`;

// Real photo from Pixabay by its id; null when there is no key or it fails.
const photo = async (item) => {
  const key = process.env.PIXABAY_KEY;
  if (!key || !PHOTOS[item]) return null;
  try {
    const res = await fetch(`https://pixabay.com/api/?key=${key}&id=${PHOTOS[item]}`);
    const url = (await res.json()).hits?.[0]?.largeImageURL;
    if (!url) return null;
    const img = await fetch(url);
    return img.ok ? Buffer.from(await img.arrayBuffer()) : null;
  } catch {
    return null;
  }
};

// --- steps ---
const reset = async () => {
  const fake = await User.find({ email: FAKE_EMAIL }, '_id').lean();
  const ids = fake.map((u) => u._id);
  const db = mongoose.connection.db;
  await Promise.all([
    Product.collection.deleteMany({}), Order.collection.deleteMany({}), Review.collection.deleteMany({}),
    FollowUp.collection.deleteMany({}), Cart.collection.deleteMany({}),
    db.collection('counters').deleteMany({ name: 'orderNumber' }),
    db.collection('account').deleteMany({ userId: { $in: ids } }),
    db.collection('session').deleteMany({ userId: { $in: ids } }),
    User.collection.deleteMany({ _id: { $in: ids } }),
  ]);
  console.log(`Reset: removed shop data and ${ids.length} fake customers`);
};

const seedCategories = async () => {
  const cats = {};
  for (const [i, c] of CATALOG.entries()) {
    cats[c.slug] = await Category.findOneAndUpdate(
      { slug: c.slug },
      { $setOnInsert: { name: c.name, slug: c.slug, sortOrder: i + 1, status: 'active' } },
      { upsert: true, new: true }
    );
  }
  return cats;
};

const seedProducts = async (cats) => {
  const docs = [];
  let sku = 1000;
  for (const c of CATALOG) {
    for (const [v, [item, unit, [lo, hi]]] of c.items.entries()) {
      const brand = pick(c.brands);
      const name = `${brand} ${item}`;
      const price = round10(lo + rand() * (hi - lo));
      const discountPrice = chance(0.3) ? round10(price * (0.8 + rand() * 0.1)) : undefined;
      const status = weighted([['active', 92], ['inactive', 5], ['deleted', 3]]);
      const stockQuantity = weighted([[0, 8], [int(1, 10), 12], [int(11, 120), 80]]);
      const pic = (await photo(item)) || Buffer.from(svgFor(c.icon, c.color, v));
      const createdAt = new Date(NOW - int(200, 420) * DAY);
      docs.push({
        _id: new mongoose.Types.ObjectId(),
        name, slug: `${slug(name)}-${sku}`, SKU: `AB-${c.slug.slice(0, 3).toUpperCase()}-${sku++}`,
        description: `${name} from ${brand}. ${pick(['Trusted by fish keepers across Bangladesh.', 'Imported and stored in a cool, dry place.', 'Suitable for freshwater aquariums.', 'Great value for home and shop tanks.'])}`,
        category: cats[c.slug]._id, brand, price,
        ...(discountPrice && discountPrice < price ? { discountPrice } : {}),
        costPrice: round10(price * (0.55 + rand() * 0.2)),
        soldCount: 0, stockQuantity, unit,
        images: [await webp(pic, 1000, 75)], thumbnail: await webp(pic, 300, 70),
        status, featured: status === 'active' && chance(0.15),
        tags: [c.slug.split('-')[0], slug(brand), unit],
        similarProducts: [], relatedProducts: [], replacementProduct: null,
        expectedConsumptionDays: c.days ? pick(c.days) : null,
        deletedAt: status === 'deleted' ? new Date(NOW - int(1, 30) * DAY) : null,
        createdAt, updatedAt: createdAt,
      });
    }
  }
  // similar products: 3 others from the same category
  for (const p of docs) {
    const same = docs.filter((o) => o !== p && o.category.equals(p.category));
    p.similarProducts = same.sort(() => rand() - 0.5).slice(0, 3).map((o) => o._id);
  }
  await Product.collection.insertMany(docs);
  console.log(`${docs.length} products (each with a picture${process.env.PIXABAY_KEY ? ', real photos' : ', icon pictures'})`);
  return docs;
};

const seedCustomers = async (count) => {
  const auth = getAuth();
  const make = async (name, email, password) => {
    let user = await User.findOne({ email });
    if (!user) {
      await auth.api.signUpEmail({ body: { name, email, password } });
      user = await User.findOne({ email });
    }
    const [street, city] = pick(AREAS);
    const createdAt = new Date(NOW - int(30, 400) * DAY);
    await User.collection.updateOne({ _id: user._id }, { $set: {
      role: 'customer', status: chance(0.95) ? 'active' : 'inactive',
      phone: `01${pick([3, 5, 6, 7, 8, 9])}${String(int(10000000, 99999999))}`,
      addresses: [{ label: 'Home', street: `House ${int(1, 120)}, ${street}`, city, state: city, zip: String(int(5800, 5899)), country: 'Bangladesh', isDefault: true }],
      createdAt,
    } });
    return User.findById(user._id).lean();
  };
  const users = [await make('Demo Customer', 'customer@aquaticbogura.com', 'customer123')];
  await User.collection.updateOne({ _id: users[0]._id }, { $set: { status: 'active' } });
  users[0].status = 'active';
  for (let i = 1; i < count; i++) {
    const first = pick(FIRST), last = pick(LAST);
    users.push(await make(`${first} ${last}`, `${first}.${last}${i}@example.com`.toLowerCase(), 'customer123'));
  }
  console.log(`${users.length} customers (password: customer123)`);
  return users;
};

const seedOrders = async (products, customers, admin, count) => {
  const sellable = products.filter((p) => p.status !== 'deleted');
  const buyers = customers.filter((u) => u.status === 'active');
  const orders = [];
  for (let i = 0; i < count; i++) {
    // more orders in recent months
    const ageDays = Math.floor(Math.pow(rand(), 1.6) * 365);
    const placed = new Date(NOW - ageDays * DAY - int(0, 12) * 3600000);
    const customer = i < 6 ? customers[0] : pick(buyers);
    const chosen = [...sellable].sort(() => rand() - 0.5).slice(0, weighted([[1, 45], [2, 30], [3, 17], [4, 8]]));
    const items = chosen.map((p) => {
      const quantity = weighted([[1, 60], [2, 28], [3, 12]]);
      const unitPrice = p.discountPrice ?? p.price;
      return { product: p._id, name: p.name, SKU: p.SKU, quantity, price: p.price, ...(p.discountPrice ? { discountPrice: p.discountPrice } : {}), total: unitPrice * quantity };
    });
    const subtotal = items.reduce((s, it) => s + it.total, 0);
    const addr = customer.addresses?.[0] || {};
    const shipping = addr.city === 'Bogura' ? 60 : 120;
    const discount = chance(0.1) ? round10(subtotal * 0.05) : 0;

    // final status by age: old orders are mostly done
    const final = ageDays > 10
      ? weighted([['delivered', 84], ['cancelled', 10], ['returned', 6]])
      : weighted([['pending', 20], ['confirmed', 15], ['processing', 15], ['packed', 10], ['shipped', 15], ['delivered', 20], ['cancelled', 5]]);
    const path = final === 'cancelled' ? FLOW.slice(0, int(1, 3)).concat('cancelled')
      : final === 'returned' ? FLOW.concat('returned')
      : FLOW.slice(0, FLOW.indexOf(final) + 1);

    const history = [];
    const stamps = {};
    let t = placed.getTime();
    for (const [k, status] of path.entries()) {
      if (k > 0) t = Math.min(t + int(2, 40) * 3600000, NOW - 60000);
      history.push({ status, timestamp: new Date(t), updatedBy: k === 0 || (status === 'cancelled' && chance(0.5)) ? customer._id : admin._id });
      stamps[STAMP[status]] = new Date(t);
    }
    const paymentMethod = weighted([['cash', 55], ['bkash', 25], ['nagad', 15], ['bank', 5]]);
    orders.push({
      customer: customer._id, items, subtotal, discount, shipping, total: subtotal - discount + shipping,
      status: final, statusHistory: history,
      shippingAddress: { street: addr.street, city: addr.city, state: addr.state, zip: addr.zip, country: 'Bangladesh' },
      paymentMethod,
      paymentStatus: final === 'returned' ? 'refunded' : final === 'delivered' || (paymentMethod !== 'cash' && final !== 'pending' && final !== 'cancelled') ? 'paid' : 'pending',
      notes: pick(NOTES) || undefined,
      ...stamps, createdAt: placed, updatedAt: new Date(t),
    });
  }
  orders.sort((a, b) => a.createdAt - b.createdAt);
  orders.forEach((o, i) => { o._id = new mongoose.Types.ObjectId(); o.orderNumber = `ORD-${String(i + 1).padStart(6, '0')}`; });
  await Order.collection.insertMany(orders);
  await mongoose.connection.db.collection('counters').updateOne({ name: 'orderNumber' }, { $set: { seq: orders.length } }, { upsert: true });

  // soldCount = units in orders that hold stock (same rule as order.service)
  const sold = {};
  for (const o of orders) if (STOCK_HELD.includes(o.status)) for (const it of o.items) sold[it.product] = (sold[it.product] || 0) + it.quantity;
  await Product.collection.bulkWrite(Object.entries(sold).map(([id, n]) => ({ updateOne: { filter: { _id: new mongoose.Types.ObjectId(id) }, update: { $set: { soldCount: n } } } })));
  console.log(`${orders.length} orders over the last year`);
  return orders;
};

const seedReviews = async (orders) => {
  const seen = new Set();
  const docs = [];
  for (const o of orders) {
    if (o.status !== 'delivered') continue;
    for (const it of o.items) {
      const key = `${o.customer}-${it.product}`;
      if (seen.has(key) || !chance(0.35)) continue;
      seen.add(key);
      const rating = weighted([[5, 45], [4, 30], [3, 13], [2, 7], [1, 5]]);
      const [title, comment] = pick(REVIEW[rating]);
      const at = new Date(Math.min(o.deliveredAt.getTime() + int(1, 10) * DAY, NOW - 3600000));
      docs.push({ customer: o.customer, product: it.product, rating, title, comment, status: weighted([['approved', 85], ['pending', 10], ['rejected', 5]]), createdAt: at, updatedAt: at });
    }
  }
  if (docs.length) await Review.collection.insertMany(docs);
  console.log(`${docs.length} reviews (buyers only)`);
};

const seedFollowUps = async (orders, products) => {
  const byId = Object.fromEntries(products.map((p) => [p._id, p]));
  const docs = [];
  for (const o of orders) {
    if (o.status !== 'delivered') continue;
    for (const it of o.items) {
      const p = byId[it.product];
      if (!p?.expectedConsumptionDays) continue;
      const wait = Math.max(1, p.expectedConsumptionDays - env.reminderOffsetDays);
      const finish = new Date(o.deliveredAt.getTime() + wait * DAY);
      const overdueDays = (NOW - finish.getTime()) / DAY;
      const status = overdueDays > 14 ? weighted([['contacted', 80], ['snoozed', 5], ['pending', 15]])
        : overdueDays > 0 ? weighted([['pending', 70], ['contacted', 20], ['snoozed', 10]]) : 'pending';
      const contactedAt = status === 'contacted' ? new Date(Math.min(finish.getTime() + int(0, 5) * DAY, NOW - 3600000)) : undefined;
      docs.push({
        customer: o.customer, order: o._id, product: p._id,
        productSnapshot: { name: p.name, quantity: it.quantity, expectedConsumptionDays: p.expectedConsumptionDays, reminderOffset: env.reminderOffsetDays },
        purchaseDate: o.deliveredAt, expectedFinishDate: finish,
        daysRemaining: Math.ceil((finish.getTime() - NOW) / DAY), status,
        notes: contactedAt ? [{ text: pick(['Called, will order next week', 'Customer reordered', 'No answer, sent SMS', 'Still has some left']), createdAt: contactedAt }] : [],
        ...(contactedAt ? { contactedAt } : {}),
        ...(status === 'snoozed' ? { snoozedUntil: new Date(NOW + int(2, 10) * DAY) } : {}),
        createdAt: o.deliveredAt, updatedAt: contactedAt || o.deliveredAt,
      });
    }
  }
  if (docs.length) await FollowUp.collection.insertMany(docs);
  console.log(`${docs.length} follow-ups`);
};

const seedCarts = async (customers, products) => {
  const inStock = products.filter((p) => p.status === 'active' && p.stockQuantity > 0);
  const docs = customers.filter(() => chance(0.3)).map((c) => {
    const at = new Date(NOW - int(0, 20) * DAY);
    return { customer: c._id, items: [...inStock].sort(() => rand() - 0.5).slice(0, int(1, 3)).map((p) => ({ product: p._id, quantity: int(1, 2) })), createdAt: at, updatedAt: at };
  });
  if (docs.length) await Cart.collection.insertMany(docs);
  console.log(`${docs.length} carts`);
};

const main = async () => {
  await mongoose.connect(env.mongoUri);
  initAuth();
  console.log(`Database: ${mongoose.connection.name}`);

  const admin = await User.findOne({ role: 'admin' }).lean();
  if (!admin) throw new Error('No admin user. Run `npm run seed` first.');
  if (process.argv.includes('--reset')) await reset();
  else if (await Order.estimatedDocumentCount()) throw new Error('Database already has orders. Use --reset to replace the shop data.');

  const cats = await seedCategories();
  const products = await seedProducts(cats);
  const customers = await seedCustomers(80);
  const orders = await seedOrders(products, customers, admin, 600);
  await seedReviews(orders);
  await seedFollowUps(orders, products);
  await seedCarts(customers, products);
  console.log('\nFake data ready. Admin: admin@aquaticbogura.com / admin123, customer: customer@aquaticbogura.com / customer123');
};

main().then(() => process.exit(0), (err) => { console.error('Seed error:', err.message); process.exit(1); });
