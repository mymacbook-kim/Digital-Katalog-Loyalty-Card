// Lapisan akses Firestore untuk Cosmetic Loyalty Card.
// Semua data tersimpan di koleksi Firestore; tidak ada localStorage untuk data toko.
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  orderBy,
  limit
} from "firebase/firestore";
import { getFirebase } from "./firebase.js";
import { DEFAULT_STORE_SETTINGS } from "./config.js";

export function getDbOrThrow() {
  const { db } = getFirebase();
  if (!db) {
    throw new Error("Firebase belum dikonfigurasi. Periksa environment Netlify / .env lalu build ulang.");
  }
  return db;
}

export function serverAvailable() {
  const { db } = getFirebase();
  return Boolean(db);
}

// ---------- Settings ----------
export async function readSettingsDoc() {
  const db = getDbOrThrow();
  const snap = await getDoc(doc(db, "settings", "store"));
  if (!snap.exists()) return null;
  return snap.data();
}

export async function writeSettingsDoc(payload, merge = true) {
  const db = getDbOrThrow();
  await setDoc(doc(db, "settings", "store"), payload, { merge });
}

// ---------- Staff ----------
export function staffDocId(email) {
  return String(email || "").trim().toLowerCase();
}

export async function readStaffDoc(email) {
  const id = staffDocId(email);
  if (!id) return null;
  const db = getDbOrThrow();
  const snap = await getDoc(doc(db, "staff", id));
  return snap.exists() ? snap.data() : null;
}

export async function listStaffDocs() {
  const db = getDbOrThrow();
  const snap = await getDocs(collection(db, "staff"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function writeStaffDoc(email, data, merge = true) {
  const db = getDbOrThrow();
  await setDoc(doc(db, "staff", staffDocId(email)), data, { merge });
}

// ---------- Customers ----------
export async function readCustomerDoc(uid) {
  if (!uid) return null;
  const db = getDbOrThrow();
  const snap = await getDoc(doc(db, "customers", uid));
  return snap.exists() ? snap.data() : null;
}

export async function listCustomerDocs(max = 500) {
  const db = getDbOrThrow();
  const snap = await getDocs(query(collection(db, "customers"), limit(max)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function searchCustomerDocsByName(prefix, max = 20) {
  const db = getDbOrThrow();
  const clean = String(prefix || "").trim().toLowerCase();
  if (!clean) return [];
  const end = clean + "\uf8ff";
  const snap = await getDocs(
    query(
      collection(db, "customers"),
      where("nameLower", ">=", clean),
      where("nameLower", "<=", end),
      limit(max)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function writeCustomerDoc(uid, data, merge = true) {
  const db = getDbOrThrow();
  await setDoc(doc(db, "customers", uid), data, { merge });
}

export async function deleteCustomerDoc(uid) {
  const db = getDbOrThrow();
  await deleteDoc(doc(db, "customers", uid));
}

// ---------- Customer private ----------
export async function readCustomerPrivateDoc(uid) {
  if (!uid) return null;
  const db = getDbOrThrow();
  const snap = await getDoc(doc(db, "customerPrivate", uid));
  return snap.exists() ? snap.data() : null;
}

export async function writeCustomerPrivateDoc(uid, data, merge = true) {
  const db = getDbOrThrow();
  await setDoc(doc(db, "customerPrivate", uid), data, { merge });
}

export async function deleteCustomerPrivateDoc(uid) {
  const db = getDbOrThrow();
  await deleteDoc(doc(db, "customerPrivate", uid));
}

// ---------- Codes ----------
export function codeDocId(code) {
  return String(code || "").trim().toUpperCase();
}

export async function readCodeDoc(code) {
  const id = codeDocId(code);
  if (!id) return null;
  const db = getDbOrThrow();
  const snap = await getDoc(doc(db, "codes", id));
  return snap.exists() ? snap.data() : null;
}

export async function writeCodeDoc(code, data) {
  const db = getDbOrThrow();
  await setDoc(doc(db, "codes", codeDocId(code)), data);
}

export async function deleteCodeDoc(code) {
  const db = getDbOrThrow();
  await deleteDoc(doc(db, "codes", codeDocId(code)));
}

// ---------- Transactions ----------
export async function setTransactionDoc(txId, data) {
  const db = getDbOrThrow();
  await setDoc(doc(db, "transactions", txId), data);
}

export async function readTransactionDoc(txId) {
  const db = getDbOrThrow();
  const snap = await getDoc(doc(db, "transactions", txId));
  return snap.exists() ? snap.data() : null;
}

export async function listTransactionsByCustomer(customerUid, max = 50) {
  const db = getDbOrThrow();
  const snap = await getDocs(
    query(
      collection(db, "transactions"),
      where("customerUid", "==", customerUid),
      orderBy("createdAt", "desc"),
      limit(max)
    )
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listAllTransactions(max = 400) {
  const db = getDbOrThrow();
  const snap = await getDocs(
    query(collection(db, "transactions"), orderBy("createdAt", "desc"), limit(max))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// ---------- Rewards ----------
export async function listRewardDocs() {
  const db = getDbOrThrow();
  const snap = await getDocs(collection(db, "rewards"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function writeRewardDoc(rewardId, data, merge = true) {
  const db = getDbOrThrow();
  await setDoc(doc(db, "rewards", rewardId), data, { merge });
}

// ---------- Seed awal ----------
export const DEFAULT_REWARDS = [
  {
    id: "reward_lipcream",
    title: "Lip Cream Exclusive",
    description: "Gratis 1 Lip Cream pilihan warna favorit",
    icon: "💄",
    sortOrder: 1
  },
  {
    id: "reward_serum",
    title: "Brightening Facial Serum 20ml",
    description: "Gratis 1 botol Serum Pencerah Wajah",
    icon: "✨",
    sortOrder: 2
  },
  {
    id: "reward_voucher50k",
    title: "Potongan Belanja Rp 50.000",
    description: "Potongan langsung Rp 50.000 untuk transaksi berikutnya",
    icon: "🎁",
    sortOrder: 3
  },
  {
    id: "reward_pouch",
    title: "Luxury Velvet Cosmetic Pouch",
    description: "Tas kosmetik beludru eksklusif",
    icon: "👛",
    sortOrder: 4
  }
];

export async function ensureDefaultStore() {
  const settings = await readSettingsDoc();
  if (!settings) {
    await writeSettingsDoc({ ...DEFAULT_STORE_SETTINGS, updatedAt: Date.now() }, false);
  }
  const rewards = await listRewardDocs();
  if (rewards.length === 0) {
    await Promise.all(
      DEFAULT_REWARDS.map((rw) =>
        writeRewardDoc(rw.id, {
          title: rw.title,
          description: rw.description,
          icon: rw.icon,
          active: true,
          sortOrder: rw.sortOrder,
          updatedAt: Date.now()
        })
      )
    );
  }
}

// (ensureDefaultStore sudah diekspor di atas)
