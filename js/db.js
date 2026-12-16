// Operasi data Cosmetic Loyalty Card — Firestore (online, multi-perangkat).
// Semua fungsi mempertahankan nama & tanda tangan lama agar UI tidak berubah.
import { doc, runTransaction } from "firebase/firestore";
import { DEFAULT_STORE_SETTINGS } from "./config.js";
import { generateUniqueCustomerCode, normalizeCustomerCode } from "./utils.js";
import { getCurrentUser } from "./auth.js";
import { getCurrentUserClaims } from "./firebase.js";
import {
  getDbOrThrow,
  readSettingsDoc,
  writeSettingsDoc,
  readStaffDoc,
  listStaffDocs,
  writeStaffDoc,
  readCustomerDoc,
  listCustomerDocs,
  searchCustomerDocsByName,
  writeCustomerDoc,
  deleteCustomerDoc,
  writeCustomerPrivateDoc,
  deleteCustomerPrivateDoc,
  readCodeDoc,
  writeCodeDoc,
  deleteCodeDoc,
  readTransactionDoc,
  listTransactionsByCustomer,
  listAllTransactions,
  listRewardDocs,
  writeRewardDoc,
  ensureDefaultStore
} from "./store.js";

function mapFriendlyError(err) {
  const msg = String(err?.message || err || "");
  if (msg.includes("Batas waktu pembatalan kasir")) return msg;
  if (msg.includes("sudah dapat stempel hari ini")) return "Pelanggan ini sudah dapat stempel hari ini.";
  if (msg.includes("akun sendiri")) return "Tidak bisa memberi stempel ke akun sendiri.";
  if (msg.includes("belum punya voucher")) return "Pelanggan belum punya voucher.";
  if (msg.includes("PERMISSION_DENIED") || msg.includes("permission-denied") || msg.includes("insufficient permissions") || msg.includes("Missing or insufficient permissions")) {
    return "Aksi ditolak oleh aturan keamanan toko. Pastikan akun dan syarat transaksi sudah sesuai.";
  }
  if (msg.includes("UNAVAILABLE") || msg.includes("network") || msg.includes("Koneksi lemah") || msg.includes("offline")) {
    return "Koneksi lemah — periksa sinyal, lalu coba lagi.";
  }
  if (msg.includes("Firebase belum dikonfigurasi")) return msg;
  return msg || "Terjadi kendala saat menghubungi server. Silakan coba lagi.";
}

function toEpochMillis(tsOrVal) {
  if (!tsOrVal) return 0;
  if (typeof tsOrVal === "number") return tsOrVal;
  if (typeof tsOrVal.toMillis === "function") return tsOrVal.toMillis();
  if (typeof tsOrVal.seconds === "number") return tsOrVal.seconds * 1000;
  const parsed = Date.parse(String(tsOrVal));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function getWibDateKey(epochMillis) {
  if (!epochMillis) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date(epochMillis));
  } catch (e) {
    const wibMs = epochMillis + 7 * 3600 * 1000;
    return new Date(wibMs).toISOString().slice(0, 10);
  }
}

function requireUser() {
  const user = getCurrentUser();
  if (!user) throw new Error("Silakan masuk dengan Google terlebih dahulu.");
  return user;
}

async function callerIdentity() {
  const user = requireUser();
  const claims = user.claims || (await getCurrentUserClaims());
  return { user, claims };
}

// Peran dari klaim server + dokumen staff Firestore.
export async function resolveRole() {
  const { user, claims } = await callerIdentity();
  const isClaimSuper = claims.superAdmin === true;
  const claimRole = claims.role === "admin" || claims.role === "cashier" ? claims.role : null;

  if (isClaimSuper) {
    return { role: "admin", isSuperAdmin: true, active: true, name: user.displayName || "Super Admin" };
  }

  if (user.email) {
    try {
      const staff = await readStaffDoc(user.email);
      if (staff && staff.active === true) {
        const superAdmin = staff.isSuperAdmin === true;
        const role = superAdmin ? "admin" : staff.role === "admin" ? "admin" : "cashier";
        return { role, isSuperAdmin: superAdmin, active: true, name: staff.name || "" };
      }
    } catch (e) {}
  }

  if (claimRole) {
    return { role: claimRole, isSuperAdmin: false, active: true, name: user.displayName || "" };
  }

  return { role: "customer", isSuperAdmin: false, active: false };
}

function profileFromCustomer(customer) {
  if (!customer) return null;
  return {
    ...customer,
    id: customer.uid,
    createdAtMillis: toEpochMillis(customer.createdAt),
    lastStampAtMillis: toEpochMillis(customer.lastStampAt)
  };
}

export async function fetchStoreSettings() {
  try {
    const settings = await readSettingsDoc();
    if (!settings) return { ...DEFAULT_STORE_SETTINGS };
    return { ...DEFAULT_STORE_SETTINGS, ...settings };
  } catch (err) {
    return { ...DEFAULT_STORE_SETTINGS };
  }
}

export async function fetchCallerStaffRole(email) {
  try {
    return await resolveRole();
  } catch (err) {
    return { role: "customer", isSuperAdmin: false, active: false };
  }
}

export async function bootstrapAdminStoreSetup() {
  try {
    const role = await resolveRole();
    if (!role.isSuperAdmin && role.role !== "admin") {
      throw new Error("Hanya Super Admin yang dapat menyiapkan pengaturan toko.");
    }
    await ensureDefaultStore();
    return await fetchStoreSettings();
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchCustomerProfile(uid) {
  try {
    if (!uid) return null;
    const customer = await readCustomerDoc(uid);
    return profileFromCustomer(customer);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function registerNewCustomer(fullName) {
  const cleanName = String(fullName || "").trim();
  if (cleanName.length < 2 || cleanName.length > 60) {
    throw new Error("Nama lengkap harus diisi antara 2 hingga 60 karakter.");
  }
  try {
    const user = requireUser();
    const existing = await readCustomerDoc(user.uid);
    if (existing) return profileFromCustomer(existing);

    const settings = await fetchStoreSettings();
    let code = "";
    for (let i = 0; i < 5; i++) {
      const candidate = generateUniqueCustomerCode();
      const existingCode = await readCodeDoc(candidate);
      if (!existingCode) {
        code = candidate;
        break;
      }
    }
    if (!code) throw new Error("Gagal membuat kode unik pelanggan.");

    const now = Date.now();
    await writeCustomerDoc(user.uid, {
      uid: user.uid,
      name: cleanName,
      nameLower: cleanName.toLowerCase(),
      email: (user.email || "").toLowerCase(),
      uniqueCode: code,
      stamps: 0,
      cardTarget: Number(settings.stampTarget) || 10,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 0,
      cardTheme: "crimson",
      createdAt: now
    }, false);
    await writeCustomerPrivateDoc(user.uid, {
      uid: user.uid,
      email: (user.email || "").toLowerCase(),
      consentAt: now,
      consentVersion: "v3.1"
    }, false);
    await writeCodeDoc(code, { uid: user.uid, createdAt: now });
    return profileFromCustomer(await readCustomerDoc(user.uid));
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function saveCustomerCardTheme(theme) {
  try {
    const user = requireUser();
    const existing = await readCustomerDoc(user.uid);
    if (existing) {
      await writeCustomerDoc(user.uid, { cardTheme: theme });
    }
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function lookupCustomerByCode(rawCode) {
  const code = normalizeCustomerCode(rawCode);
  if (!code || code.length !== 9) {
    throw new Error("Kode tidak ditemukan. Cek lagi atau minta pelanggan memperbesar QR-nya.");
  }
  try {
    const codeDoc = await readCodeDoc(code);
    const customer = codeDoc ? await readCustomerDoc(codeDoc.uid) : null;
    if (!customer) {
      throw new Error("Kode tidak ditemukan. Cek lagi atau minta pelanggan memperbesar QR-nya.");
    }
    return profileFromCustomer(customer);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function searchCustomersByPrefix(prefix) {
  try {
    const cleanPrefix = String(prefix || "").trim().toLowerCase();
    if (!cleanPrefix) return [];
    const rows = await searchCustomerDocsByName(cleanPrefix, 20);
    return rows.map(profileFromCustomer);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function giveStampToCustomer(customerUid) {
  try {
    const { user } = await callerIdentity();
    const callerRole = await resolveRole();
    if (!callerRole.active) {
      throw new Error("Akun ini tidak punya akses kasir. Masuk dengan akun staf toko.");
    }
    if (customerUid === user.uid) {
      throw new Error("Tidak bisa memberi stempel ke akun sendiri.");
    }

    const db = getDbOrThrow();
    const settings = await fetchStoreSettings();
    const result = await runTransaction(db, async (tx) => {
      const customerRef = doc(db, "customers", customerUid);
      const customerSnap = await tx.get(customerRef);
      if (!customerSnap.exists()) throw new Error("Data pelanggan tidak ditemukan.");
      const customer = customerSnap.data();

      const lastStampMs = toEpochMillis(customer.lastStampAt);
      if (lastStampMs > 0) {
        const nowMs = Date.now();
        if (settings.oneStampPerDay !== false) {
          if (getWibDateKey(lastStampMs) === getWibDateKey(nowMs)) {
            throw new Error("Pelanggan ini sudah dapat stempel hari ini.");
          }
        } else {
          const elapsedSec = Math.floor((nowMs - lastStampMs) / 1000);
          const cooldown = Number(settings.cooldownSeconds || 60);
          if (elapsedSec < cooldown) {
            throw new Error(`Mohon tunggu ${cooldown - elapsedSec} detik sebelum memberi stempel lagi.`);
          }
        }
      }

      const currentStamps = Number(customer.stamps || 0);
      const currentTarget = Number(customer.cardTarget || settings.stampTarget || 10);
      const isFullCard = currentStamps === currentTarget - 1;
      const newStamps = isFullCard ? 0 : currentStamps + 1;
      const completedDelta = isFullCard ? 1 : 0;
      const vouchersDelta = isFullCard ? 1 : 0;
      const newCardTarget = isFullCard ? Number(settings.stampTarget || 10) : currentTarget;
      const txId = `tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = Date.now();

      tx.update(customerRef, {
        stamps: newStamps,
        cardTarget: newCardTarget,
        completedCards: Number(customer.completedCards || 0) + completedDelta,
        availableVouchers: Number(customer.availableVouchers || 0) + vouchersDelta,
        totalStamps: Number(customer.totalStamps || 0) + 1,
        lastStampAt: now,
        lastTxId: txId
      });

      tx.set(doc(db, "transactions", txId), {
        id: txId,
        customerUid,
        customerCode: customer.uniqueCode,
        staffEmail: (user.email || "").trim().toLowerCase(),
        type: "stamp",
        minSpendSnapshot: Number(settings.minSpend || 85000),
        stampsDelta: 1,
        vouchersDelta,
        completedCardsDelta: completedDelta,
        stampsBefore: currentStamps,
        cardTargetBefore: currentTarget,
        ...(lastStampMs > 0 ? { lastStampAtBefore: lastStampMs } : {}),
        createdAt: now
      });

      return {
        txId,
        isFullCard,
        newStamps,
        cardTarget: newCardTarget,
        availableVouchers: Number(customer.availableVouchers || 0) + vouchersDelta,
        completedCards: Number(customer.completedCards || 0) + completedDelta
      };
    });
    return result;
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function undoCustomerLastStamp(customerUid) {
  try {
    const { user } = await callerIdentity();
    if (customerUid === user.uid) {
      throw new Error("Tidak bisa membatalkan transaksi akun sendiri.");
    }
    const callerRole = await resolveRole();
    if (!callerRole.active) {
      throw new Error("Akun ini tidak punya akses kasir. Masuk dengan akun staf toko.");
    }

    const settings = await fetchStoreSettings();
    const db = getDbOrThrow();
    return await runTransaction(db, async (tx) => {
      const customerRef = doc(db, "customers", customerUid);
      const customerSnap = await tx.get(customerRef);
      if (!customerSnap.exists()) throw new Error("Pelanggan tidak ditemukan.");
      const customer = customerSnap.data();

      const refTxId = customer.lastTxId;
      if (!refTxId) throw new Error("Tidak ada transaksi terakhir yang bisa dibatalkan.");
      if (String(refTxId).startsWith("void_")) {
        throw new Error("Transaksi terakhir sudah dibatalkan sebelumnya.");
      }

      const refData = await readTransactionDoc(refTxId);
      if (!refData || refData.type !== "stamp") {
        throw new Error("Hanya transaksi stempel terakhir yang bisa dibatalkan.");
      }

      const undoWindowMinutes = Number(settings.undoWindowMinutes || 10);
      if (callerRole.role !== "admin" && !callerRole.isSuperAdmin) {
        const txCreatedMs = toEpochMillis(refData.createdAt);
        if (txCreatedMs > 0) {
          const elapsedSeconds = (Date.now() - txCreatedMs) / 1000;
          if (elapsedSeconds > undoWindowMinutes * 60) {
            throw new Error(
              `Batas waktu pembatalan kasir (${undoWindowMinutes} menit) sudah habis. Silakan hubungi Admin toko.`
            );
          }
        }
      }

      const stampsBefore = Number(refData.stampsBefore || 0);
      const cardTargetBefore = Number(refData.cardTargetBefore || customer.cardTarget || 10);
      const vouchersDelta = Number(refData.vouchersDelta || 0);
      const completedDelta = Number(refData.completedCardsDelta || 0);
      const lastStampAtBefore = refData.lastStampAtBefore || null;

      if (Number(customer.availableVouchers || 0) < vouchersDelta) {
        throw new Error("Voucher dari kartu penuh sudah ditukar sehingga stempel tidak bisa dibatalkan.");
      }

      const voidTxId = `void_${refTxId}`;
      const now = Date.now();
      tx.update(customerRef, {
        stamps: stampsBefore,
        cardTarget: cardTargetBefore,
        completedCards: Number(customer.completedCards || 0) - completedDelta,
        availableVouchers: Number(customer.availableVouchers || 0) - vouchersDelta,
        totalStamps: Math.max(0, Number(customer.totalStamps || 1) - 1),
        lastStampAt: lastStampAtBefore,
        lastTxId: voidTxId
      });

      tx.set(doc(db, "transactions", voidTxId), {
        id: voidTxId,
        customerUid,
        customerCode: customer.uniqueCode,
        staffEmail: (user.email || "").trim().toLowerCase(),
        type: "void",
        stampsDelta: -1,
        vouchersDelta: -vouchersDelta,
        completedCardsDelta: -completedDelta,
        refTxId,
        createdAt: now
      });

      return {
        voidTxId,
        stamps: stampsBefore,
        availableVouchers: Number(customer.availableVouchers || 0) - vouchersDelta
      };
    });
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function redeemCustomerVoucher(customerUid, rewardId, rewardTitle) {
  try {
    const { user } = await callerIdentity();
    if (customerUid === user.uid) {
      throw new Error("Tidak bisa menukar hadiah untuk akun sendiri.");
    }
    const callerRole = await resolveRole();
    if (!callerRole.active) {
      throw new Error("Akun ini tidak punya akses kasir. Masuk dengan akun staf toko.");
    }

    const db = getDbOrThrow();
    return await runTransaction(db, async (tx) => {
      const customerRef = doc(db, "customers", customerUid);
      const customerSnap = await tx.get(customerRef);
      if (!customerSnap.exists()) throw new Error("Pelanggan tidak ditemukan.");
      const customer = customerSnap.data();
      if (Number(customer.availableVouchers || 0) < 1) {
        throw new Error("Pelanggan belum punya voucher.");
      }

      const txId = `tx_redeem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const now = Date.now();
      tx.update(customerRef, {
        availableVouchers: Number(customer.availableVouchers || 0) - 1,
        redeemedCount: Number(customer.redeemedCount || 0) + 1,
        lastTxId: txId
      });
      tx.set(doc(db, "transactions", txId), {
        id: txId,
        customerUid,
        customerCode: customer.uniqueCode,
        staffEmail: (user.email || "").trim().toLowerCase(),
        type: "redeem_voucher",
        stampsDelta: 0,
        vouchersDelta: -1,
        completedCardsDelta: 0,
        rewardId: String(rewardId || ""),
        rewardTitle: String(rewardTitle || "").slice(0, 60),
        createdAt: now
      });

      return {
        txId,
        availableVouchers: Number(customer.availableVouchers || 0) - 1,
        redeemedCount: Number(customer.redeemedCount || 0) + 1
      };
    });
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchCustomerTransactions(customerUid) {
  try {
    if (!customerUid) return [];
    const rows = await listTransactionsByCustomer(customerUid, 50);
    return rows.map((tx) => ({ ...tx, createdAtMillis: toEpochMillis(tx.createdAt) }));
  } catch (err) {
    return [];
  }
}

export async function fetchActiveRewards() {
  try {
    const rows = await listRewardDocs();
    return rows
      .filter((rw) => rw.active === true)
      .sort((a, b) => Number(a.sortOrder || 99) - Number(b.sortOrder || 99));
  } catch (err) {
    return [];
  }
}

export async function fetchAllRewardsAdmin() {
  try {
    const rows = await listRewardDocs();
    return rows.sort((a, b) => Number(a.sortOrder || 99) - Number(b.sortOrder || 99));
  } catch (err) {
    return [];
  }
}

export async function saveRewardItem(reward) {
  try {
    const id = String(reward?.rewardId || reward?.id || "").trim() || `reward_${Date.now()}`;
    await writeRewardDoc(id, {
      title: String(reward.title || "").trim().slice(0, 60),
      description: String(reward.description || "").trim().slice(0, 200),
      icon: String(reward.icon || "🎁").trim() || "🎁",
      active: Boolean(reward.active),
      sortOrder: Number(reward.sortOrder || 10),
      updatedAt: Date.now()
    });
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function updateStoreSettingsAdmin(settingsPayload) {
  try {
    const callerRole = await resolveRole();
    if (!callerRole.isSuperAdmin) {
      throw new Error("Hanya Super Admin utama yang dapat mengubah pengaturan dan minimal belanja toko.");
    }
    const current = (await readSettingsDoc()) || {};
    await writeSettingsDoc({ ...current, ...settingsPayload, updatedAt: Date.now() });
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchAllStaffAdmin() {
  try {
    const rows = await listStaffDocs();
    return rows
      .map((d) => {
        const em = String(d.email || d.id || "").trim().toLowerCase();
        return {
          ...d,
          id: em,
          email: em,
          role: d.isSuperAdmin ? "admin" : d.role || "cashier",
          active: Boolean(d.active),
          isSuperAdmin: Boolean(d.isSuperAdmin)
        };
      })
      .sort((a, b) => {
        if (Boolean(b.isSuperAdmin) !== Boolean(a.isSuperAdmin)) return b.isSuperAdmin ? 1 : -1;
        if ((b.role === "admin") !== (a.role === "admin")) return b.role === "admin" ? 1 : -1;
        return String(a.email).localeCompare(String(b.email));
      });
  } catch (err) {
    return [];
  }
}

export async function saveStaffMemberAdmin(staffPayload) {
  try {
    const callerRole = await resolveRole();
    if (!callerRole.active) throw new Error("Akun ini tidak punya akses admin.");

    const cleanEmail = String(staffPayload?.email || "").trim().toLowerCase();
    const targetRole = staffPayload?.role === "admin" ? "admin" : "cashier";
    const active = Boolean(staffPayload?.active);
    const cleanName = String(staffPayload?.name || "").trim().slice(0, 60);

    if (!cleanEmail.includes("@") || cleanEmail.length < 5 || cleanEmail.length > 120) {
      throw new Error("Format email staf tidak valid.");
    }
    const existingData = await readStaffDoc(cleanEmail);
    if (existingData?.isSuperAdmin && (!active || targetRole !== "admin")) {
      throw new Error("Akun Super Admin utama tidak dapat dinonaktifkan atau diturunkan perannya.");
    }
    if (cleanEmail === (getCurrentUser()?.email || "").trim().toLowerCase() && (!active || targetRole !== "admin")) {
      throw new Error("Admin tidak bisa menonaktifkan atau menurunkan peran dirinya sendiri.");
    }
    if (targetRole === "admin" && !callerRole.isSuperAdmin) {
      throw new Error("Hanya Super Admin yang dapat menambahkan atau menetapkan Admin baru. Admin biasa dapat menambahkan Kasir.");
    }

    if (existingData) {
      if (!callerRole.isSuperAdmin && existingData.role === "admin") {
        throw new Error("Hanya Super Admin yang dapat mengubah status sesama Admin.");
      }
      await writeStaffDoc(cleanEmail, {
        ...existingData,
        name: cleanName || existingData.name || cleanEmail.split("@")[0],
        role: targetRole,
        active,
        updatedAt: Date.now()
      });
    } else {
      await writeStaffDoc(cleanEmail, {
        email: cleanEmail,
        name: cleanName || cleanEmail.split("@")[0],
        role: targetRole,
        active,
        isSuperAdmin: false,
        addedAt: Date.now(),
        addedBy: (getCurrentUser()?.email || "").toLowerCase()
      });
    }
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function deleteCustomerAdmin(customerUid, uniqueCode) {
  try {
    const callerRole = await resolveRole();
    const user = getCurrentUser();
    if (user?.uid !== customerUid && !callerRole.isSuperAdmin) {
      throw new Error("Hanya Super Admin utama yang dapat menghapus data pelanggan.");
    }
    await deleteCustomerDoc(customerUid);
    await deleteCustomerPrivateDoc(customerUid);
    if (uniqueCode) await deleteCodeDoc(uniqueCode);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchAdminDashboardBundle() {
  try {
    const customers = (await listCustomerDocs(500)).map((d) => ({
      ...d,
      uid: d.uid || d.id,
      email: d.email || "",
      createdAtMillis: toEpochMillis(d.createdAt),
      lastStampAtMillis: toEpochMillis(d.lastStampAt)
    }));

    const transactions = (await listAllTransactions(400)).map((d) => ({
      ...d,
      createdAtMillis: toEpochMillis(d.createdAt)
    }));

    return { customers, transactions, fetchedAtMillis: Date.now() };
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}
