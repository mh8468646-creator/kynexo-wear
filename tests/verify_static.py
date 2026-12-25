"""Static sanity checks only; does not contact Firebase, Cloudinary, SMTP or WhatsApp."""
from pathlib import Path
import json
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]
REQUIRED = ["index.html", "admin.html", "support.html", "my-orders.html", "policies.html",
            "firebase-config.js", "cloudinary-config.js", "firestore.rules", "firestore.indexes.json",
            "storage.rules", "netlify/functions/create-order.js", "netlify/functions/update-order-admin.js", "netlify/functions/claim-guest-orders.js", "netlify/functions/_firebase.js", "netlify.toml", "package.json", "README_BN.txt", "NETLIFY_BACKEND_SETUP_BN.txt"]
for item in REQUIRED:
    assert (ROOT / item).is_file(), f"Missing required file: {item}"

class Audit(HTMLParser):
    def __init__(self):
        super().__init__(); self.ids=[]; self.href=[]
    def handle_starttag(self, tag, attrs):
        attrs=dict(attrs)
        if "id" in attrs: self.ids.append(attrs["id"])
        if tag == "a" and "href" in attrs: self.href.append(attrs["href"])

for page in ROOT.glob("*.html"):
    a=Audit(); a.feed(page.read_text(encoding="utf-8"))
    assert len(a.ids) == len(set(a.ids)), f"Duplicate HTML id in {page.name}"
    for href in a.href:
        if href.startswith("#"):
            assert href[1:] in a.ids, f"Broken anchor {href} in {page.name}"
        elif ".html" in href and not href.startswith(("http://", "https://")):
            target=href.split("#",1)[0]
            assert not target or (ROOT / target).exists(), f"Missing local page {href} in {page.name}"

for cfg in ["firebase.json", "firestore.indexes.json", "package.json", "scripts/package.json", "manifest.webmanifest"]:
    json.loads((ROOT / cfg).read_text(encoding="utf-8"))

fn=(ROOT/"netlify/functions/create-order.js").read_text(encoding="utf-8")
admin_fn=(ROOT/"netlify/functions/update-order-admin.js").read_text(encoding="utf-8")
claim_fn=(ROOT/"netlify/functions/claim-guest-orders.js").read_text(encoding="utf-8")
helper=(ROOT/"netlify/functions/_firebase.js").read_text(encoding="utf-8")
rules=(ROOT/"firestore.rules").read_text(encoding="utf-8")
checks = {
    "Firestore price source": "Number(p.discountPrice ?? p.price)" in fn,
    "Stock check and decrement": "stock < item.qty" in fn and "stock: Number(productSnaps[i].get('stock')) - items[i].qty" in fn,
    "Delivery default": "delivery = 120" in fn,
    "Duplicate transaction protection": "paymentSnap?.exists" in fn and "paymentReferences" in fn,
    "Admin token verification": "verifyIdToken" in helper and "requireAdmin" in helper,
    "Admin order endpoint": "authenticate(event, true)" in admin_fn,
    "Cancellation stock restoration": "stock: stock + qty" in admin_fn,
    "Client order writes denied": "allow create, delete: if false" in rules and "allow update: if false" in rules,
    "Customer order isolation": "resource.data.uid == request.auth.uid" in rules,
    "Support isolation": "match /supportConversations/{uid}" in rules,
    "Guest order claim requires verified email": "decoded.email_verified !== true" in claim_fn,
    "Guest order claim checks matching email": "customer.email" in claim_fn and "oldOrder.customer?.email" in claim_fn,
    "Guest order claim allows only unlinked anonymous accounts": "getUser(oldUid)" in claim_fn and "oldAccount.providerData" in claim_fn and "oldAccount.email" in claim_fn,
    "Guest order claim rechecks ownership transactionally": "db.runTransaction" in claim_fn and "current.uid !== oldUid" in claim_fn,
    "Guest order claim endpoint is POST-only": "event.httpMethod !== 'POST'" in claim_fn,
    "Netlify function endpoints wired": "create-order" in (ROOT/"index.html").read_text(encoding="utf-8") and "update-order-admin" in (ROOT/"admin.html").read_text(encoding="utf-8"),
}
for label, ok in checks.items():
    print(("PASS" if ok else "FAIL") + " - " + label)
assert all(checks.values()), "One or more static assertions failed"
print("Static audit passed. Live integrations are not tested by this script.")
