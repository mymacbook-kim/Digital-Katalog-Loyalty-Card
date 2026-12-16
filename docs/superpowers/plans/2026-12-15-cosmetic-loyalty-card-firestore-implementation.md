# Cosmetic Loyalty Card — Firestore Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (native, single session) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate Digital-Katalog-Loyalty-Card from `localStorage` demo to Firestore on Firebase Auth, rebrand to "Cosmetic Loyalty Card", add a server-side juri code gate (`kode-juri-rahasia`) with role picker (Admin/Kasir/Customer) deploying from `public/` to Netlify.

**Architecture:** Static SPA + Netlify Functions for juri login (server-side code validation + Firebase custom token minting via Admin SDK); Firestore as data layer; public/ is the publish folder; secrets only in Netlify env, never in bundle.

**Tech Stack:** Vanilla JS ES modules, Firebase JS SDK (web compat v9 modular style), firebase-admin (Netlify Functions), Firestore Security Rules, Netlify Functions + hosting (publish: public).

**Spec:** `docs/superpowers/specs/2026-12-15-cosmetic-loyalty-card-firestore-design.md`

## Global Constraints (copied verbatim from spec)

- Publish folder is `public/` to Netlify.
- No secret in client bundle: `kode-juri-rahasia` validated server-side via function; service account only in Netlify env.
- Juri = Super Admin penuh when code valid; chooses Admin/Kasir/Customer.
- Super Admin resolved from Firestore `staff` docs (no hardcoded emails).
- `assets/` left empty for user images/logos (keep folder with `.gitkeep`).
- Firebase `apiKey` is intentionally public (client config only); Firestore rules protect data.
- Do not remove existing features (3D card, stamps, vouchers, cashier, admin dashboard, PWA).

## Review Focus

| Input / condition | Expected behavior | Owning task |
| --- | --- | --- |
| Juri code `kode-juri-rahasia` typed by unknown user on landing | Server function returns custom token with `role: admin, superAdmin: true, juri: true`; wrong code -> 403 | Task 7 |
| Wrong / missing code | 403 JSON, no token, nothing secret in bundle | Task 7 |
| Customer signs in via Google | Gets `role: customer`, registration profile written to Firestore `customers` | Tasks 4, 6 |
| Cashier clicks "give stamp" | Writes `transactions` doc; `customers.stamps` incremented; daily rule enforced | Tasks 4, 5 |
| Super Admin updates store settings | Writes `settings/store` doc only if `superAdmin` claim | Tasks 4, 5 |
| app loads offline / no network | Falls back gracefully (PWA shell still works, data writes fail with toast) | Task 8 |
| `assets/` empty | No 404-breaking image refs; placeholder alt text, no build failure | Task 1 |

## Plan (files + tasks)

### Task 1: Rebrand + empty assets + shell config

**Files:**
- Create: `public/.gitkeep`
- Create: `assets/.gitkeep`
- Modify: `index.html` (title, meta, alt text, no image file dependency changes)
- Modify: `manifest.json` (name/short_name/description → Cosmetic Loyalty Card)
- Modify: `js/config.js` (DEFAULT_STORE_SETTINGS.storeName → "Cosmetic Loyalty Card", remove hardcoded SUPER_ADMIN_EMAILS)
- Create: `.env.example` (FIREBASE_API_KEY etc. placeholders + JURI_CODE=kode-juri-rahasia)
- Create: `.gitignore` (`.env`, `node_modules/`, `public/build*`, `*.log`, `.DS_Store`)
- Create: `package.json` (firebase + firebase-admin deps)

**Interfaces:** N/A (setup)

- [ ] Step: create files & edits above
- [ ] Verify: `assets/` contains only `.gitkeep`; no committed secret strings

### Task 2: Firebase client module + rewritten auth

**Files:**
- Create: `js/firebase.js` (init Firebase app from runtime `window.__FIREBASE_CONFIG__`, export `auth`, `db`, `signInWithGoogle`, `onAuthState`)
- Modify: `js/auth.js` (replace simulated picker with Firebase Auth Google provider; export same shape: `subscribeAuthState`, `signInWithGooglePopup`, `signOutAccount`, `getCurrentUser`)
- Modify: `js/app.js` (inject Firebase config script tag placeholder; call firebase init; keep router shape)

**Interfaces:**
- Consumes: `window.__FIREBASE_CONFIG__` set by build at deploy time
- Produces: `signInWithGooglePopup()` -> `{uid, email, displayName, emailVerified}`; `getCurrentUser()`

- [ ] Step: write `js/firebase.js`
- [ ] Step: rewrite `js/auth.js`
- [ ] Step: wire init into `js/app.js`
- [ ] Verify: module imports without error in browser ES module context

### Task 3: Firestore security rules + indexes

**Files:**
- Create: `firestore.rules` (roles by custom claim: superAdmin full, staff read/write per role, customers owner/staff, transactions staff-create)
- Create: `firestore.indexes.json`

**Interfaces:** N/A (deployed to Firebase console separately)

- [ ] Step: write rules & indexes
- [ ] Verify: rules compile conceptually (no syntax error) — noted for manual Firebase console deploy

### Task 4: Firestore store layer (settings, staff, customers, codes)

**Files:**
- Rewrite: `js/store.js` (Firestore-backed `readStore`/`writeStore` replaced by collection accessors; keep `DEMO_ACCOUNTS` removed; keep seed shape as function `buildSeed()` only for offline fallback)
- Rewrite: `js/db.js` (same exported signatures as today: `fetchStoreSettings`, `fetchCallerStaffRole`, `bootstrapAdminStoreSetup`, `fetchCustomerProfile`, `registerNewCustomer`, `saveCustomerCardTheme`, `lookupCustomerByCode`, `searchCustomersByPrefix`, `giveStampToCustomer`, `undoCustomerLastStamp`, `redeemCustomerVoucher`, `fetchCustomerTransactions`, `fetchActiveRewards`, `fetchAllRewardsAdmin`, `saveRewardItem`, `updateStoreSettingsAdmin`, `fetchAllStaffAdmin`, `saveStaffMemberAdmin`, `deleteCustomerAdmin`, `fetchAdminDashboardBundle`) — backed by Firestore

**Interfaces:**
- Consumes: `db` from `js/firebase.js`
- Produces: same promise-based API signatures as existing `js/db.js` (so UI files don't change)

- [ ] Step: rewrite `js/store.js` Firestore accessors
- [ ] Step: rewrite `js/db.js` keeping signatures
- [ ] Verify: `import { fetchStoreSettings }` style calls still resolve

### Task 5: Role resolution from Firestore staff docs

**Files:**
- Modify: `js/db.js` (`fetchCallerStaffRole`, `roleForEmail`) — resolve `role`/`isSuperAdmin` from Firestore `staff/{email}` doc; treat super-admin staff doc as full access

**Interfaces:** Consumes `staff/{email}` doc; produces `{ role, isSuperAdmin, active, name }`

- [ ] Step: implement Firestore staff resolution
- [ ] Verify: `roleForEmail(superAdminEmail)` -> `{role:'admin', isSuperAdmin:true}`

### Task 6: Landing view + juri role picker + router integration

**Files:**
- Modify: `js/app.js` (add `renderLandingScreen()` with Google login + "Masuk dengan kode juri" input calling `netlify/functions/juri-login`; on valid token set session & role; role picker Admin/Kasir/Customer)
- Create: `netlify/functions/juri-login.js` (validate `JURI_CODE` env, mint Firebase custom token with admin claims via Admin SDK, return token; dev fallback with `VITE_DEV_JURI_CODE`)
- Create: `netlify.toml` (publish `public`, functions `netlify/functions`, headers, SPA redirect)
- Create: `package.json` functions dependency `firebase-admin` (in netlify/functions or root — Netlify bundles root)

**Interfaces:**
- `juri-login` POST `{ code }` -> 200 `{ token }` or 403 `{ error }`
- App: after token, sign in via `auth.signInWithCustomToken`, then router

- [ ] Step: write `netlify/functions/juri-login.js`
- [ ] Step: add landing view + role picker to `js/app.js`
- [ ] Step: write `netlify.toml`
- [ ] Verify: functions folder structure valid for Netlify

### Task 7: Build step that assembles `public/`

**Files:**
- Create: `scripts/build-public.js` (copy index.html, css/, js/, icons/, sw.js, manifest.json, _headers into `public/`; inject `window.__FIREBASE_CONFIG__` from env; leave `assets/` empty except `.gitkeep`)
- Modify: `package.json` add `build` script
- Modify: `index.html` (load config inline script placeholder replaced at build)

**Interfaces:** env `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID` -> `public/` bundle

- [ ] Step: write build script + package.json script
- [ ] Verify: `npm run build` produces `public/index.html` with config injected, `assets/` empty

### Task 8: PWA/offline + README + SETUP docs

**Files:**
- Modify: `sw.js` (cache public assets; no secret)
- Modify: `README.md` (rebrand + new run/deploy steps)
- Create: `SETUP.md` (juri + Firebase + Netlify step-by-step for judges)
- Create: `netlify.toml` already done; document env vars to set in Netlify UI

**Interfaces:** N/A

- [ ] Step: update sw, README, SETUP
- [ ] Verify: build + local serve of `public/` works

## Execution method: Native

I implement every task myself; one final review of the whole branch at the end.

## Self-review against spec

Spec coverage:
- Firestore migration → Tasks 2–5 ✓
- Google Auth → Task 2 ✓
- Juri code + role picker, Super Admin penuh → Tasks 6, 7 ✓
- Rebrand "Cosmetic Loyalty Card" → Task 1 ✓
- `assets/` empty → Task 1 ✓
- Secrets safe (server-side code, .env, .gitignore) → Tasks 1, 6, 7 ✓
- Deploy `public/` to Netlify → Tasks 6, 7 ✓

No spec requirement lacks a task. Step sizes are small and checkable. Proportion is appropriate.

**Plan complete and saved. Please review the plan. Does it capture what you want?** If yes, I'll proceed with native execution, task by task.