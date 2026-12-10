// Operasi data versi demo — seluruhnya berjalan di localStorage browser (tanpa Firebase).
import { DEFAULT_STORE_SETTINGS, SUPER_ADMIN_EMAILS, isSuperAdminEmail } from "./config.js";
import { generateUniqueCustomerCode, normalizeCustomerCode } from "./utils.js";
import { readStore, writeStore } from "./store.js";
import { getCurrentUser } from "./auth.js";

function mapFriendlyError(err) {
  const msg = String(err?.message || err || "");
  if (msg.includes("Batas waktu pembatalan kasir")) {
    return msg;
  }
  if (msg.includes("sudah dapat stempel hari ini")) {
    return "Pelanggan ini sudah dapat stempel hari ini.";
  }
  if (msg.includes("akun sendiri")) {
    return "Tidak bisa memberi stempel ke akun sendiri.";
  }
  if (msg.includes("belum punya voucher")) {
    return "Pelanggan belum punya voucher.";
  }
  if (msg.includes("PERMISSION_DENIED") || msg.includes("permission-denied") || msg.includes("insufficient permissions")) {
    return "Aksi ditolak oleh aturan keamanan toko. Pastikan akun dan syarat transaksi sudah sesuai.";
  }
  if (msg.includes("UNAVAILABLE") || msg.includes("network") || msg.includes("Koneksi lemah")) {
    return "Koneksi lemah — periksa sinyal, lalu coba lagi.";
  }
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

function profileFromCustomer(customer) {
  if (!customer) return null;
  return {
    ...customer,
    id: customer.uid,
    createdAtMillis: toEpochMillis(customer.createdAt),
    lastStampAtMillis: toEpochMillis(customer.lastStampAt)
  };
}

function roleForEmail(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const isSuper = isSuperAdminEmail(cleanEmail);
  if (isSuper) {
    return { role: "admin", isSuperAdmin: true, active: true, name: "Super Admin" };
  }
  const { staff } = readStore();
  const doc = staff[cleanEmail];
  if (doc && doc.active === true && (doc.role === "admin" || doc.role === "cashier")) {
    return { role: doc.role, isSuperAdmin: false, active: true, name: doc.name || "" };
  }
  return { role: "customer", isSuperAdmin: false, active: false };
}

export async function fetchStoreSettings() {
  try {
    const { settings } = readStore();
    return { ...DEFAULT_STORE_SETTINGS, ...(settings || {}) };
  } catch (err) {
    return { ...DEFAULT_STORE_SETTINGS };
  }
}

export async function fetchCallerStaffRole(email) {
  if (!email) return { role: "customer", isSuperAdmin: false, active: false };
  try {
    return roleForEmail(email);
  } catch (err) {
    return roleForEmail(email);
  }
}

export async function bootstrapAdminStoreSetup() {
  try {
    const user = requireUser();
    const email = (user.email || "").trim().toLowerCase();
    const store = readStore();
    if (isSuperAdminEmail(email)) {
      SUPER_ADMIN_EMAILS.forEach((superEmail, idx) => {
        if (!store.staff[superEmail]) {
          store.staff[superEmail] = {
            email: superEmail,
            name:
              superEmail === email && user.displayName?.trim().length >= 2
                ? user.displayName.trim()
                : `Super Admin ${idx + 1}`,
            role: "admin",
            active: true,
            addedAt: Date.now(),
            addedBy: email
          };
        }
      });
    }
    if (!store.settings) store.settings = { ...DEFAULT_STORE_SETTINGS, updatedAt: Date.now() };
    const rewardCount = Object.keys(store.rewards || {}).length;
    if (rewardCount === 0) {
      const defaults = [
        {
          id: "reward_lipcream",
          title: "Lip Cream Exclusive Nabila",
          description: "Gratis 1 Lip Cream Nabila pilihan warna favorit",
          icon: "💄",
          sortOrder: 1
        },
        {
          id: "reward_serum",
          title: "Brightening Facial Serum 20ml",
          description: "Gratis 1 botol Serum Pencerah Wajah Nabila",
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
          description: "Tas kosmetik beludru eksklusif edisi Nabila Gold",
          icon: "👛",
          sortOrder: 4
        }
      ];
      store.rewards = store.rewards || {};
      defaults.forEach((rw) => {
        store.rewards[rw.id] = {
          title: rw.title,
          description: rw.description,
          icon: rw.icon,
          active: true,
          sortOrder: rw.sortOrder,
          updatedAt: Date.now()
        };
      });
    }
    writeStore(store);
    return await fetchStoreSettings();
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchCustomerProfile(uid) {
  try {
    if (!uid) return null;
    const { customers } = readStore();
    return profileFromCustomer(customers[uid]);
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
    const store = readStore();
    if (store.customers[user.uid]) {
      return profileFromCustomer(store.customers[user.uid]);
    }
    const settings = await fetchStoreSettings();
    let code = "";
    for (let i = 0; i < 5; i++) {
      const candidate = generateUniqueCustomerCode();
      if (!store.codes[candidate]) {
        code = candidate;
        break;
      }
    }
    if (!code) throw new Error("Gagal membuat kode unik pelanggan.");

    const now = Date.now();
    store.customers[user.uid] = {
      uid: user.uid,
      name: cleanName,
      nameLower: cleanName.toLowerCase(),
      uniqueCode: code,
      stamps: 0,
      cardTarget: Number(settings.stampTarget) || 10,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 0,
      cardTheme: "crimson",
      createdAt: now
    };
    store.customerPrivate[user.uid] = {
      uid: user.uid,
      email: (user.email || "").toLowerCase(),
      consentAt: now,
      consentVersion: "v3.1"
    };
    store.codes[code] = { uid: user.uid, createdAt: now };
    writeStore(store);
    return profileFromCustomer(store.customers[user.uid]);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function saveCustomerCardTheme(theme) {
  try {
    const user = requireUser();
    const store = readStore();
    if (store.customers[user.uid]) {
      store.customers[user.uid].cardTheme = theme;
      writeStore(store);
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
    const store = readStore();
    const codeDoc = store.codes[code];
    const profile = codeDoc ? profileFromCustomer(store.customers[codeDoc.uid]) : null;
    if (!profile) {
      throw new Error("Kode tidak ditemukan. Cek lagi atau minta pelanggan memperbesar QR-nya.");
    }
    return profile;
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function searchCustomersByPrefix(prefix) {
  try {
    const cleanPrefix = String(prefix || "").trim().toLowerCase();
    if (!cleanPrefix) return [];
    const { customers } = readStore();
    return Object.values(customers)
      .filter((c) => String(c.nameLower || "").startsWith(cleanPrefix))
      .slice(0, 20)
      .map(profileFromCustomer);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function giveStampToCustomer(customerUid) {
  try {
    const user = requireUser();
    const staffEmail = (user.email || "").trim().toLowerCase();
    const callerRole = roleForEmail(staffEmail);
    if (!callerRole.active) {
      throw new Error("Akun ini tidak punya akses kasir. Masuk dengan akun staf toko.");
    }
    if (customerUid === user.uid) {
      throw new Error("Tidak bisa memberi stempel ke akun sendiri.");
    }

    const store = readStore();
    const customer = store.customers[customerUid];
    if (!customer) throw new Error("Data pelanggan tidak ditemukan.");
    const settings = { ...DEFAULT_STORE_SETTINGS, ...(store.settings || {}) };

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

    customer.stamps = newStamps;
    customer.cardTarget = newCardTarget;
    customer.completedCards = Number(customer.completedCards || 0) + completedDelta;
    customer.availableVouchers = Number(customer.availableVouchers || 0) + vouchersDelta;
    customer.totalStamps = Number(customer.totalStamps || 0) + 1;
    customer.lastStampAt = now;
    customer.lastTxId = txId;

    store.transactions[txId] = {
      id: txId,
      customerUid,
      customerCode: customer.uniqueCode,
      staffEmail,
      type: "stamp",
      minSpendSnapshot: Number(settings.minSpend || 85000),
      stampsDelta: 1,
      vouchersDelta,
      completedCardsDelta: completedDelta,
      stampsBefore: currentStamps,
      cardTargetBefore: currentTarget,
      ...(lastStampMs > 0 ? { lastStampAtBefore: lastStampMs } : {}),
      createdAt: now
    };
    writeStore(store);

    return {
      txId,
      isFullCard,
      newStamps,
      cardTarget: newCardTarget,
      availableVouchers: Number(customer.availableVouchers || 0),
      completedCards: Number(customer.completedCards || 0)
    };
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function undoCustomerLastStamp(customerUid) {
  try {
    const user = requireUser();
    const staffEmail = (user.email || "").trim().toLowerCase();
    if (customerUid === user.uid) {
      throw new Error("Tidak bisa membatalkan transaksi akun sendiri.");
    }

    const store = readStore();
    const customer = store.customers[customerUid];
    if (!customer) throw new Error("Pelanggan tidak ditemukan.");
    const settings = { ...DEFAULT_STORE_SETTINGS, ...(store.settings || {}) };
    const callerStaff = roleForEmail(staffEmail);
    if (!callerStaff.active) {
      throw new Error("Akun ini tidak punya akses kasir. Masuk dengan akun staf toko.");
    }

    const refTxId = customer.lastTxId;
    if (!refTxId) throw new Error("Tidak ada transaksi terakhir yang bisa dibatalkan.");
    if (String(refTxId).startsWith("void_")) {
      throw new Error("Transaksi terakhir sudah dibatalkan sebelumnya.");
    }

    const refData = store.transactions[refTxId];
    if (!refData || refData.type !== "stamp") {
      throw new Error("Hanya transaksi stempel terakhir yang bisa dibatalkan.");
    }

    const undoWindowMinutes = Number(settings.undoWindowMinutes || 10);
    if (callerStaff.role !== "admin" && !callerStaff.isSuperAdmin) {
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
    customer.stamps = stampsBefore;
    customer.cardTarget = cardTargetBefore;
    customer.completedCards = Number(customer.completedCards || 0) - completedDelta;
    customer.availableVouchers = Number(customer.availableVouchers || 0) - vouchersDelta;
    customer.totalStamps = Math.max(0, Number(customer.totalStamps || 1) - 1);
    customer.lastStampAt = lastStampAtBefore;
    customer.lastTxId = voidTxId;

    store.transactions[voidTxId] = {
      id: voidTxId,
      customerUid,
      customerCode: customer.uniqueCode,
      staffEmail,
      type: "void",
      stampsDelta: -1,
      vouchersDelta: -vouchersDelta,
      completedCardsDelta: -completedDelta,
      refTxId,
      createdAt: now
    };
    writeStore(store);

    return {
      voidTxId,
      stamps: stampsBefore,
      availableVouchers: Number(customer.availableVouchers || 0)
    };
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function redeemCustomerVoucher(customerUid, rewardId, rewardTitle) {
  try {
    const user = requireUser();
    const staffEmail = (user.email || "").trim().toLowerCase();
    if (customerUid === user.uid) {
      throw new Error("Tidak bisa menukar hadiah untuk akun sendiri.");
    }
    const callerRole = roleForEmail(staffEmail);
    if (!callerRole.active) {
      throw new Error("Akun ini tidak punya akses kasir. Masuk dengan akun staf toko.");
    }

    const store = readStore();
    const customer = store.customers[customerUid];
    if (!customer) throw new Error("Pelanggan tidak ditemukan.");
    if (Number(customer.availableVouchers || 0) < 1) {
      throw new Error("Pelanggan belum punya voucher.");
    }

    const txId = `tx_redeem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();
    customer.availableVouchers = Number(customer.availableVouchers || 0) - 1;
    customer.redeemedCount = Number(customer.redeemedCount || 0) + 1;
    customer.lastTxId = txId;

    store.transactions[txId] = {
      id: txId,
      customerUid,
      customerCode: customer.uniqueCode,
      staffEmail,
      type: "redeem_voucher",
      stampsDelta: 0,
      vouchersDelta: -1,
      completedCardsDelta: 0,
      rewardId: String(rewardId || ""),
      rewardTitle: String(rewardTitle || "").slice(0, 60),
      createdAt: now
    };
    writeStore(store);

    return {
      txId,
      availableVouchers: Number(customer.availableVouchers || 0),
      redeemedCount: Number(customer.redeemedCount || 0)
    };
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchCustomerTransactions(customerUid) {
  try {
    if (!customerUid) return [];
    const { transactions } = readStore();
    return Object.values(transactions)
      .filter((tx) => tx.customerUid === customerUid)
      .sort((a, b) => toEpochMillis(b.createdAt) - toEpochMillis(a.createdAt))
      .slice(0, 50)
      .map((tx) => ({ ...tx, createdAtMillis: toEpochMillis(tx.createdAt) }));
  } catch (err) {
    return [];
  }
}

export async function fetchActiveRewards() {
  try {
    const { rewards } = readStore();
    return Object.entries(rewards || {})
      .filter(([, rw]) => rw.active === true)
      .map(([id, rw]) => ({ id, ...rw }))
      .sort((a, b) => Number(a.sortOrder || 99) - Number(b.sortOrder || 99));
  } catch (err) {
    return [];
  }
}

export async function fetchAllRewardsAdmin() {
  try {
    const { rewards } = readStore();
    return Object.entries(rewards || {})
      .map(([id, rw]) => ({ id, ...rw }))
      .sort((a, b) => Number(a.sortOrder || 99) - Number(b.sortOrder || 99));
  } catch (err) {
    return [];
  }
}

export async function saveRewardItem(reward) {
  try {
    const store = readStore();
    const id = String(reward?.rewardId || reward?.id || "").trim() || `reward_${Date.now()}`;
    store.rewards = store.rewards || {};
    store.rewards[id] = {
      title: String(reward.title || "").trim().slice(0, 60),
      description: String(reward.description || "").trim().slice(0, 200),
      icon: String(reward.icon || "🎁").trim() || "🎁",
      active: Boolean(reward.active),
      sortOrder: Number(reward.sortOrder || 10),
      updatedAt: Date.now()
    };
    writeStore(store);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function updateStoreSettingsAdmin(settingsPayload) {
  try {
    const user = requireUser();
    if (!isSuperAdminEmail(user.email)) {
      throw new Error("Hanya Super Admin utama yang dapat mengubah pengaturan dan minimal belanja toko.");
    }
    const store = readStore();
    store.settings = { ...(store.settings || {}), ...settingsPayload, updatedAt: Date.now() };
    writeStore(store);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchAllStaffAdmin() {
  try {
    const { staff } = readStore();
    const byEmail = new Map();
    Object.values(staff || {}).forEach((d) => {
      const em = String(d.email || "").trim().toLowerCase();
      const isSuper = isSuperAdminEmail(em);
      byEmail.set(em, {
        ...d,
        id: em,
        email: em,
        role: isSuper ? "admin" : d.role || "cashier",
        active: isSuper ? true : Boolean(d.active),
        isSuperAdmin: isSuper
      });
    });
    SUPER_ADMIN_EMAILS.forEach((superEmail, idx) => {
      if (!byEmail.has(superEmail)) {
        byEmail.set(superEmail, {
          id: superEmail,
          email: superEmail,
          name: `Super Admin ${idx + 1}`,
          role: "admin",
          active: true,
          isSuperAdmin: true
        });
      }
    });
    return Array.from(byEmail.values()).sort((a, b) => {
      if (Boolean(b.isSuperAdmin) !== Boolean(a.isSuperAdmin)) {
        return b.isSuperAdmin ? 1 : -1;
      }
      if ((b.role === "admin") !== (a.role === "admin")) {
        return b.role === "admin" ? 1 : -1;
      }
      return String(a.email).localeCompare(String(b.email));
    });
  } catch (err) {
    return [];
  }
}

export async function saveStaffMemberAdmin(staffPayload) {
  try {
    const user = requireUser();
    const caller = (user.email || "").trim().toLowerCase();
    const callerIsSuperAdmin = isSuperAdminEmail(caller);
    const cleanEmail = String(staffPayload?.email || "").trim().toLowerCase();
    const targetRole = staffPayload?.role === "admin" ? "admin" : "cashier";
    const active = Boolean(staffPayload?.active);
    const cleanName = String(staffPayload?.name || "").trim().slice(0, 60);

    if (!cleanEmail.includes("@") || cleanEmail.length < 5 || cleanEmail.length > 120) {
      throw new Error("Format email staf tidak valid.");
    }
    if (isSuperAdminEmail(cleanEmail) && (!active || targetRole !== "admin")) {
      throw new Error("Akun Super Admin utama tidak dapat dinonaktifkan atau diturunkan perannya.");
    }
    if (cleanEmail === caller && (!active || targetRole !== "admin")) {
      throw new Error("Admin tidak bisa menonaktifkan atau menurunkan peran dirinya sendiri.");
    }
    if (targetRole === "admin" && !callerIsSuperAdmin) {
      throw new Error("Hanya Super Admin yang dapat menambahkan atau menetapkan Admin baru. Admin biasa dapat menambahkan Kasir.");
    }

    const store = readStore();
    store.staff = store.staff || {};
    const existingData = store.staff[cleanEmail];
    if (existingData) {
      if (!callerIsSuperAdmin && existingData.role === "admin") {
        throw new Error("Hanya Super Admin yang dapat mengubah status sesama Admin.");
      }
      store.staff[cleanEmail] = {
        ...existingData,
        name: cleanName || existingData.name || cleanEmail.split("@")[0],
        role: targetRole,
        active,
        updatedAt: Date.now()
      };
    } else {
      store.staff[cleanEmail] = {
        email: cleanEmail,
        name: cleanName || cleanEmail.split("@")[0],
        role: targetRole,
        active,
        addedAt: Date.now(),
        addedBy: caller
      };
    }
    writeStore(store);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function deleteCustomerAdmin(customerUid, uniqueCode) {
  try {
    const user = requireUser();
    const callerEmail = (user.email || "").trim().toLowerCase();
    if (user.uid !== customerUid && !isSuperAdminEmail(callerEmail)) {
      throw new Error("Hanya Super Admin utama yang dapat menghapus data pelanggan.");
    }
    const store = readStore();
    delete store.customers[customerUid];
    delete store.customerPrivate[customerUid];
    if (uniqueCode) delete store.codes[String(uniqueCode).trim()];
    writeStore(store);
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}

export async function fetchAdminDashboardBundle() {
  try {
    const store = readStore();
    const emailMap = store.customerPrivate || {};
    const customers = Object.values(store.customers || {})
      .slice(0, 500)
      .map((d) => ({
        ...d,
        uid: d.uid,
        email: emailMap[d.uid]?.email || "",
        createdAtMillis: toEpochMillis(d.createdAt),
        lastStampAtMillis: toEpochMillis(d.lastStampAt)
      }));

    const transactions = Object.values(store.transactions || {})
      .sort((a, b) => toEpochMillis(b.createdAt) - toEpochMillis(a.createdAt))
      .slice(0, 400)
      .map((d) => ({ ...d, createdAtMillis: toEpochMillis(d.createdAt) }));

    return {
      customers,
      transactions,
      fetchedAtMillis: Date.now()
    };
  } catch (err) {
    throw new Error(mapFriendlyError(err));
  }
}
