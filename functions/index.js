const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

initializeApp();

const ORDER_STATUSES = [
  "Pending", "Confirmed", "Processing", "Shipping",
  "Delivered", "Cancelled", "Rejected"
];

const PAYMENT_STATUSES = [
  "Pending Verification", "COD Pending", "Verified", "Rejected"
];

exports.updateOrderAdmin = onCall(
  { region: "asia-south1" },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Admin login required.");
    }

    if (request.auth.token.admin !== true) {
      throw new HttpsError("permission-denied", "Admin permission required.");
    }

    const { orderId, status, paymentStatus } = request.data || {};

    if (typeof orderId !== "string" || !orderId.trim()) {
      throw new HttpsError("invalid-argument", "Invalid Order ID.");
    }

    const changes = {};

    if (status !== undefined) {
      if (!ORDER_STATUSES.includes(status)) {
        throw new HttpsError("invalid-argument", "Invalid order status.");
      }
      changes.status = status;
    }

    if (paymentStatus !== undefined) {
      if (!PAYMENT_STATUSES.includes(paymentStatus)) {
        throw new HttpsError("invalid-argument", "Invalid payment status.");
      }
      changes.paymentStatus = paymentStatus;
    }

    if (Object.keys(changes).length === 0) {
      throw new HttpsError("invalid-argument", "No update provided.");
    }

    const db = getFirestore();
    const orderRef = db.collection("orders").doc(orderId.trim());

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);

      if (!snap.exists) {
        throw new HttpsError("not-found", "Order not found.");
      }

      const order = snap.data();

      tx.update(orderRef, {
        ...changes,
        updatedAt: FieldValue.serverTimestamp()
      });

      if (typeof order.uid === "string" && order.uid) {
        const notificationRef = db
          .collection("notifications")
          .doc(order.uid)
          .collection("items")
          .doc();

        tx.set(notificationRef, {
          orderId: orderId.trim(),
          type: status !== undefined ? "order_status" : "payment_status",
          title: "KYNEXO WEAR Order Update",
          message: status !== undefined
            ? `আপনার অর্ডারের অবস্থা: ${status}`
            : `আপনার পেমেন্টের অবস্থা: ${paymentStatus}`,
          read: false,
          createdAt: FieldValue.serverTimestamp()
        });
      }
    });

    return { success: true, orderId: orderId.trim(), ...changes };
  }
);
