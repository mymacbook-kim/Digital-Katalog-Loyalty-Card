// Build publik: menyalin aplikasi ke public/ dan menyuntikkan konfigurasi Firebase
// dari environment (Netlify) atau .env lokal. Tidak ada rahasia lain yang ditulis.
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const publicDir = path.join(root, "public");

function loadDotEnv() {
  const envPath = path.join(root, ".env");
  const values = {};
  if (!fs.existsSync(envPath)) return values;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    values[key] = val;
  }
  return values;
}

const dotenv = loadDotEnv();
const env = (key) => process.env[key] || dotenv[key] || "";

function firebaseConfig() {
  return {
    apiKey: env("FIREBASE_API_KEY"),
    authDomain: env("FIREBASE_AUTH_DOMAIN"),
    projectId: env("FIREBASE_PROJECT_ID"),
    storageBucket: env("FIREBASE_STORAGE_BUCKET"),
    messagingSenderId: env("FIREBASE_MESSAGING_SENDER_ID"),
    appId: env("FIREBASE_APP_ID")
  };
}

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function main() {
  fs.rmSync(publicDir, { recursive: true, force: true });
  fs.mkdirSync(publicDir, { recursive: true });

  const files = ["index.html", "manifest.json", "sw.js", "_headers"];
  for (const file of files) {
    const src = path.join(root, file);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(publicDir, file));
  }

  for (const dir of ["css", "js", "icons", "assets"]) {
    const src = path.join(root, dir);
    if (fs.existsSync(src)) copyRecursive(src, path.join(publicDir, dir));
  }

  // Tulis konfigurasi Firebase publik ke file terpisah (bukan inline script,
  // agar tidak diblokir Content-Security-Policy).
  const cfg = firebaseConfig();
  const missing = Object.entries(cfg)
    .filter(([, v]) => !v)
    .map(([k]) => k);
  if (missing.length > 0) {
    console.warn("[build] Peringatan: env Firebase belum lengkap:", missing.join(", "));
  }
  fs.writeFileSync(
    path.join(publicDir, "js", "firebase-config.js"),
    "window.__FIREBASE_CONFIG__ = " + JSON.stringify(cfg, null, 2) + ";\n"
  );

  console.log("[build] public/ siap. Firebase project:", cfg.projectId || "(belum diset)");
}

main();
