const crypto = require('crypto');
const { authenticate, response, parseBody, clean, required, fail } = require('./_firebase');
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return response(405, { error: 'Method not allowed.' });
  try {
    const { sdk, decoded, db } = await authenticate(event, false);
    const data = parseBody(event), input = data.customer || {}, uid = decoded.uid;
    const customer = {
      name: required(input.name, 'Customer name', 2, 100), phone: required(input.phone, 'Mobile number', 11, 11),
      alt: clean(input.alt, 20), district: required(input.district, 'District', 2, 80), thana: required(input.thana, 'Upazila', 2, 80),
      area: required(input.area, 'Area', 2, 120), address: required(input.address, 'Full address', 5, 500), email: clean(input.email, 150)
    };
    if (!/^01[3-9]\d{8}$/.test(customer.phone)) { const e = new Error('Enter a valid Bangladesh mobile number.'); e.statusCode = 400; throw e; }
    const payment = clean(data.payment, 50), allowed = ['Cash on Delivery', 'bKash (ম্যানুয়াল)', 'Nagad (ম্যানুয়াল)'];
    if (!allowed.includes(payment)) { const e = new Error('Unsupported payment method.'); e.statusCode = 400; throw e; }
    if (data.termsAccepted !== true || clean(data.policyVersion, 40) !== '2026-12-23-v1') { const e = new Error('Please accept the current Terms & Conditions.'); e.statusCode = 400; throw e; }
    const manual = payment !== 'Cash on Delivery', sender = clean(data.paymentSender, 20), transactionId = clean(data.transactionId, 100);
    if (manual && (!/^01[3-9]\d{8}$/.test(sender) || transactionId.length < 5)) { const e = new Error('Manual payment sender number and Transaction ID are required.'); e.statusCode = 400; throw e; }
    if (!manual && (sender || transactionId)) { const e = new Error('Do not submit manual payment details for Cash on Delivery.'); e.statusCode = 400; throw e; }
    const rawItems = Array.isArray(data.items) ? data.items : [];
    if (!rawItems.length || rawItems.length > 20) { const e = new Error('Order must contain between 1 and 20 different items.'); e.statusCode = 400; throw e; }
    const items = rawItems.map(x => ({ id: clean(x?.id, 128), qty: Number(x?.qty), size: clean(x?.size, 30), color: clean(x?.color, 50) }));
    if (items.some(x => !x.id || !Number.isInteger(x.qty) || x.qty < 1 || x.qty > 10) || new Set(items.map(x => x.id)).size !== items.length) { const e = new Error('Invalid or duplicate product/quantity in cart.'); e.statusCode = 400; throw e; }
    const orderRef = db.collection('orders').doc(), rateRef = db.collection('_orderRateLimits').doc(uid);
    const productRefs = items.map(x => db.collection('products').doc(x.id));
    const paymentRef = manual ? db.collection('paymentReferences').doc(crypto.createHash('sha256').update(transactionId.toUpperCase()).digest('hex')) : null;
    const order = await db.runTransaction(async tx => {
      const refs = [rateRef, ...productRefs, ...(paymentRef ? [paymentRef] : [])];
      const snaps = await Promise.all(refs.map(r => tx.get(r)));
      const rate = snaps[0], productSnaps = snaps.slice(1, 1 + productRefs.length), paymentSnap = paymentRef ? snaps[snaps.length - 1] : null;
      if (paymentSnap?.exists) { const e = new Error('This Transaction ID has already been submitted.'); e.statusCode = 409; throw e; }
      const now = Date.now(), last = rate.exists ? Number(rate.get('lastOrderAtMs') || 0) : 0;
      if (now - last < 8000) { const e = new Error('Please wait a few seconds before placing another order.'); e.statusCode = 429; throw e; }
      let subtotalPaisa = 0; const finalItems = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i], snap = productSnaps[i];
        if (!snap.exists) { const e = new Error(`Product ${item.id} was not found.`); e.statusCode = 404; throw e; }
        const p = snap.data(), stock = Number(p.stock);
        if (p.active !== true) { const e = new Error(`${p.name || 'Product'} is unavailable.`); e.statusCode = 409; throw e; }
        if (!Number.isInteger(stock) || stock < item.qty) { const e = new Error(`Insufficient stock for ${p.name || 'product'}.`); e.statusCode = 409; throw e; }
        const sizes = Array.isArray(p.sizes) ? p.sizes.map(String) : [], colors = Array.isArray(p.colors) ? p.colors.map(String) : [];
        if (sizes.length && (!item.size || !sizes.includes(item.size))) { const e = new Error(`Select an available size for ${p.name}.`); e.statusCode = 400; throw e; }
        if (colors.length && (!item.color || !colors.includes(item.color))) { const e = new Error(`Select an available colour for ${p.name}.`); e.statusCode = 400; throw e; }
        const price = Number(p.discountPrice ?? p.price);
        if (!Number.isFinite(price) || price < 0 || price > 10000000) { const e = new Error(`Invalid price configured for ${p.name}.`); e.statusCode = 409; throw e; }
        subtotalPaisa += Math.round(price * 100) * item.qty;
        const images = Array.isArray(p.imageUrls) ? p.imageUrls : [];
        finalItems.push({ id: snap.id, name: clean(p.name, 160), category: clean(p.category || p.cat, 80), price: Math.round(price * 100) / 100, size: item.size, color: item.color, qty: item.qty, imageUrl: clean(p.imageUrl || images[0], 1000) });
      }
      // All reads are complete before writes, preserving Firestore transaction semantics.
      for (let i = 0; i < items.length; i++) tx.update(productRefs[i], { stock: Number(productSnaps[i].get('stock')) - items[i].qty });
      const subtotal = Math.round(subtotalPaisa) / 100, delivery = 120, total = subtotal + delivery;
      const result = { uid, customer, items: finalItems, subtotal, delivery, total, payment, note: clean(data.note, 1000), status: 'Pending', paymentStatus: manual ? 'Pending Verification' : 'COD Pending', paymentSender: sender || null, paymentTransactionId: transactionId || null, policyVersion: '2026-12-23-v1', termsAcceptedAt: sdk.firestore.FieldValue.serverTimestamp(), createdAt: sdk.firestore.FieldValue.serverTimestamp(), createdAtMs: now, currency: 'BDT', source: 'website' };
      tx.create(orderRef, result);
      if (paymentRef) tx.create(paymentRef, { orderId: orderRef.id, uid, transactionId, payment, createdAt: sdk.firestore.FieldValue.serverTimestamp() });
      tx.set(rateRef, { lastOrderAtMs: now }, { merge: true });
      return result;
    });
    return response(200, { orderId: orderRef.id, customer: order.customer, items: order.items, subtotal: order.subtotal, delivery: order.delivery, total: order.total, payment: order.payment, paymentStatus: order.paymentStatus, status: order.status });
  } catch (e) { console.error('create-order:', e); return fail(e); }
};
