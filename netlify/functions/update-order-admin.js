const { authenticate, response, parseBody, clean, fail } = require('./_firebase');
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return response(405, { error: 'Method not allowed.' });
  try {
    const { sdk, decoded, db } = await authenticate(event, true), data = parseBody(event);
    const orderId = clean(data.orderId, 128), nextStatus = data.status === undefined ? null : clean(data.status, 30), nextPayment = data.paymentStatus === undefined ? null : clean(data.paymentStatus, 40);
    const statuses = ['Pending', 'Confirmed', 'Processing', 'Shipping', 'Delivered', 'Cancelled', 'Rejected'], payments = ['COD Pending', 'Pending Verification', 'Verified', 'Rejected'];
    if (!orderId || (!nextStatus && !nextPayment)) { const e = new Error('Order ID and an update are required.'); e.statusCode = 400; throw e; }
    if (nextStatus && !statuses.includes(nextStatus)) { const e = new Error('Invalid order status.'); e.statusCode = 400; throw e; }
    if (nextPayment && !payments.includes(nextPayment)) { const e = new Error('Invalid payment status.'); e.statusCode = 400; throw e; }
    const ref = db.collection('orders').doc(orderId);
    await db.runTransaction(async tx => {
      const snap = await tx.get(ref); if (!snap.exists) { const e = new Error('Order not found.'); e.statusCode = 404; throw e; }
      const order = snap.data(), transitions = { Pending: ['Confirmed', 'Cancelled', 'Rejected'], Confirmed: ['Processing', 'Cancelled', 'Rejected'], Processing: ['Shipping', 'Cancelled', 'Rejected'], Shipping: ['Delivered'], Delivered: [], Cancelled: [], Rejected: [] };
      const current = order.status || 'Pending';
      if (nextStatus && nextStatus !== current && !(transitions[current] || []).includes(nextStatus)) { const e = new Error(`Invalid order status transition: ${current} → ${nextStatus}.`); e.statusCode = 409; throw e; }
      const terminal = ['Cancelled', 'Rejected', 'Delivered'].includes(current), restore = nextStatus && ['Cancelled', 'Rejected'].includes(nextStatus) && !terminal;
      const items = Array.isArray(order.items) ? order.items : [], refs = restore ? items.map(x => db.collection('products').doc(String(x.id))) : [];
      const productSnaps = refs.length ? await Promise.all(refs.map(r => tx.get(r))) : [];
      const updates = { updatedAt: sdk.firestore.FieldValue.serverTimestamp() };
      if (nextStatus) updates.status = nextStatus;
      if (nextPayment) { updates.paymentStatus = nextPayment; updates.verifiedAt = sdk.firestore.FieldValue.serverTimestamp(); updates.verifiedBy = decoded.uid; }
      if (restore) for (let i = 0; i < refs.length; i++) { if (!productSnaps[i].exists) continue; const stock = Number(productSnaps[i].get('stock')), qty = Number(items[i].qty); if (!Number.isInteger(stock) || !Number.isInteger(qty) || qty < 1) { const e = new Error('Cannot safely restore stock for this order.'); e.statusCode = 409; throw e; } tx.update(refs[i], { stock: stock + qty }); }
      tx.update(ref, updates);
    });
    return response(200, { success: true, orderId });
  } catch (e) { console.error('update-order-admin:', e); return fail(e); }
};
