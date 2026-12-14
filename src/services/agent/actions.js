/**
 * Named actions the AI assistant can call. Each one maps to a real admin REST
 * route, so the route's own auth, validation and business rules all apply.
 *
 * kind 'read'   -> runs at once
 * kind 'change' -> waits for the admin to approve
 *
 * path params (":id") are filled from args; for GET the other args become the
 * query string, otherwise the JSON body. `before` is a GET path used to show
 * the target's name and old -> new values on the approval card.
 */
const crypto = require('crypto');

const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const num = (description, extra = {}) => ({ type: 'number', description, ...extra });
const int = (description, extra = {}) => ({ type: 'integer', description, ...extra });
const bool = (description) => ({ type: 'boolean', description });
const id = (what) => str(`${what} id (24-char hex). Look it up first if you only know the name.`);
const ids = (what) => ({ type: 'array', items: id(what), description: `${what} ids` });
const dateStr = (what) => str(`${what} date, YYYY-MM-DD`);

const UNITS = ['piece', 'kg', 'g', 'l', 'ml', 'pack', 'set', 'bag', 'bottle', 'can'];
const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled', 'returned'];

const productFields = {
  name: str('Product name'),
  SKU: str('Unique stock keeping unit code'),
  description: str('Description'),
  category: id('Category'),
  brand: str('Brand'),
  price: num('Price in BDT', { minimum: 0 }),
  discountPrice: num('Sale price in BDT, must be below price. null removes it', { minimum: 0 }),
  costPrice: num('Cost price in BDT (for profit)', { minimum: 0 }),
  stockQuantity: int('Stock on hand. For a relative change use adjust_stock instead', { minimum: 0 }),
  unit: str('Unit', { enum: UNITS }),
  featured: bool('Show as featured'),
  tags: { type: 'array', items: { type: 'string' }, description: 'Tags' },
  similarProducts: ids('Similar product'),
  relatedProducts: ids('Related (cross-sell) product'),
  replacementProduct: id('Replacement product, used when this one is unavailable'),
  expectedConsumptionDays: int('Days a customer takes to use it up (creates follow-up reminders)', { minimum: 1 }),
};
const dateRange = { startDate: dateStr('Start'), endDate: dateStr('End') };
const paging = { page: int('Page, from 1'), limit: int('Rows per page, max 50') };

const ACTIONS = [
  // ---- Products ----
  { name: 'find_products', kind: 'read', label: 'Find products', method: 'GET', path: '/products',
    description: 'Search and filter products. Returns name, SKU, price, stock, status, category.',
    params: { search: str('Text search in name/description/tags/brand'), category: id('Category'), brand: str('Brand'),
      minPrice: num('Min price'), maxPrice: num('Max price'),
      availability: str('Stock filter', { enum: ['inStock', 'outOfStock'] }),
      status: str('Status filter; use "" for all statuses', { enum: ['active', 'inactive', ''] }),
      featured: bool('Only featured'), sort: str('Sort, e.g. "-createdAt", "price", "-price", "stockQuantity"'), ...paging } },
  { name: 'get_product', kind: 'read', label: 'Get product', method: 'GET', path: '/products/:id',
    description: 'Full details of one product, including similar/related/replacement products.', params: { id: id('Product') }, required: ['id'] },
  { name: 'create_product', kind: 'change', label: 'Create product', method: 'POST', path: '/products',
    description: 'Create a product.', params: productFields, required: ['name', 'SKU', 'category', 'price'] },
  { name: 'update_product', kind: 'change', label: 'Update product', method: 'PATCH', path: '/products/:id', before: '/products/:id',
    description: 'Change fields of a product. Send only the fields that change.', params: { id: id('Product'), ...productFields }, required: ['id'] },
  { name: 'duplicate_product', kind: 'change', label: 'Duplicate product', method: 'POST', path: '/products/:id/duplicate', before: '/products/:id',
    description: 'Copy a product (the copy gets a new SKU and slug).', params: { id: id('Product') }, required: ['id'] },
  { name: 'toggle_product', kind: 'change', label: 'Enable/disable product', method: 'PATCH', path: '/products/:id/toggle', before: '/products/:id',
    description: 'Switch a product between active and inactive.', params: { id: id('Product') }, required: ['id'] },
  { name: 'delete_product', kind: 'change', label: 'Delete product', method: 'DELETE', path: '/products/:id', before: '/products/:id',
    description: 'Soft-delete a product (can be restored).', params: { id: id('Product') }, required: ['id'] },
  { name: 'restore_product', kind: 'change', label: 'Restore product', method: 'PATCH', path: '/products/:id/restore',
    description: 'Restore a soft-deleted product.', params: { id: id('Product') }, required: ['id'] },

  // ---- Categories ----
  { name: 'list_categories', kind: 'read', label: 'List categories', method: 'GET', path: '/categories',
    description: 'All categories with ids, status and sort order.', params: { status: str('Status filter', { enum: ['active', 'inactive'] }) } },
  { name: 'create_category', kind: 'change', label: 'Create category', method: 'POST', path: '/categories',
    description: 'Create a category.', params: { name: str('Name'), description: str('Description'), sortOrder: int('Position'), status: str('Status', { enum: ['active', 'inactive'] }) }, required: ['name'] },
  { name: 'update_category', kind: 'change', label: 'Update category', method: 'PATCH', path: '/categories/:id', before: '/categories/:id',
    description: 'Change a category. Send only changed fields.', params: { id: id('Category'), name: str('Name'), description: str('Description'), sortOrder: int('Position'), status: str('Status', { enum: ['active', 'inactive'] }) }, required: ['id'] },
  { name: 'toggle_category', kind: 'change', label: 'Enable/disable category', method: 'PATCH', path: '/categories/:id/toggle', before: '/categories/:id',
    description: 'Switch a category between active and inactive.', params: { id: id('Category') }, required: ['id'] },
  { name: 'delete_category', kind: 'change', label: 'Delete category', method: 'DELETE', path: '/categories/:id', before: '/categories/:id',
    description: 'Delete a category.', params: { id: id('Category') }, required: ['id'] },
  { name: 'reorder_categories', kind: 'change', label: 'Reorder categories', method: 'PATCH', path: '/categories/reorder',
    description: 'Set the display order of categories.',
    params: { items: { type: 'array', description: 'New positions', items: { type: 'object', properties: { id: id('Category'), sortOrder: int('Position, from 1') }, required: ['id', 'sortOrder'] } } }, required: ['items'] },

  // ---- Orders ----
  { name: 'find_orders', kind: 'read', label: 'Find orders', method: 'GET', path: '/orders',
    description: 'Search and filter orders.', params: { search: str('Order number or text'), status: str('Status', { enum: ORDER_STATUSES }),
      customerId: id('Customer'), ...dateRange, ...paging } },
  { name: 'get_order', kind: 'read', label: 'Get order', method: 'GET', path: '/orders/:id',
    description: 'Full details of one order (items, totals, customer, status history).', params: { id: id('Order') }, required: ['id'] },
  { name: 'create_order', kind: 'change', label: 'Create order for customer', method: 'POST', path: '/orders/admin',
    description: 'Create an order on behalf of a customer.',
    params: { customerId: id('Customer'),
      items: { type: 'array', items: { type: 'object', properties: { productId: id('Product'), quantity: int('Quantity', { minimum: 1 }) }, required: ['productId', 'quantity'] } },
      shippingAddress: { type: 'object', description: 'street, city, state, zip, country', properties: { street: str('Street'), city: str('City'), state: str('State'), zip: str('ZIP'), country: str('Country') } },
      paymentMethod: str('e.g. cash, bkash, card'), notes: str('Notes') },
    required: ['customerId', 'items'] },
  { name: 'update_order', kind: 'change', label: 'Edit order', method: 'PATCH', path: '/orders/:id', before: '/orders/:id',
    description: 'Edit shipping address, payment method or notes of an order. Use set_order_status for status.',
    params: { id: id('Order'), shippingAddress: { type: 'object', properties: { street: str('Street'), city: str('City'), state: str('State'), zip: str('ZIP'), country: str('Country') } },
      paymentMethod: str('Payment method'), notes: str('Notes') }, required: ['id'] },
  { name: 'set_order_status', kind: 'change', label: 'Change order status', method: 'PATCH', path: '/orders/:id/status', before: '/orders/:id',
    description: 'Move an order to the next status. Allowed: pending->confirmed|cancelled, confirmed->processing|cancelled, processing->packed|cancelled, packed->shipped, shipped->delivered, delivered->returned. Confirming takes stock; cancelling/returning gives it back.',
    params: { id: id('Order'), status: str('New status', { enum: ORDER_STATUSES }) }, required: ['id', 'status'] },
  { name: 'cancel_order', kind: 'change', label: 'Cancel order', method: 'PATCH', path: '/orders/:id/cancel', before: '/orders/:id',
    description: 'Cancel an order that is not yet delivered.', params: { id: id('Order') }, required: ['id'] },

  // ---- Customers ----
  { name: 'find_customers', kind: 'read', label: 'Find customers', method: 'GET', path: '/users',
    description: 'Search and filter customers by name, email or phone.', params: { search: str('Name, email or phone'), status: str('Status', { enum: ['active', 'inactive'] }), ...paging } },
  { name: 'get_customer', kind: 'read', label: 'Get customer', method: 'GET', path: '/users/:id',
    description: 'One customer profile.', params: { id: id('Customer') }, required: ['id'] },
  { name: 'customer_orders', kind: 'read', label: 'Customer purchase history', method: 'GET', path: '/users/:id/orders',
    description: "A customer's complete order history.", params: { id: id('Customer'), ...paging }, required: ['id'] },
  { name: 'create_customer', kind: 'change', label: 'Create customer', method: 'POST', path: '/users',
    description: 'Create a customer account. A temporary password is generated and shown only to the admin.',
    params: { name: str('Full name'), email: str('Email'), phone: str('Phone') }, required: ['name', 'email'],
    body: (args) => ({ ...args, role: 'customer', password: crypto.randomBytes(6).toString('base64url') }) },
  { name: 'update_customer', kind: 'change', label: 'Update customer', method: 'PATCH', path: '/users/:id', before: '/users/:id',
    description: 'Change a customer name, email or phone.', params: { id: id('Customer'), name: str('Name'), email: str('Email'), phone: str('Phone') }, required: ['id'] },
  { name: 'activate_customer', kind: 'change', label: 'Activate customer', method: 'PATCH', path: '/users/:id/activate', before: '/users/:id',
    description: 'Let a customer log in again.', params: { id: id('Customer') }, required: ['id'] },
  { name: 'deactivate_customer', kind: 'change', label: 'Deactivate customer', method: 'PATCH', path: '/users/:id/deactivate', before: '/users/:id',
    description: 'Block a customer from logging in.', params: { id: id('Customer') }, required: ['id'] },
  { name: 'delete_customer', kind: 'change', label: 'Delete customer', method: 'DELETE', path: '/users/:id', before: '/users/:id',
    description: 'Soft-delete a customer.', params: { id: id('Customer') }, required: ['id'] },

  // ---- Stock ----
  { name: 'adjust_stock', kind: 'change', label: 'Adjust stock', method: 'PATCH', path: '/inventory/adjust',
    before: (a) => (a.productId ? `/products/${a.productId}` : null),
    description: 'Add (positive) or remove (negative) stock with a reason, e.g. +20 "new delivery".',
    params: { productId: id('Product'), quantity: int('Change, e.g. 20 or -3'), reason: str('Reason') }, required: ['productId', 'quantity', 'reason'] },
  { name: 'stock_report', kind: 'read', label: 'Stock report', method: 'GET', path: '/inventory/report',
    description: 'Inventory report: every product with stock and value.', params: {} },
  { name: 'stock_alerts', kind: 'read', label: 'Stock alerts', method: 'GET', path: '/inventory/alerts',
    description: 'Low-stock and out-of-stock products.', params: {} },
  { name: 'stock_history', kind: 'read', label: 'Stock history', method: 'GET', path: '/inventory/history',
    description: 'Manual stock adjustments, newest first.', params: { productId: id('Product'), ...paging } },

  // ---- Reports ----
  { name: 'sales_report', kind: 'read', label: 'Sales report', method: 'GET', path: '/reports/sales',
    description: 'Sales grouped by day, week, month or year.', params: { period: str('Grouping', { enum: ['daily', 'weekly', 'monthly', 'yearly'] }), ...dateRange } },
  { name: 'revenue_report', kind: 'read', label: 'Revenue report', method: 'GET', path: '/reports/revenue',
    description: 'Revenue, total orders and average order value.', params: dateRange },
  { name: 'profit_report', kind: 'read', label: 'Profit report', method: 'GET', path: '/reports/profit',
    description: 'Profit, using product cost prices.', params: dateRange },
  { name: 'top_products', kind: 'read', label: 'Top selling products', method: 'GET', path: '/reports/top-products',
    description: 'Best selling products.', params: { limit: int('How many'), ...dateRange } },
  { name: 'least_products', kind: 'read', label: 'Least selling products', method: 'GET', path: '/reports/least-products',
    description: 'Worst selling products.', params: { limit: int('How many'), ...dateRange } },
  { name: 'top_customers', kind: 'read', label: 'Top customers', method: 'GET', path: '/reports/top-customers',
    description: 'Customers who spent the most.', params: { limit: int('How many'), ...dateRange } },
  { name: 'best_categories', kind: 'read', label: 'Best categories', method: 'GET', path: '/reports/best-categories',
    description: 'Categories by revenue.', params: dateRange },
  { name: 'dashboard_stats', kind: 'read', label: 'Dashboard numbers', method: 'GET', path: '/dashboard',
    description: 'Headline numbers: customers, products, orders, pending orders, revenue, today.', params: {} },

  // ---- Follow-ups ----
  { name: 'list_followups', kind: 'read', label: 'List follow-ups', method: 'GET', path: '/followups',
    description: 'Customers to call before a product runs out.', params: { status: str('Status', { enum: ['pending', 'contacted', 'snoozed'] }), ...paging } },
  { name: 'followup_contacted', kind: 'change', label: 'Mark follow-up contacted', method: 'PATCH', path: '/followups/:id/contact',
    description: 'Mark a follow-up as contacted.', params: { id: id('Follow-up') }, required: ['id'] },
  { name: 'followup_snooze', kind: 'change', label: 'Snooze follow-up', method: 'PATCH', path: '/followups/:id/snooze',
    description: 'Snooze a follow-up.', params: { id: id('Follow-up'), days: int('Days, default 7', { minimum: 1 }) }, required: ['id'] },
  { name: 'followup_note', kind: 'change', label: 'Add follow-up note', method: 'POST', path: '/followups/:id/notes',
    description: 'Add a note to a follow-up.', params: { id: id('Follow-up'), text: str('Note') }, required: ['id', 'text'] },

  // ---- Reviews ----
  { name: 'list_reviews', kind: 'read', label: 'List reviews', method: 'GET', path: '/reviews',
    description: 'Product reviews, filter by status or product.', params: { status: str('Status', { enum: ['pending', 'approved', 'rejected'] }), product: id('Product'), ...paging } },
  { name: 'set_review_status', kind: 'change', label: 'Approve/reject review', method: 'PATCH', path: '/reviews/:id/status',
    description: 'Approve or reject a review.', params: { id: id('Review'), status: str('New status', { enum: ['approved', 'rejected'] }) }, required: ['id', 'status'] },
];

const byName = Object.fromEntries(ACTIONS.map((a) => [a.name, a]));

/** Tool list in DeepSeek (OpenAI) format. */
const toolDefinitions = ACTIONS.map((a) => ({
  type: 'function',
  function: {
    name: a.name,
    description: `${a.kind === 'change' ? '[Needs admin approval] ' : ''}${a.description}`,
    parameters: { type: 'object', properties: a.params, required: a.required || [] },
  },
}));

/** Fill ":param" placeholders; returns [path, remainingArgs]. */
function fillPath(template, args) {
  const rest = { ...args };
  const path = template.replace(/:(\w+)/g, (_, key) => {
    const value = rest[key];
    delete rest[key];
    if (value == null || value === '') throw new Error(`Missing ${key}`);
    // ids and slugs only: no "/", ".." or other characters that could change which endpoint is called
    if (!/^[\w-]+$/.test(String(value))) throw new Error(`Invalid ${key}`);
    return String(value);
  });
  return [path, rest];
}

module.exports = { ACTIONS, byName, toolDefinitions, fillPath };
