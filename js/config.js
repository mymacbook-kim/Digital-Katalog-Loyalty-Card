// Konfigurasi & konstanta dasar Cosmetic Loyalty Card — versi Firestore.
// Daftar email Super Admin statis sudah dihapus; Super Admin ditentukan oleh:
// 1) klaim custom token (superAdmin: true) dari server, atau 2) dokumen staff dengan isSuperAdmin: true.
export const SUPER_ADMIN_EMAILS = [];

export function isSuperAdminEmail(email) {
  if (!email) return false;
  return SUPER_ADMIN_EMAILS.includes(String(email).trim().toLowerCase());
}

// Cek Super Admin dari objek user aplikasi ({ email, claims }).
export function isSuperAdminUser(user) {
  if (!user) return false;
  if (user.claims && user.claims.superAdmin === true) return true;
  return isSuperAdminEmail(user.email);
}

// Nilai bawaan toko untuk mode awal (digantikan oleh Firestore saat online)
export const DEFAULT_STORE_SETTINGS = {
  storeName: "Cosmetic Loyalty Card",
  minSpend: 85000,
  stampTarget: 10,
  oneStampPerDay: true,
  cooldownSeconds: 60,
  undoWindowMinutes: 10,
  promoTitle: "Min. Rp 85.000 = 1 Stempel",
  contactWeb: "cosmeticloyaltycard.id",
  contactInstagram: "@cosmeticloyaltycard",
  contactWhatsapp: "080000000000"
};

export function resolveInstagramUrl(rawHandleOrUrl) {
  const val = String(rawHandleOrUrl || "@cosmeticloyaltycard").trim();
  if (/^https?:\/\//i.test(val)) return val;
  const cleanHandle = val.replace(/^@+/, "").replace(/\/+$/, "").trim() || "cosmeticloyaltycard";
  return `https://www.instagram.com/${cleanHandle}/`;
}

export const CARD_THEMES = ["crimson", "coral", "obsidian"];

export const REWARD_EMOJIS = ["💄", "✨", "🎁", "👛", "🌸", "🧴", "💅", "👑", "🪞", "🎀"];

export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
