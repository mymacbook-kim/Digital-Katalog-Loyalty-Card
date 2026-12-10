// Login demo (simulasi tombol Google) — tanpa Firebase Auth.
import { el } from "./utils.js";
import { openModal, initials } from "./ui/kit.js";
import { DEMO_ACCOUNTS } from "./store.js";

const SESSION_KEY = "nabila_demo_session_v1";

const authListeners = new Set();
let currentAuthUser = null;

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.uid || !parsed.email) return null;
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName || "",
      emailVerified: true
    };
  } catch (e) {
    return null;
  }
}

function saveSession(user) {
  try {
    if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    else localStorage.removeItem(SESSION_KEY);
  } catch (e) {}
}

function notifyAuthListeners() {
  authListeners.forEach((cb) => {
    try {
      cb(currentAuthUser);
    } catch (e) {
      console.error("Auth listener error:", e);
    }
  });
}

function setCurrentUser(user) {
  currentAuthUser = user;
  saveSession(user);
  notifyAuthListeners();
}

export function detectInAppBrowser() {
  const ua = navigator.userAgent || navigator.vendor || "";
  const isIG = /Instagram/i.test(ua);
  const isWA = /WhatsApp/i.test(ua);
  const isLine = /Line\//i.test(ua);
  const isFB = /FBAN|FBAV/i.test(ua);
  const isTikTok = /BytedanceWebview|musical_ly|TikTok/i.test(ua);
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  let appName = null;
  if (isIG) appName = "Instagram";
  else if (isWA) appName = "WhatsApp";
  else if (isLine) appName = "LINE";
  else if (isFB) appName = "Facebook";
  else if (isTikTok) appName = "TikTok";

  return {
    isInApp: Boolean(appName),
    appName,
    isIOS,
    isAndroid
  };
}

export function renderInAppBrowserGuard(info) {
  const currentUrl = window.location.href;
  const intentUrl = `intent://${currentUrl.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;end`;
  const browserName = info.isIOS ? "Safari" : "Chrome";

  return el("div", { className: "page no-nav", style: { paddingTop: "var(--s-7)" } }, [
    el("div", { className: "card hero-panel" }, [
      el("img", { className: "hero-media", src: "./assets/brand-logo.jpg", alt: "Nabila Cosmetic" }),
      el("div", { className: "hero-panel-body" }, [
        el("div", { className: "stack-sm" }, [
          el("h1", { className: "h1", textContent: `Buka di ${browserName}` }),
          el("p", {
            className: "lead",
            style: { fontSize: "var(--fs-md)" },
            textContent: `Kamu sedang membuka tautan dari dalam aplikasi ${info.appName}. Agar Kartu Member 3D berjalan lancar, buka halaman ini di ${browserName}.`
          })
        ]),
        info.isAndroid
          ? el("a", {
              href: intentUrl,
              className: "btn btn-primary btn-lg btn-block",
              textContent: "Buka di Chrome"
            })
          : null,
        el("button", {
          type: "button",
          className: info.isIOS ? "btn btn-primary btn-lg btn-block" : "btn btn-secondary btn-block",
          textContent: "Salin Tautan",
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(currentUrl);
            } catch (e) {}
          }
        }),
        info.isIOS
          ? el("p", {
              className: "note-line",
              textContent: "Petunjuk iPhone: Ketuk ikon titik tiga (•••) atau kompas di pojok layar, lalu pilih ‘Buka di Safari’."
            })
          : null
      ])
    ])
  ]);
}

export function subscribeAuthState(callback) {
  authListeners.add(callback);
  if (!currentAuthUser) {
    currentAuthUser = loadSession();
  }
  Promise.resolve().then(() => {
    if (authListeners.has(callback)) callback(currentAuthUser);
  });
  return () => authListeners.delete(callback);
}

function renderAccountPicker() {
  let settled = false;
  let closeModal = () => {};

  const choose = (account) => {
    if (settled) return;
    settled = true;
    const user = {
      uid: account.uid,
      email: account.email,
      displayName: account.displayName,
      emailVerified: true
    };
    closeModal();
    setCurrentUser(user);
    resolveSelection(user);
  };

  let resolveSelection = () => {};

  const accountButton = (account) =>
    el(
      "button",
      {
        type: "button",
        className: "menu-item",
        onClick: () => choose(account)
      },
      [
        el("div", { className: "avatar-lg", textContent: initials(account.displayName) }),
        el("div", { className: "menu-head-text" }, [
          el("div", { className: "menu-head-name", textContent: account.displayName }),
          el("div", { className: "menu-head-mail", textContent: `${account.roleLabel} · ${account.email}` }),
          el("div", { className: "note-line", style: { marginTop: "2px" }, textContent: account.hint })
        ]),
        el("div", { className: "item-end" }, [el("span", { className: "badge", textContent: account.roleLabel })])
      ]
    );

  const modal = openModal({
    label: "Pilih akun demo",
    onClose: () => {
      if (!settled) {
        settled = true;
        rejectSelection(new Error("Masuk dibatalkan."));
      }
    },
    content: [
      el("h2", { className: "h2", textContent: "Pilih akun demo" }),
      el("p", {
        className: "lead",
        style: { marginBottom: "var(--s-4)", fontSize: "var(--fs-sm)" },
        textContent:
          "Login Google disimulasikan untuk demo lomba. Data tersimpan di browser ini dan tidak dikirim ke server mana pun."
      }),
      el("div", { className: "stack-sm" }, DEMO_ACCOUNTS.map(accountButton))
    ]
  });
  closeModal = modal.close;

  let rejectSelection = () => {};

  return new Promise((resolve, reject) => {
    resolveSelection = resolve;
    rejectSelection = reject;
  });
}

export function signInWithGooglePopup() {
  return renderAccountPicker();
}

export async function signOutAccount() {
  setCurrentUser(null);
}

export function getCurrentUser() {
  if (!currentAuthUser) currentAuthUser = loadSession();
  return currentAuthUser;
}
