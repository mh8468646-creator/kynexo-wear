KYNEXO WEAR — SECURE CHECKOUT + SUPPORT BUILD
Brand: KYNEXO WEAR | WEAR BEYOND ORDINARY | Bangladesh | BDT
Firebase project configured: ffmahdi07

এই ZIP-এ অন্তর্ভুক্ত
- index.html: Existing storefront, product grid, category filter, cart, wishlist, search, size/colour filters, sorting, checkout.
- admin.html: Email/password login + Firebase admin custom claim check; order search, status update, manual payment status update, product add/edit/delete, multi-image Cloudinary upload, main image selection, support inbox/reply.
- support.html: Anonymous Firebase customer session-ভিত্তিক real-time support chat; আলাদা WhatsApp support link.
- my-orders.html: একই browser-এর anonymous session-এর order history এবং website notifications.
- policies.html: Bangla Terms, Return/Exchange, Refund, Delivery, Privacy, Cancellation ও Complaint policy draft.
- functions/: createOrder + updateOrderAdmin callables — server-side product/price/stock/variant validation, stock decrement, fixed ৳120 delivery, duplicate Transaction ID protection, policy consent, admin-only status/payment updates এবং cancellation/rejection-এ stock restore. Firestore triggers website notifications; optional SMTP code order confirmation ও order/payment status email পাঠাতে পারে।
- firestore.rules: Customer UID isolation; admin claim; orders/support/notification/payment-reference access controls.
- storage.rules: Firebase Storage deny-all reference; এই app image upload Cloudinary দিয়ে, তাই Storage bucket initialize না থাকলে storage rules deploy করার দরকার নেই।
- .env.example: Email provider configuration placeholders; real credentials নেই.
- scripts/set-admin-claim.cjs: One-admin lock ও custom claim setup helper.
- Firebase config, PWA manifest, service worker ও existing logo/icons.

সতর্কতা — বাস্তব সীমাবদ্ধতা
- Email notification provider এই project-এ configured/implemented নয়। .env.example কেবল setup template; email delivery কাজ করে বলে দাবি করা হচ্ছে না। Provider (SMTP/Resend/SendGrid etc.), verified sender, secrets এবং trigger integration আলাদাভাবে configure/test করতে হবে।
- Customer account এখন Firebase Anonymous Auth। My Orders এবং Support একই browser/device-এর anonymous UID-তে সীমিত; email/password registration, Google login, password reset এবং cross-device account history নেই। Browser storage/session হারালে পুরনো order access হারাতে পারেন; Admin order record থাকবে।
- Manual bKash/Nagad sender number ও Transaction ID সংগ্রহ এবং duplicate Transaction ID block করা হয়। Payment Admin manually verify/reject করেন। কোনো automatic gateway integration নেই।
- Product add/edit/delete, multiple image upload এবং add করার সময় main image নির্বাচন আছে। Existing product-এর ছবি reorder, colour-specific photo mapping এবং variant-wise stock/price inventory UI সম্পূর্ণ নয়।
- Returns/refunds-এর policy pages আছে, কিন্তু পূর্ণ return/refund request dashboard/workflow নেই। Customer complaint support chat-এ পাঠাতে পারে।
- New Arrivals/Best Sellers merchandising, coupon, review, courier API, email/password customer profile, saved address book, order cancel/refund automation নেই।
- Cloudinary unsigned upload preset client-side public; Cloudinary Console-এ format, file-size, folder ও moderation restrictions সেট করুন।
- Firebase App Check enforce করা হয়নি। Production চালুর আগে App Check configure করে Functions-এ enforce করুন; abuse protection আরও শক্ত করতে হবে।
- Policy text হলো ব্যবসায়িক draft, legal certification নয়। প্রতিষ্ঠানের আইনগত নাম, যোগাযোগের পূর্ণ ঠিকানা, registration details (যদি থাকে) যোগ করে বাংলাদেশি আইনজীবীর review নিন।
- Live Firebase deployment, real order, payment, Cloudinary upload, mobile-device browser test এই environment-এ করা হয়নি।

FIREBASE SETUP — deploy করার আগে
1. Node.js 20+ এবং Firebase CLI install করুন: npm install -g firebase-tools
2. Project owner account দিয়ে login: firebase login
3. ZIP extract folder-এ গিয়ে: firebase use ffmahdi07
4. Firebase Console > Authentication > Sign-in method-এ Email/Password এবং Anonymous provider enable করুন।
5. Firebase Console-এ Firestore Database তৈরি করুন। Composite indexes `firestore.indexes.json`-এ আছে; deploy command এগুলো তৈরি করবে।
6. Functions dependency install: cd functions && npm install && cd ..
7. Functions code-এ SMTP Secret references আছে; তাই প্রথম deploy-এর আগে secrets তৈরি করুন। Email provider না থাকলে প্রতিটি command-এ placeholder value দিন (এতে email send skip হবে):
   firebase functions:secrets:set SMTP_HOST  → disabled
   firebase functions:secrets:set SMTP_PORT  → 587
   firebase functions:secrets:set SMTP_SECURE → false
   firebase functions:secrets:set SMTP_USER → disabled
   firebase functions:secrets:set SMTP_PASSWORD → disabled
   firebase functions:secrets:set EMAIL_FROM → disabled@example.invalid
   Provider থাকলে placeholder-এর বদলে provider-এর আসল SMTP values দিন।
8. Deploy: firebase deploy --only firestore:rules,firestore:indexes,functions
9. Cloud Functions deploy করতে Firebase project-এ billing/Blaze plan প্রয়োজন হতে পারে। Firebase Console > Functions-এ deployment status দেখুন।

ADMIN SETUP
1. Firebase Console > Authentication > Users-এ আপনার admin Email/Password user তৈরি করুন।
2. User UID কপি করুন।
3. Project owner হিসেবে local machine-এ Google ADC configure করুন: gcloud auth application-default login
   অথবা service account key local secure path-এ রেখে GOOGLE_APPLICATION_CREDENTIALS সেট করুন। Key কখনো ZIP, Git বা public hosting-এ রাখবেন না।
4. Run: npm --prefix scripts install
5. Run: node scripts/set-admin-claim.cjs YOUR_ADMIN_UID
6. Admin account sign out/in করে admin.html খুলুন।
7. এই script `settings/kynexoAdmin` lock ব্যবহার করে দ্বিতীয় ভিন্ন admin UID block করে। পূর্বে অন্য user-কে admin claim দেওয়া থাকলে Firebase Admin SDK দিয়ে পুরনো claim revoke করুন।

CLOUDINARY SETUP
- cloudinary-config.js-এ বর্তমান public cloud name/preset রাখা আছে।
- Cloudinary Console-এ kynexo_upload preset unsigned upload enabled আছে কি না নিশ্চিত করুন।
- File type image-only, max upload size, folder/transform policy এবং rate limits configure করুন। API Secret browser code-এ দেবেন না।

EMAIL SETUP
- .env.example দেখুন। কোনো real SMTP/API credentials অন্তর্ভুক্ত নয়।
- SMTP/Resend/SendGrid যেটি বেছে নেবেন, Firebase Functions Secret Manager-এ credentials রাখুন; .env বা ZIP-এ production secrets রাখবেন না।
- Order created/status changed/payment verification/support reply event থেকে email trigger implement করে test না করা পর্যন্ত email delivery চালু নয়।

HOSTING
- Netlify: KYNEXO_WEAR_FINAL_REPAIRED folder-এর static files publish করুন; Firebase Functions আলাদাভাবে Firebase CLI দিয়ে deploy করতে হবে।
- Firebase Hosting: firebase deploy --only hosting
- Hosting root-এ index.html, admin.html, support.html, my-orders.html, policies.html এবং config JS ফাইল থাকতে হবে।

POST-DEPLOY TEST CHECKLIST
1. Anonymous + Email/Password Auth provider enabled কিনা পরীক্ষা।
2. Admin claim ছাড়া admin.html access denied এবং claim-সহ access allowed কিনা পরীক্ষা।
3. Admin থেকে test product add করুন; customer product grid-এ আসে কিনা দেখুন।
4. Search, category, size, colour, sorting, cart, wishlist test করুন।
5. COD test order দিন; server price, ৳120 delivery, stock decrement এবং order UID যাচাই করুন।
6. Manual bKash/Nagad test Transaction ID দিন; duplicate ID দিয়ে দ্বিতীয় order block হয় কিনা যাচাই করুন।
7. Admin থেকে order status ও payment status update; customer my-orders notification-এ আসে কিনা দেখুন।
8. Customer support message পাঠান; Admin inbox-এ দেখা, reply পাঠানো এবং customer view-এ দেখা যাচাই করুন।
9. Customer A যেন Customer B-এর order/chat/notifications না পড়তে পারে — Firebase Rules Emulator/Rules Playground দিয়ে test করুন।
10. Cloudinary multiple image upload এবং actual hosting/mobile browser test করুন।

CONTACT
WhatsApp: 01404919249
Email: mh8468646@gmail.com
Facebook: https://www.facebook.com/share/1JRLxSxx8a/
Website reference: https://graceful-kangaroo-cd7e68.netlify.app/

SECURITY
Firebase Web API key frontend-এ থাকা স্বাভাবিক; Firestore Rules, Authentication, App Check ও backend validation নিরাপত্তার ভিত্তি। Admin service account private key, SMTP/API secret, payment PIN/OTP কখনো frontend বা ZIP-এ রাখবেন না।
