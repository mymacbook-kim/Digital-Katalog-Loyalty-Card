// Penyimpanan lokal pengganti Firestore untuk versi demo/lomba.
// Semua data tersimpan di localStorage browser — tidak ada koneksi server.
import { DEFAULT_STORE_SETTINGS, SUPER_ADMIN_EMAILS } from "./config.js";

const DB_KEY = "nabila_demo_db_v1";
const DAY_MS = 24 * 60 * 60 * 1000;

// Akun demo yang bisa dipilih saat menekan tombol "Masuk dengan Google".
export const DEMO_ACCOUNTS = [
  {
    uid: "cust_demo_nabila",
    email: "pelanggan@nabilacosmetic.id",
    displayName: "Nabila Rahma",
    roleLabel: "Pelanggan",
    hint: "Kartu member, voucher, dan riwayat stempel"
  },
  {
    uid: "demo_kasir",
    email: "kasir@nabilacosmetic.id",
    displayName: "Kasir Demo",
    roleLabel: "Kasir",
    hint: "Beri stempel, batalkan, dan tukar hadiah"
  },
  {
    uid: "demo_admin",
    email: SUPER_ADMIN_EMAILS[0],
    displayName: "Super Admin",
    roleLabel: "Admin Toko",
    hint: "Dasbor, pengaturan toko, dan kelola tim"
  }
];

export const DEMO_CUSTOMER_UID = "cust_demo_nabila";

let memoryStore = null;

function daysAgo(days, hour = 10, minute = 0) {
  const d = new Date(Date.now() - days * DAY_MS);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

function buildSeed() {
  const target = Number(DEFAULT_STORE_SETTINGS.stampTarget) || 10;
  const staff = {};
  const customers = {};
  const customerPrivate = {};
  const codes = {};
  const transactions = {};
  let seq = 0;

  SUPER_ADMIN_EMAILS.forEach((email, idx) => {
    staff[email] = {
      email,
      name: `Super Admin ${idx + 1}`,
      role: "admin",
      active: true,
      addedAt: daysAgo(90),
      addedBy: "sistem"
    };
  });
  staff["kasir@nabilacosmetic.id"] = {
    email: "kasir@nabilacosmetic.id",
    name: "Kasir Demo",
    role: "cashier",
    active: true,
    addedAt: daysAgo(60),
    addedBy: SUPER_ADMIN_EMAILS[0]
  };
  staff["kasir2@nabilacosmetic.id"] = {
    email: "kasir2@nabilacosmetic.id",
    name: "Kasir Cadangan",
    role: "cashier",
    active: false,
    addedAt: daysAgo(30),
    addedBy: SUPER_ADMIN_EMAILS[0]
  };

  const customerSpecs = [
    {
      uid: DEMO_CUSTOMER_UID,
      name: "Nabila Rahma",
      email: "pelanggan@nabilacosmetic.id",
      code: "NBL-A7K2M",
      stamps: 7,
      completedCards: 2,
      availableVouchers: 1,
      redeemedCount: 1,
      totalStamps: 27,
      createdDaysAgo: 46,
      lastStampDaysAgo: 2,
      cardTheme: "crimson"
    },
    {
      uid: "cust_siti",
      name: "Siti Aminah",
      email: "siti.aminah@example.com",
      code: "NBL-B3P9Q",
      stamps: 9,
      completedCards: 1,
      availableVouchers: 0,
      redeemedCount: 1,
      totalStamps: 19,
      createdDaysAgo: 38,
      lastStampDaysAgo: 3,
      cardTheme: "coral"
    },
    {
      uid: "cust_dewi",
      name: "Dewi Lestari",
      email: "dewi.lestari@example.com",
      code: "NBL-C5R7T",
      stamps: 5,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 5,
      createdDaysAgo: 21,
      lastStampDaysAgo: 1,
      cardTheme: "obsidian"
    },
    {
      uid: "cust_rina",
      name: "Rina Wulandari",
      email: "rina.wulandari@example.com",
      code: "NBL-D8W2Y",
      stamps: 3,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 3,
      createdDaysAgo: 12,
      lastStampDaysAgo: 4,
      cardTheme: "crimson"
    },
    {
      uid: "cust_fitri",
      name: "Fitri Handayani",
      email: "fitri.handayani@example.com",
      code: "NBL-E4H6J",
      stamps: 0,
      completedCards: 1,
      availableVouchers: 1,
      redeemedCount: 0,
      totalStamps: 10,
      createdDaysAgo: 33,
      lastStampDaysAgo: 6,
      cardTheme: "coral"
    },
    {
      uid: "cust_maya",
      name: "Maya Sari",
      email: "maya.sari@example.com",
      code: "NBL-F9L3N",
      stamps: 6,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 6,
      createdDaysAgo: 27,
      lastStampDaysAgo: 8,
      cardTheme: "obsidian"
    },
    {
      uid: "cust_ayu",
      name: "Ayu Pertiwi",
      email: "ayu.pertiwi@example.com",
      code: "NBL-G2M8P",
      stamps: 2,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 2,
      createdDaysAgo: 5,
      lastStampDaysAgo: 2,
      cardTheme: "crimson"
    },
    {
      uid: "cust_linda",
      name: "Linda Kartika",
      email: "linda.kartika@example.com",
      code: "NBL-H6N4R",
      stamps: 8,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 8,
      createdDaysAgo: 24,
      lastStampDaysAgo: 5,
      cardTheme: "coral"
    },
    {
      uid: "cust_indah",
      name: "Indah Puspita",
      email: "indah.puspita@example.com",
      code: "NBL-J7Q5S",
      stamps: 4,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 4,
      createdDaysAgo: 9,
      lastStampDaysAgo: 1,
      cardTheme: "obsidian"
    },
    {
      uid: "cust_putri",
      name: "Putri Anggraini",
      email: "putri.anggraini@example.com",
      code: "NBL-K1S9U",
      stamps: 1,
      completedCards: 0,
      availableVouchers: 0,
      redeemedCount: 0,
      totalStamps: 1,
      createdDaysAgo: 2,
      lastStampDaysAgo: 0,
      cardTheme: "crimson"
    }
  ];

  const cashierEmail = "kasir@nabilacosmetic.id";

  const addTx = (tx) => {
    const id = tx.id || `tx_seed_${++seq}`;
    transactions[id] = { ...tx, id };
    return id;
  };

  customerSpecs.forEach((spec) => {
    const createdAt = daysAgo(spec.createdDaysAgo, 9, 15);
    const lastNameTxId = `tx_last_${spec.uid}`;

    // Riwayat stempel lama (beberapa transaksi terakhir sebelum transaksi terakhir).
    const historyCount = Math.min(spec.totalStamps, 6);
    for (let i = 0; i < historyCount; i += 1) {
      const ago = Math.max(spec.lastStampDaysAgo + 1, 28 - i * 4);
      addTx({
        customerUid: spec.uid,
        customerCode: spec.code,
        staffEmail: i % 2 === 0 ? cashierEmail : SUPER_ADMIN_EMAILS[0],
        type: "stamp",
        minSpendSnapshot: Number(DEFAULT_STORE_SETTINGS.minSpend) || 85000,
        stampsDelta: 1,
        vouchersDelta: 0,
        completedCardsDelta: 0,
        stampsBefore: i % target,
        cardTargetBefore: target,
        createdAt: daysAgo(ago, 13, (i * 11) % 60)
      });
    }

    // Riwayat kartu penuh (voucher didapat).
    if (spec.completedCards > 0) {
      addTx({
        customerUid: spec.uid,
        customerCode: spec.code,
        staffEmail: cashierEmail,
        type: "stamp",
        minSpendSnapshot: Number(DEFAULT_STORE_SETTINGS.minSpend) || 85000,
        stampsDelta: 1,
        vouchersDelta: 1,
        completedCardsDelta: 1,
        stampsBefore: target - 1,
        cardTargetBefore: target,
        createdAt: daysAgo(Math.max(spec.lastStampDaysAgo + 2, 15), 15, 40)
      });
    }

    // Riwayat tukar hadiah.
    if (spec.redeemedCount > 0) {
      addTx({
        customerUid: spec.uid,
        customerCode: spec.code,
        staffEmail: cashierEmail,
        type: "redeem_voucher",
        stampsDelta: 0,
        vouchersDelta: -1,
        completedCardsDelta: 0,
        rewardId: "reward_lipcream",
        rewardTitle: "Lip Cream Exclusive Nabila",
        createdAt: daysAgo(Math.max(spec.lastStampDaysAgo + 1, 9), 16, 5)
      });
    }

    // Transaksi terakhir — dipakai tombol "Batalkan" (undo) di layar kasir/admin.
    const isFullCard = spec.stamps === 0;
    const lastStampMs = daysAgo(spec.lastStampDaysAgo, 16, 30);
    addTx({
      id: lastNameTxId,
      customerUid: spec.uid,
      customerCode: spec.code,
      staffEmail: cashierEmail,
      type: "stamp",
      minSpendSnapshot: Number(DEFAULT_STORE_SETTINGS.minSpend) || 85000,
      stampsDelta: 1,
      vouchersDelta: isFullCard ? 1 : 0,
      completedCardsDelta: isFullCard ? 1 : 0,
      stampsBefore: isFullCard ? target - 1 : spec.stamps - 1,
      cardTargetBefore: target,
      createdAt: lastStampMs
    });

    customers[spec.uid] = {
      uid: spec.uid,
      name: spec.name,
      nameLower: spec.name.toLowerCase(),
      uniqueCode: spec.code,
      stamps: spec.stamps,
      cardTarget: target,
      completedCards: spec.completedCards,
      availableVouchers: spec.availableVouchers,
      redeemedCount: spec.redeemedCount,
      totalStamps: spec.totalStamps,
      cardTheme: spec.cardTheme,
      createdAt,
      lastStampAt: lastStampMs,
      lastTxId: lastNameTxId
    };

    customerPrivate[spec.uid] = {
      uid: spec.uid,
      email: spec.email,
      consentAt: createdAt,
      consentVersion: "v3.1"
    };

    codes[spec.code] = { uid: spec.uid, createdAt };
  });

  const rewards = {
    reward_lipcream: {
      id: "reward_lipcream",
      title: "Lip Cream Exclusive Nabila",
      description: "Gratis 1 Lip Cream Nabila pilihan warna favorit",
      icon: "💄",
      active: true,
      sortOrder: 1,
      updatedAt: daysAgo(90)
    },
    reward_serum: {
      id: "reward_serum",
      title: "Brightening Facial Serum 20ml",
      description: "Gratis 1 botol Serum Pencerah Wajah Nabila",
      icon: "✨",
      active: true,
      sortOrder: 2,
      updatedAt: daysAgo(90)
    },
    reward_voucher50k: {
      id: "reward_voucher50k",
      title: "Potongan Belanja Rp 50.000",
      description: "Potongan langsung Rp 50.000 untuk transaksi berikutnya",
      icon: "🎁",
      active: true,
      sortOrder: 3,
      updatedAt: daysAgo(90)
    },
    reward_pouch: {
      id: "reward_pouch",
      title: "Luxury Velvet Cosmetic Pouch",
      description: "Tas kosmetik beludru eksklusif edisi Nabila Gold",
      icon: "👛",
      active: true,
      sortOrder: 4,
      updatedAt: daysAgo(90)
    }
  };

  return {
    settings: { ...DEFAULT_STORE_SETTINGS, updatedAt: daysAgo(90) },
    staff,
    customers,
    customerPrivate,
    codes,
    transactions,
    rewards
  };
}

export function readStore() {
  if (memoryStore) return memoryStore;
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.customers && parsed.staff) return parsed;
    }
  } catch (e) {
    // localStorage tidak tersedia — pakai memori sementara.
  }
  memoryStore = buildSeed();
  writeStore(memoryStore);
  return memoryStore;
}

export function writeStore(data) {
  memoryStore = data;
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(data));
  } catch (e) {
    // Biarkan berjalan di memori bila penyimpanan browser penuh/diblokir.
  }
}

export function resetStore() {
  memoryStore = null;
  try {
    localStorage.removeItem(DB_KEY);
  } catch (e) {}
  return readStore();
}
