// Autentikasi Cosmetic Loyalty Card via Firebase Auth (Google).
// Login demo akun dipilih di landing: "Masuk dengan Google" atau "Masuk dengan kode juri".
import {
  subscribeAuthState as fbSubscribeAuthState,
  signInWithGoogle as fbSignInWithGoogle,
  signOutAccount as fbSignOutAccount,
  getCurrentUser as fbGetCurrentUser,
  initFirebase
} from "./firebase.js";

initFirebase();

const authListeners = new Set();
let currentAuthUser = null;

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
      el("img", { className: "hero-media", src: "./assets/brand-logo.jpg", alt: "Cosmetic Loyalty Card", onerror: "this.style.display='none'" }),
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
  const unsubscribe = fbSubscribeAuthState((user) => {
    setCurrentUser(user);
  });
  return () => {
    authListeners.delete(callback);
    unsubscribe();
  };
}

export async function signInWithGooglePopup() {
  const user = await fbSignInWithGoogle();
  setCurrentUser(user);
  return user;
}

export async function signOutAccount() {
  await fbSignOutAccount();
  setCurrentUser(null);
}

export function getCurrentUser() {
  if (!currentAuthUser) currentAuthUser = fbGetCurrentUser();
  return currentAuthUser;
}

// el digunakan oleh renderInAppBrowserGuard (dihimbau dari utils.js untuk hindari duplikasi import)
// eslint-disable-next-line no-unused-vars
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === "className") node.className = v;
    else if (k === "textContent") node.textContent = String(v);
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
    else node.setAttribute(k, String(v));
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}
