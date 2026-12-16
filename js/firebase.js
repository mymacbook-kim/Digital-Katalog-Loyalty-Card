// Inisialisasi Firebase (client-side) untuk Cosmetic Loyalty Card.
// Konfigurasi di-inject ke window.__FIREBASE_CONFIG__ oleh build (scripts/build-public.js)
// dari environment variabel Netlify. apiKey sengaja publik (desain Firebase);
// Firrance/data dilindungi oleh firestore.rules, bukan oleh rahasia di bundle.
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCustomToken,
  onAuthStateChanged,
  signOut
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

let app = null;
let auth = null;
let db = null;
let initialized = false;

export function initFirebase() {
  if (initialized) return { auth, db };
  const cfg = window.__FIREBASE_CONFIG__ || {};
  const required = [
    "apiKey",
    "authDomain",
    "projectId",
    "storageBucket",
    "messagingSenderId",
    "appId"
  ];
  const missing = required.filter((k) => !cfg[k]);
  if (missing.length > 0) {
    console.warn("Firebase config belum lengkap:", missing.join(", "));
    // Biarkan aplikasi tetap berjalan dengan mode terbatas (offline/PWA shell).
    initialized = true;
    return { auth: null, db: null };
  }
  app = initializeApp(cfg);
  auth = getAuth(app);
  db = getFirestore(app);
  initialized = true;
  return { auth, db };
}

export function getFirebase() {
  if (!initialized) initFirebase();
  return { auth, db };
}

export const googleProvider = new GoogleAuthProvider();

export async function signInWithGoogle() {
  if (!auth) throw new Error("Firebase Auth belum diinisialisasi.");
  const result = await signInWithPopup(auth, googleProvider);
  return userToAppUser(result.user);
}

export async function signInWithJuriToken(token) {
  if (!auth) throw new Error("Firebase Auth belum diinisialisasi.");
  const result = await signInWithCustomToken(auth, token);
  return userToAppUser(result.user);
}

async function userToAppUser(user) {
  let claims = {};
  try {
    const tokenResult = await user.getIdTokenResult();
    claims = tokenResult.claims || {};
  } catch (e) {}
  return {
    uid: user.uid,
    email: user.email || "",
    displayName: user.displayName || (claims.juri ? "Juri" : ""),
    emailVerified: Boolean(user.emailVerified),
    claims
  };
}

export async function signOutAccount() {
  if (!auth) return;
  await signOut(auth);
}

export function subscribeAuthState(callback) {
  if (!auth) {
    // Tidak ada auth — panggil sekali dengan null untuk rendering landing.
    Promise.resolve().then(() => callback(null));
    return () => {};
  }
  return onAuthStateChanged(auth, async (user) => {
    if (!user) {
      callback(null);
      return;
    }
    callback(await userToAppUser(user));
  });
}

export async function getCurrentUserClaims() {
  if (!auth || !auth.currentUser) return {};
  try {
    const tokenResult = await auth.currentUser.getIdTokenResult();
    return tokenResult.claims || {};
  } catch (e) {
    return {};
  }
}

export function getCurrentUser() {
  if (!auth) return null;
  const user = auth.currentUser;
  if (!user) return null;
  return {
    uid: user.uid,
    email: user.email || "",
    displayName: user.displayName || "",
    emailVerified: Boolean(user.emailVerified)
  };
}
