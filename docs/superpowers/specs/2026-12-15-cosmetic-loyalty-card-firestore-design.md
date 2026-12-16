# Design: Cosmetic Loyalty Card — Firestore + Juri Access

Date: 2026-12-15
Status: approved (juri = Super Admin penuh, Netlify, static juri code via server function)

## Intent & why

The app is currently a pure browser demo: all data lives in `localStorage`
(`js/store.js`, `js/db.js`) and "Google login" is a simulated account picker
(`js/auth.js`). For the Techcomfest competition it must:

- keep data on a real backend (**Firestore**),
- authenticate real customers/staff with **Google** (Firebase Auth),
- let the judges (juri) enter a static code and pick a role without a Google account,
- carry the new product name **"Cosmetic Loyalty Card"**,
- keep secrets out of the browser and out of GitHub,
- be deployed from the **`public/`** folder to **Netlify**.

## Goals

- Firestore is the single source of truth for settings, staff, customers, transactions, rewards.
- Google sign-in through Firebase Auth for customers and staff.
- `kode-juri-rahasia` unlocks a role picker (Admin / Kasir / Customer); choosing Admin grants full Super Admin.
- Super Admin still exists for real owners, resolved from Firestore `staff` docs.
- No secret in client bundle: `kode-juri-rahasia` validated server-side; service account only in Netlify env.
- `assets/` left empty for the user to drop in images/logos later.

## Non-goals / anti-goals

- No custom Node/Python backend besides Netlify Functions.
- No removal of existing features (3D card, stamps, vouchers, cashier, admin dashboard, PWA).
- Not making `kode-juri-rahasia` a secret forever: it is a demo gate, but it must not be readable in the bundle.
- No per-file hardcoded emails or API keys committed to git.

## Constraints

- Static hosting on Netlify; `publish = "public"`.
- Firebase `apiKey` is intentionally public (Firebase design); Firestore rules protect data.
- Anything build-time injected into JS is readable by the browser — hence the function.
- Judges must be able to use it immediately with no account.

## Approaches considered

| Approach | Pros | Cons | Verdict |
| --- | --- | --- | --- |
| Firestore + Firebase Auth + Netlify Functions (code server-side) | Real backend, secrets hidden, roles enforced by rules + custom claims | Needs Firebase service account in Netlify env | **Chosen** |
| Firestore + Auth, `kode-juri-rahasia` inlined from build env | Simplest | Code readable in DevTools; fails the "jangan kelihatan" requirement | Rejected |
| Keep localStorage | Zero config | No cloud data, contradicts request | Rejected |

## What the builder decides

- Module layout: `js/firebase.js` (init + auth + firestore exports), `js/store.js` replaced by Firestore accessors, `js/db.js` rewritten on top of Firestore, `netlify/functions/juri-login.js`.
- Landing flow: `landing` view in `js/app.js` (no separate html file) with two actions — "Masuk dengan Google" and "Punya kode juri?".
- Role switch bar stays as-is for admin/cashier/customer preview.
- Seed logic (`bootstrapAdminStoreSetup`) runs on first admin/juri login to create default settings + rewards.
- Custom claims: `{ role: 'admin' | 'cashier' | 'customer', superAdmin: bool, juri: bool }`.

## Firestore data model

- `settings/store` — single doc: storeName, minSpend, stampTarget, oneStampPerDay, cooldownSeconds, undoWindowMinutes, promoTitle, contacts.
- `staff/{email}` — { email, name, role, active, addedAt, addedBy }.
- `customers/{uid}` — { name, nameLower, uniqueCode, stamps, cardTarget, completedCards, availableVouchers, redeemedCount, totalStamps, cardTheme, createdAt, lastStampAt, lastTxId }.
- `customerPrivate/{uid}` — { email, consentAt, consentVersion }.
- `codes/{CODE}` — { uid, createdAt }.
- `transactions/{txId}` — stamp/void/redeem events (as today).
- `rewards/{rewardId}` — { title, description, icon, active, sortOrder, updatedAt }.

## Security model

- `firestore.rules`:
  - `settings`, `rewards`, `staff`: read authenticated; write only `superAdmin` claim or super-admin staff doc.
  - `customers`: read owner or staff; write staff (cashier/admin) or owner limited fields.
  - `transactions`: create staff, read owner or staff.
  - `codes`: read authenticated for lookup; create owner.
- Juri token minted by `netlify/functions/juri-login.js` with Admin SDK using `FIREBASE_SERVICE_ACCOUNT` env; `JURI_CODE` env compared server-side.
- Dev fallback: `VITE_DEV_JURI_CODE` only when `npm run dev` / localhost, clearly logged as unsafe.

## Deliverables

1. Rename to Cosmetic Loyalty Card (`index.html`, `manifest.json`, `config.js`).
2. `js/firebase.js` + rewritten `js/auth.js`, `js/store.js`, `js/db.js`.
3. Landing view + juri code → role picker in `js/app.js`.
4. `netlify/functions/juri-login.js` + `package.json` (firebase-admin).
5. `firestore.rules` + `firestore.indexes.json`.
6. `netlify.toml` (publish `public`, functions dir, headers, redirects).
7. Build step that copies app files into `public/` and injects public Firebase config from env.
8. `.env.example`, `.gitignore`, `SETUP.md`, updated `README.md`.
9. `assets/` emptied (kept folder with `.gitkeep`).
