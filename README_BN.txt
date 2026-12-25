KYNEXO WEAR — Project & Deployment Guide
======================================

এই build-এর Customer Checkout এবং Admin Order/Payment Status backend Netlify Functions-এ চলে। Firebase project Spark plan-এ থাকতে পারে; Firebase Cloud Functions deploy করার প্রয়োজন নেই।

ফাইলসমূহ
- index.html: Customer storefront, cart, wishlist, checkout.
- admin.html: Admin login, order management, product management, support inbox.
- my-orders.html: একই browser/device-এর anonymous UID-তে order history.
- support.html: Customer support conversation.
- policies.html: Terms / return policies.
- netlify/functions/create-order.js: Firebase Admin SDK দিয়ে server-side order validation, price/stock validation, stock decrement, fixed ৳120 delivery, duplicate transaction reference protection.
- netlify/functions/update-order-admin.js: Admin claim যাচাই করে order/payment status update; cancellation/rejection-এ stock restore.
- netlify/functions/_firebase.js: Service-account initialization ও Firebase ID token verification.
- firestore.rules: Client-side order create/update/delete বন্ধ; customer UID isolation; admin-only product management.
- NETLIFY_BACKEND_SETUP_BN.txt: Service account, Netlify secret, deploy ও test নির্দেশনা.

গুরুত্বপূর্ণ deployment শর্ত
1. শুধু ZIP drag-and-drop করে Netlify Functions deploy হয় না। Git-linked deploy অথবা Netlify CLI ব্যবহার করতে হবে।
2. Netlify environment variable FIREBASE_SERVICE_ACCOUNT_JSON-এ Firebase service-account JSON-এর সম্পূর্ণ content secret হিসেবে দিতে হবে। Service account JSON কখনো ZIP/GitHub/public site-এ রাখবেন না।
3. Netlify Functions deploy হওয়ার পরই /.netlify/functions/create-order এবং /.netlify/functions/update-order-admin endpoint কাজ করবে।
4. Firebase Authentication-এ Anonymous ও Email/Password providers enabled থাকতে হবে।
5. Admin account-এ Firebase custom claim admin=true থাকতে হবে।
6. Firebase Firestore Rules deploy করতে চাইলে: firebase deploy --only firestore:rules,firestore:indexes
7. Firebase Cloud Functions deploy করবেন না; এই build সেগুলোর ওপর নির্ভর করে না।

Customer order flow
- Customer anonymous Firebase Auth session নেয় এবং ID token পাঠায়।
- Netlify Function token verify করে।
- Server Firestore থেকে product data পড়ে active/price/size/color/stock যাচাই করে।
- Firestore transaction-এ stock decrement, order create, rate-limit update এবং manual payment reference duplicate check হয়।
- Successful response-এর পর WhatsApp summary customer-এর device-এ খোলে; Send চাপা ঐচ্ছিক।

Admin order flow
- Admin login-এর পর ID token server-এ পাঠানো হয়।
- Server admin=true custom claim যাচাই করে।
- Status transition ও payment status allowlist validate করে।
- Cancelled/Rejected-এ stock restore transaction-এর অংশ।

সীমাবদ্ধতা
- এই package-এর syntax/static checks করা হয়েছে; live Netlify deploy, Firebase credentials, real order, Cloudinary upload বা real-device testing করা হয়নি।
- Service account environment variable configure না থাকলে Functions 500 error দেবে।
- Netlify Functions deploy না থাকলে endpoint 404 দেবে।
- Email notifications এই build-এ সক্রিয় নয়। WhatsApp summary customer নিজে Send করবেন।
- bKash/Nagad transaction ID duplicate block করা হয়; payment বাস্তবে এসেছে কি না Admin-কে provider app/statement দিয়ে যাচাই করতে হবে।
- My Orders browser/device-এর anonymous UID-তে সীমিত; browser data হারালে customer পুরনো order history access হারাতে পারেন।
- Firebase App Check এই build-এ enforce করা হয়নি; abuse protection আরও শক্ত করতে পরবর্তী সময়ে configure করা উচিত।

বিস্তারিত deploy ও test: NETLIFY_BACKEND_SETUP_BN.txt পড়ুন।
