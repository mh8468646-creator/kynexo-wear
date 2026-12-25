// Bootstrap exactly one KYNEXO admin account for this Firebase project.
// Run locally as the Firebase project owner using Application Default Credentials
// or GOOGLE_APPLICATION_CREDENTIALS pointing to a privately stored service account key.
// Never commit or upload that key.
const admin = require('firebase-admin');
admin.initializeApp({ projectId: 'ffmahdi07' });
const uid = process.argv[2];
if (!uid) {
  console.error('Usage: node scripts/set-admin-claim.cjs <FIREBASE_AUTH_UID>');
  process.exit(1);
}
(async () => {
  const db = admin.firestore();
  const lockRef = db.doc('settings/kynexoAdmin');
  const user = await admin.auth().getUser(uid);
  await db.runTransaction(async (tx) => {
    const lock = await tx.get(lockRef);
    if (lock.exists && lock.get('adminUid') !== uid) {
      throw new Error('A different KYNEXO admin UID is already registered. Do not overwrite this lock from this script.');
    }
    tx.set(lockRef, { adminUid: uid, adminEmail: user.email || null, configuredAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  });
  await admin.auth().setCustomUserClaims(uid, { ...(user.customClaims || {}), admin: true });
  console.log(`Single-admin lock and admin claim configured for ${user.email || uid}. Sign out and sign in again.`);
  process.exit(0);
})().catch((error) => { console.error(error.message || error); process.exit(1); });
