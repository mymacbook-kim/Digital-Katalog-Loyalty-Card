// Utilitas Kode Unik, Format WIB/Rupiah, DOM Aman (Tanpa innerHTML Data Pengguna), QR & CSV (PRD Tugas 3, 4, 12)
import { CODE_ALPHABET } from "./config.js";
import { createIcon } from "./icons.js";

// Pembuat elemen DOM aman (menggunakan textContent untuk mencegah XSS - Lampiran A #23)
// Opsi `icon` (nama ikon dari icons.js) menambahkan ikon garis di awal elemen; `iconSize` 16 atau 18.
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  let iconName = null;
  let iconSize = 18;
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === "icon") {
      iconName = String(v);
    } else if (k === "iconSize") {
      iconSize = [14, 16, 18, 20, 22, 24].includes(Number(v)) ? Number(v) : 18;
    } else if (k === "className") {
      node.className = v;
    } else if (k === "textContent") {
      node.textContent = String(v);
    } else if (k === "style" && typeof v === "object") {
      Object.assign(node.style, v);
    } else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (k === "dataset" && typeof v === "object") {
      Object.assign(node.dataset, v);
    } else if (typeof v === "boolean") {
      if (v) node.setAttribute(k, "");
      if (k in node) node[k] = v;
    } else {
      node.setAttribute(k, String(v));
    }
  }
  const childList = Array.isArray(children) ? children : [children];
  for (const child of childList) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  }
  if (iconName) {
    const iconNode = createIcon(iconName, iconSize);
    if (iconNode) {
      node.insertBefore(iconNode, node.firstChild);
      if (/^H[1-6]$/.test(node.tagName)) node.classList.add("icon-text");
    }
  }
  return node;
}

export function clearNode(node) {
  while (node && node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

// Buat kode unik NBL-XXXXX dengan crypto.getRandomValues (PRD Bagian 7)
export function generateUniqueCustomerCode() {
  const bytes = new Uint8Array(5);
  window.crypto.getRandomValues(bytes);
  let result = "NBL-";
  for (let i = 0; i < 5; i++) {
    result += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return result;
}

export function normalizeCustomerCode(input) {
  const clean = String(input || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!clean) return "";
  return clean.startsWith("NBL-") ? clean : `NBL-${clean}`;
}

export function formatRupiah(amount) {
  const num = Number(amount) || 0;
  return "Rp " + num.toLocaleString("id-ID");
}

// Format tanggal & waktu selalu dalam zona WIB (Asia/Jakarta)
export function formatWibDateTime(timestampOrMillis) {
  if (!timestampOrMillis) return "—";
  let ms = 0;
  if (typeof timestampOrMillis === "number") {
    ms = timestampOrMillis;
  } else if (timestampOrMillis.seconds) {
    ms = timestampOrMillis.seconds * 1000;
  } else if (typeof timestampOrMillis.toDate === "function") {
    ms = timestampOrMillis.toDate().getTime();
  } else {
    ms = new Date(timestampOrMillis).getTime();
  }
  if (!ms || Number.isNaN(ms)) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(ms)) + " WIB";
}

export function getWibDateKey(timestampOrMillis = Date.now()) {
  let ms = typeof timestampOrMillis === "number" ? timestampOrMillis : Date.now();
  if (timestampOrMillis && timestampOrMillis.seconds) {
    ms = timestampOrMillis.seconds * 1000;
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(ms));
  const y = parts.find((p) => p.type === "year")?.value || "2026";
  const m = parts.find((p) => p.type === "month")?.value || "01";
  const d = parts.find((p) => p.type === "day")?.value || "01";
  return `${y}-${m}-${d}`;
}

// Pembuat QR Asli memakai pustaka lokal vendor/qrcode.js (Tingkat koreksi Q, margin 4 modul - Tugas 4)
export function createQrElement(text, cellSize = 4, marginModules = 4) {
  const wrapper = el("div", { className: "qr-svg-holder" });
  const cleanText = String(text || "NBL-00000").trim();
  if (typeof window.qrcode === "function") {
    const qr = window.qrcode(0, "Q");
    qr.addData(cleanText);
    qr.make();
    const svgString = qr.createSvgTag({
      cellSize: Math.max(3, cellSize),
      margin: marginModules * Math.max(3, cellSize),
      scalable: true
    });
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, "image/svg+xml");
    const svgEl = doc.querySelector("svg");
    if (svgEl) {
      svgEl.setAttribute("role", "img");
      svgEl.setAttribute("aria-label", `QR ${cleanText}`);
      wrapper.appendChild(svgEl);
      return wrapper;
    }
  }
  wrapper.textContent = cleanText;
  return wrapper;
}

// Gambar QR langsung ke Canvas 2D dengan ketajaman penuh (Tingkat koreksi Q, margin 4 modul)
export function drawQrToCanvas(ctx, text, boxX, boxY, boxSizePx) {
  const cleanText = String(text || "NBL-00000").trim();
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(boxX, boxY, boxSizePx, boxSizePx);

  if (typeof window.qrcode === "function") {
    const qr = window.qrcode(0, "Q");
    qr.addData(cleanText);
    qr.make();
    const count = qr.getModuleCount();
    const marginModules = 4;
    const totalModules = count + marginModules * 2;
    const cellSize = boxSizePx / totalModules;

    ctx.fillStyle = "#0B090A";
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          const rx = boxX + (c + marginModules) * cellSize;
          const ry = boxY + (r + marginModules) * cellSize;
          ctx.fillRect(Math.floor(rx), Math.floor(ry), Math.ceil(cellSize), Math.ceil(cellSize));
        }
      }
    }
  }
  ctx.restore();
}

// Unduh berkas teks (.html, .md, .txt, .csv) baik di Browser maupun di Aplikasi Android APK
export function downloadTextFile(filename, content, mimeType = "text/plain;charset=utf-8;") {
  if (
    typeof window.NabilaNativeBridge !== "undefined" &&
    typeof window.NabilaNativeBridge.downloadTextFile === "function"
  ) {
    try {
      window.NabilaNativeBridge.downloadTextFile(filename, content, mimeType);
      return;
    } catch (e) {
      console.warn("Fallback ke unduhan browser:", e);
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// Unduh gambar PNG dari Data URL baik di Browser maupun di Aplikasi Android APK
export function downloadDataUrl(filename, dataUrl) {
  if (
    typeof window.NabilaNativeBridge !== "undefined" &&
    typeof window.NabilaNativeBridge.saveImageDataUrl === "function"
  ) {
    try {
      window.NabilaNativeBridge.saveImageDataUrl(filename, dataUrl);
      return;
    } catch (e) {
      console.warn("Fallback ke unduhan gambar browser:", e);
    }
  }

  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Sanitasi sel CSV agar aman dari Formula Injection (=, +, -, @, \t, \r) dan kutip ganda
export function sanitizeCsvCell(value) {
  let raw = value === null || value === undefined ? "" : String(value);
  const hasDangerousLeading = /^[\t\r\n=+\-@]/.test(raw);
  let str = raw.replace(/[\r\n\t]+/g, " ").trim();
  if (hasDangerousLeading || /^[=+\-@]/.test(str)) {
    str = "'" + str;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportToCsv(filename, headers, rows) {
  const BOM = "\uFEFF";
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(",");
  const bodyLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(","));
  const csvContent = BOM + [headerLine, ...bodyLines].join("\r\n");

  if (typeof window.NabilaNativeBridge !== "undefined") {
    if (typeof window.NabilaNativeBridge.downloadTextFile === "function") {
      try {
        window.NabilaNativeBridge.downloadTextFile(filename, csvContent, "text/csv;charset=utf-8;");
        return;
      } catch (e) {
        console.warn("Fallback CSV:", e);
      }
    } else if (typeof window.NabilaNativeBridge.shareCsv === "function") {
      try {
        window.NabilaNativeBridge.shareCsv(filename, csvContent);
        return;
      } catch (e) {
        console.warn("Fallback ke unduhan browser CSV:", e);
      }
    }
  }

  downloadTextFile(filename, csvContent, "text/csv;charset=utf-8;");
}

// Toast Notification System dengan dukungan tombol aksi (Batalkan 10 detik)
export function showToast(message, options = {}) {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const duration = options.duration || 4500;

  const toastEl = el("div", { className: "toast-item" }, [
    el("span", { textContent: message })
  ]);

  let timerId = null;
  const dismiss = () => {
    if (timerId) clearTimeout(timerId);
    if (toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
  };

  if (options.actionLabel && typeof options.onAction === "function") {
    const actionBtn = el(
      "button",
      {
        type: "button",
        className: "toast-action-btn",
        textContent: options.actionLabel,
        onClick: async () => {
          actionBtn.disabled = true;
          actionBtn.textContent = "Memproses…";
          try {
            await options.onAction();
          } finally {
            dismiss();
          }
        }
      }
    );
    toastEl.appendChild(actionBtn);
  }

  stack.appendChild(toastEl);
  timerId = setTimeout(dismiss, duration);
  return { dismiss };
}

// Menandai tema kartu aktif pada <body> (data-card-theme). Tidak ada lagi efek cahaya latar;
// fungsi ini dipertahankan agar semua pemanggil lama tetap berjalan.
export function setAmbientGlowTheme(theme) {
  const validTheme = ["crimson", "coral", "obsidian"].includes(theme) ? theme : "crimson";
  if (document.body) document.body.dataset.cardTheme = validTheme;
}

// Pengelolaan Tema Tampilan Aplikasi Lokal (light = Terang Krim & Merah Marun [default], dark = Gelap Obsidian & Emas)
const APP_THEME_STORAGE_KEY = "nabila_app_theme";

export function getAppTheme() {
  try {
    const saved = localStorage.getItem(APP_THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  } catch (e) {
    return "light";
  }
}

export function applyAppTheme(theme) {
  const validTheme = theme === "dark" ? "dark" : "light";
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = validTheme;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute("content", validTheme === "dark" ? "#120C0E" : "#F7F2EC");
    }
  }
  try {
    localStorage.setItem(APP_THEME_STORAGE_KEY, validTheme);
  } catch (e) {}
  return validTheme;
}

export function initAppTheme() {
  return applyAppTheme(getAppTheme());
}
