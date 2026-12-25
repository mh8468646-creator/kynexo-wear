const admin = require('firebase-admin');
let app;
function getAdmin() {
  if (app) return admin;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('Netlify environment variable FIREBASE_SERVICE_ACCOUNT_JSON is not configured.');
  let serviceAccount;
  try { serviceAccount = JSON.parse(raw); } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain valid service-account JSON.'); }
  app = admin.initializeApp({ credential: admin.credential.cert(serviceAccount), projectId: serviceAccount.project_id });
  return admin;
}
async function authenticate(event, requireAdmin = false) {
  const sdk = getAdmin();
  const header = event.headers?.authorization || event.headers?.Authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) { const e = new Error('Authentication required. Please sign in and try again.'); e.statusCode = 401; throw e; }
  let decoded;
  try { decoded = await sdk.auth().verifyIdToken(token); } catch { const e = new Error('Your session expired. Please sign in again.'); e.statusCode = 401; throw e; }
  if (requireAdmin && decoded.admin !== true) { const e = new Error('Admin permission required.'); e.statusCode = 403; throw e; }
  return { sdk, decoded, db: sdk.firestore() };
}
function response(statusCode, body) { return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) }; }
function parseBody(event) { try { return JSON.parse(event.body || '{}'); } catch { const e = new Error('Invalid request body.'); e.statusCode = 400; throw e; } }
function clean(value, max = 300) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
function required(value, label, min, max) { const v = clean(value, max); if (v.length < min) { const e = new Error(`${label} is required.`); e.statusCode = 400; throw e; } return v; }
function fail(error) { return response(error.statusCode || 500, { error: error.message || 'Internal server error.' }); }
module.exports = { getAdmin, authenticate, response, parseBody, clean, required, fail };
