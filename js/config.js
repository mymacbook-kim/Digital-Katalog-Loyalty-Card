// Konfigurasi & konstanta dasar Nabila Cosmetic — versi demo tanpa Firebase.
export const SUPER_ADMIN_EMAILS = [
  "mymacbookalhakim@gmail.com",
  "mylaptopalhakim@gmail.com"
];

export function isSuperAdminEmail(email) {
  if (!email) return false;
  return SUPER_ADMIN_EMAILS.includes(String(email).trim().toLowerCase());
}

// Nilai bawaan toko untuk mode demo
export const DEFAULT_STORE_SETTINGS = {
  storeName: "Nabila Cosmetic",
  minSpend: 85000,
  stampTarget: 10,
  oneStampPerDay: true,
  cooldownSeconds: 60,
  undoWindowMinutes: 10,
  promoTitle: "Min. Rp 85.000 = 1 Stempel",
  contactWeb: "nabilacosmetic.id",
  contactInstagram: "@nabilacosmetictanjung",
  contactWhatsapp: "08152007762"
};

export function resolveInstagramUrl(rawHandleOrUrl) {
  const val = String(rawHandleOrUrl || "@nabilacosmetictanjung").trim();
  if (/^https?:\/\//i.test(val)) return val;
  const cleanHandle = val.replace(/^@+/, "").replace(/\/+$/, "").trim() || "nabilacosmetictanjung";
  return `https://www.instagram.com/${cleanHandle}/`;
}

export const CARD_THEMES = ["crimson", "coral", "obsidian"];

export const REWARD_EMOJIS = ["💄", "✨", "🎁", "👛", "🌸", "🧴", "💅", "👑", "🪞", "🎀"];

export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
