const { authenticate, response, fail } = require('./_firebase');

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return response(405, { error: 'Method not allowed.' });
  }

  try {
    const { sdk, decoded, db } = await authenticate(event, false);

    const email = String(decoded.email || '').trim().toLowerCase();

    if (!email || decoded.email_verified !== true ||
        decoded.firebase?.sign_in_provider === 'anonymous') {
      const e = new Error('অর্ডার দাবি করার আগে Email Verification সম্পন্ন করুন।');
      e.statusCode = 403;
      throw e;
    }

    const orderQuery = db.collection('orders')
      .where('customer.email', '==', email)
      .orderBy(sdk.firestore.FieldPath.documentId());

    let claimed = 0;
    let skipped = 0;
    let matched = 0;
    let lastDoc = null;

    while (true) {
      let pageQuery = orderQuery.limit(50);
      if (lastDoc) pageQuery = pageQuery.startAfter(lastDoc);

      const page = await pageQuery.get();
      if (page.empty) break;

      matched += page.size;

      for (const orderDoc of page.docs) {
        const oldOrder = orderDoc.data();
        const oldUid = oldOrder.uid;

        if (!oldUid || oldUid === decoded.uid ||
            String(oldOrder.customer?.email || '').trim().toLowerCase() !== email) {
          skipped++;
          continue;
        }

        let oldAccount;
        try {
          oldAccount = await sdk.auth().getUser(oldUid);
        } catch {
          skipped++;
          continue;
        }

        // Only unlinked guest accounts may be claimed.
        if (oldAccount.email || (oldAccount.providerData || []).length > 0 ||
            oldAccount.disabled) {
          skipped++;
          continue;
        }

        const moved = await db.runTransaction(async tx => {
          const fresh = await tx.get(orderDoc.ref);
          if (!fresh.exists) return false;

          const current = fresh.data();

          if (current.uid !== oldUid ||
              String(current.customer?.email || '').trim().toLowerCase() !== email) {
            return false;
          }

          tx.update(orderDoc.ref, {
            uid: decoded.uid,
            claimedFromUid: oldUid,
            claimedByEmail: email,
            claimedAt: sdk.firestore.FieldValue.serverTimestamp()
          });

          return true;
        });

        if (moved) claimed++;
        else skipped++;
        }
      lastDoc = page.docs[page.docs.length - 1];
      if (page.size < 50) break;
    }

    return response(200, {
      success: true,
      matched,
      claimed,
      skipped
    });
  } catch (e) {
    console.error('claim-guest-orders:', e);
    return fail(e);
  }
};
