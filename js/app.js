// Router Utama & Pengendali State Berbasis onAuthStateChanged + Pintasan Web PWA (tampilan baru)
import { DEFAULT_STORE_SETTINGS, isSuperAdminEmail } from "./config.js";
import { el, clearNode, showToast, initAppTheme, getAppTheme, applyAppTheme } from "./utils.js";
import { createIcon, createGoogleMark } from "./icons.js";
import {
  detectInAppBrowser,
  renderInAppBrowserGuard,
  subscribeAuthState,
  signInWithGooglePopup,
  signOutAccount
} from "./auth.js";
import {
  fetchStoreSettings,
  fetchCallerStaffRole,
  fetchCustomerProfile,
  bootstrapAdminStoreSetup
} from "./db.js";
import { renderRegisterView } from "./ui/register.js";
import { renderCustomerView } from "./ui/customer.js";
import { renderCashierView } from "./ui/cashier.js";
import { renderAdminDashboard } from "./ui/admin-dashboard.js";
import { stopActiveCameraStream } from "./ui/scanner.js";
import { unlockAudioOnFirstTap } from "./ui/stamp-anim.js";
import { openModal, segmented, initials } from "./ui/kit.js";

const appState = {
  user: null,
  role: "customer", // "admin" | "cashier" | "customer"
  isSuperAdmin: false,
  activeMode: "customer", // "admin" | "cashier" | "customer"
  settings: { ...DEFAULT_STORE_SETTINGS },
  customerProfile: null,
  isBootstrapping: true
};

// State untuk instalasi Pintasan Web (PWA Add to Home Screen)
let deferredInstallPrompt = null;
let closeAccountMenuFn = null;

function isRunningStandalonePwa() {
  return Boolean(
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true ||
      window.location.hostname === "appassets.androidplatform.net"
  );
}

window.addEventListener("beforeinstallprompt", (ev) => {
  ev.preventDefault();
  deferredInstallPrompt = ev;
  renderTopHeaderActions();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  showToast("Pintasan Nabila Loyalty berhasil dipasang di layar utama HP.");
  renderTopHeaderActions();
});

export function openPwaInstallGuideModal() {
  const guideRow = (title, text) =>
    el("div", { className: "item", style: { alignItems: "flex-start" } }, [
      el("div", { className: "item-icon" }, [createIcon("smartphone", 18)]),
      el("div", { className: "item-main" }, [
        el("div", { className: "item-title", textContent: title }),
        el("div", { className: "item-sub", style: { fontSize: "var(--fs-sm)" }, textContent: text })
      ])
    ]);

  const handle = openModal({
    label: "Pasang Pintasan di Layar Utama",
    content: [
      el("h2", { className: "h2", style: { marginBottom: "var(--s-1)" }, textContent: "Pasang di Layar Utama" }),
      el("p", {
        className: "lead",
        style: { marginBottom: "var(--s-4)" },
        textContent: "Pasang ikon Nabila Cosmetic di layar utama agar terbuka layar penuh dalam 1 ketukan."
      }),
      el("div", { className: "stack-sm", style: { marginBottom: "var(--s-5)" } }, [
        guideRow(
          "Android (Google Chrome)",
          "Ketuk ikon titik tiga di pojok kanan atas Chrome, lalu pilih ‘Tambahkan ke Layar Utama’ atau ‘Instal aplikasi’."
        ),
        guideRow(
          "iPhone / iPad (Safari)",
          "Ketuk ikon Bagikan (kotak dengan panah ke atas) di bilah bawah Safari, gulir ke bawah, lalu ketuk ‘Tambah ke Layar Utama’."
        )
      ]),
      el("button", { type: "button", className: "btn btn-primary btn-block", textContent: "Mengerti", onClick: () => handle.close() })
    ]
  });
}

async function handleInstallPwaClick() {
  if (deferredInstallPrompt) {
    try {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === "accepted") {
        deferredInstallPrompt = null;
      }
      return;
    } catch (e) {}
  }
  openPwaInstallGuideModal();
}

async function handleSignOut() {
  stopActiveCameraStream();
  await signOutAccount();
  showToast("Berhasil keluar dari akun.");
}

function renderSkeletonScreen() {
  const mainView = document.getElementById("main-view");
  if (!mainView) return;
  clearNode(mainView);
  mainView.appendChild(
    el("div", { className: "page no-nav" }, [
      el("div", { className: "skeleton", style: { height: "40px", width: "60%" } }),
      el("div", { className: "skeleton", style: { aspectRatio: "1.586 / 1", borderRadius: "22px" } }),
      el("div", { className: "skeleton", style: { height: "56px" } }),
      el("div", { className: "skeleton", style: { height: "120px" } })
    ])
  );
}

function themeMenuLabel() {
  return getAppTheme() === "dark" ? "Ganti ke Tema Terang" : "Ganti ke Tema Gelap";
}

function toggleTheme() {
  const next = getAppTheme() === "dark" ? "light" : "dark";
  applyAppTheme(next);
  showToast(next === "dark" ? "Tema Gelap aktif di perangkat ini." : "Tema Terang aktif di perangkat ini.");
}

function createThemeIconButton() {
  const isDark = getAppTheme() === "dark";
  const btn = el("button", {
    type: "button",
    id: "btn-theme-toggle",
    className: "icon-btn",
    title: themeMenuLabel(),
    "aria-label": themeMenuLabel(),
    onClick: () => {
      toggleTheme();
      renderTopHeaderActions();
    }
  }, [createIcon(isDark ? "sun" : "moon", 20)]);
  return btn;
}

function closeAccountMenu() {
  if (closeAccountMenuFn) {
    closeAccountMenuFn();
    closeAccountMenuFn = null;
  }
}

function roleLabelFor(role, isSuper) {
  if (isSuper) return "Super Admin";
  if (role === "admin") return "Admin";
  if (role === "cashier") return "Kasir";
  return "Pelanggan";
}

function buildAccountMenu(wrapper) {
  const user = appState.user;
  const displayName = user.displayName || appState.customerProfile?.name || user.email || "Akun";

  const themeItem = el("button", { type: "button", className: "menu-item", role: "menuitem", id: "menu-theme-item" }, [
    createIcon(getAppTheme() === "dark" ? "sun" : "moon", 18),
    el("span", { textContent: themeMenuLabel() })
  ]);
  themeItem.addEventListener("click", () => {
    toggleTheme();
    closeAccountMenu();
    renderTopHeaderActions();
  });

  const items = [
    el("div", { className: "menu-head" }, [
      el("div", { className: "avatar-lg", textContent: initials(displayName) }),
      el("div", { className: "menu-head-text" }, [
        el("div", { className: "menu-head-name", textContent: displayName }),
        el("div", { className: "menu-head-mail", textContent: user.email || "" }),
        el("div", { style: { marginTop: "6px" } }, [
          el("span", { className: "badge", textContent: roleLabelFor(appState.role, appState.isSuperAdmin) })
        ])
      ])
    ]),
    themeItem
  ];

  if (!isRunningStandalonePwa()) {
    const installItem = el("button", { type: "button", className: "menu-item", role: "menuitem" }, [
      createIcon("smartphone", 18),
      el("span", { textContent: "Pasang di HP" })
    ]);
    installItem.addEventListener("click", () => {
      closeAccountMenu();
      handleInstallPwaClick();
    });
    items.push(installItem);
  }

  const logoutItem = el("button", { type: "button", id: "btn-logout", className: "menu-item is-danger", role: "menuitem" }, [
    createIcon("log-out", 18),
    el("span", { textContent: "Keluar" })
  ]);
  logoutItem.addEventListener("click", async () => {
    closeAccountMenu();
    await handleSignOut();
  });
  items.push(logoutItem);

  return el("div", { className: "menu-panel", role: "menu" }, items);
}

function renderLoginScreen() {
  const mainView = document.getElementById("main-view");
  if (!mainView) return;
  clearNode(mainView);
  renderTopHeaderActions();

  let isSigningIn = false;

  const loginBtn = el(
    "button",
    {
      type: "button",
      id: "btn-google-login",
      className: "btn btn-lg btn-block btn-google",
      onClick: async () => {
        if (isSigningIn) return;
        isSigningIn = true;
        loginBtn.disabled = true;
        loginBtn.textContent = "Memproses…";
        try {
          await signInWithGooglePopup();
          // Navigasi HANYA digerakkan oleh onAuthStateChanged
        } catch (err) {
          isSigningIn = false;
          loginBtn.disabled = false;
          clearNode(loginBtn);
          loginBtn.appendChild(createGoogleMark(20));
          loginBtn.appendChild(document.createTextNode("Masuk dengan Google"));
          showToast(err.message || "Gagal masuk dengan Google. Silakan coba lagi.");
        }
      }
    },
    [createGoogleMark(20), "Masuk dengan Google"]
  );

  const step = (n, strong, rest) =>
    el("div", { className: "step" }, [
      el("span", { className: "step-num", textContent: String(n) }),
      el("div", {}, [el("strong", { textContent: strong }), ` ${rest}`])
    ]);

  const target = appState.settings?.stampTarget || 10;

  mainView.appendChild(
    el("div", { className: "page no-nav", style: { paddingTop: "var(--s-6)" } }, [
      el("div", { className: "card hero-panel" }, [
        el("img", { className: "hero-media", src: "./assets/brand-logo.jpg", alt: "Logo Nabila Cosmetic" }),
        el("div", { className: "hero-panel-body" }, [
          el("div", {}, [
            el("h1", { className: "h1", textContent: "Kartu member digital" }),
            el("p", {
              className: "lead",
              style: { marginTop: "var(--s-2)", fontSize: "var(--fs-md)" },
              textContent: "Kumpulkan stempel belanja langsung di HP — tanpa kartu kertas yang bisa hilang."
            })
          ]),
          el("div", { className: "steps" }, [
            step(1, "Masuk", "dengan akun Google, selesai dalam 30 detik."),
            step(2, "Tunjukkan QR", "pribadi kamu ke kasir setiap belanja."),
            step(3, `Kumpulkan ${target} stempel`, "lalu tukar dengan voucher hadiah.")
          ]),
          loginBtn,
          el("p", { className: "note-line", textContent: "Yang disimpan hanya nama, email, dan riwayat stempel kamu." })
        ])
      ])
    ])
  );
}

function renderTopHeaderActions() {
  closeAccountMenu();
  const topActions = document.getElementById("top-bar-actions");
  const modeBar = document.getElementById("mode-bar");
  const storeNameEl = document.getElementById("header-store-name");
  const roleBadgeEl = document.getElementById("header-role-badge");
  if (!topActions) return;
  clearNode(topActions);
  if (modeBar) {
    clearNode(modeBar);
    modeBar.hidden = true;
  }

  if (storeNameEl) {
    storeNameEl.textContent = appState.settings?.storeName || "Nabila Cosmetic";
  }

  if (!appState.user) {
    if (roleBadgeEl) roleBadgeEl.textContent = "Kartu Member";
    topActions.appendChild(createThemeIconButton());
    if (!isRunningStandalonePwa()) {
      topActions.appendChild(
        el("button", {
          type: "button",
          className: "icon-btn",
          title: "Pasang di HP",
          "aria-label": "Pasang di HP",
          onClick: handleInstallPwaClick
        }, [createIcon("smartphone", 20)])
      );
    }
    return;
  }

  const modeLabels = {
    admin: appState.isSuperAdmin ? "Super Admin" : "Dasbor Admin",
    cashier: "Layar Kasir",
    customer: "Kartu Member"
  };
  if (roleBadgeEl) {
    roleBadgeEl.textContent = modeLabels[appState.activeMode] || "Kartu Member";
  }

  // Pengalih mode: Admin (Admin / Kasir / Pelanggan) & Kasir (Kasir / Pelanggan)
  if ((appState.role === "admin" || appState.role === "cashier") && modeBar) {
    const modes =
      appState.role === "admin"
        ? [
            { id: "admin", label: "Admin" },
            { id: "cashier", label: "Kasir" },
            { id: "customer", label: "Pelanggan" }
          ]
        : [
            { id: "cashier", label: "Kasir" },
            { id: "customer", label: "Pelanggan" }
          ];

    const seg = segmented({
      options: modes,
      value: appState.activeMode,
      label: "Pindah Mode Tampilan",
      onSelect: (id) => {
        if (id === appState.activeMode) return;
        stopActiveCameraStream();
        appState.activeMode = id;
        renderAuthenticatedScreen();
      }
    });
    modeBar.appendChild(seg.node);
    modeBar.hidden = false;
  }

  // Tombol akun + menu (tema, pasang di HP, keluar)
  const displayName = appState.user.displayName || appState.customerProfile?.name || appState.user.email || "Akun";
  const avatarBtn = el("button", {
    type: "button",
    id: "btn-account-menu",
    className: "avatar-btn",
    "aria-haspopup": "menu",
    "aria-expanded": "false",
    "aria-label": "Menu akun",
    textContent: initials(displayName)
  });

  avatarBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const existing = topActions.querySelector(".menu-panel");
    if (existing) {
      closeAccountMenu();
      return;
    }
    const panel = buildAccountMenu(topActions);
    topActions.appendChild(panel);
    avatarBtn.setAttribute("aria-expanded", "true");
    const onDocClick = (e) => {
      if (!panel.contains(e.target) && e.target !== avatarBtn) closeAccountMenu();
    };
    const onKey = (e) => {
      if (e.key === "Escape") closeAccountMenu();
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    closeAccountMenuFn = () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
      if (panel.parentNode) panel.parentNode.removeChild(panel);
      avatarBtn.setAttribute("aria-expanded", "false");
    };
  });

  topActions.appendChild(avatarBtn);
}

async function handleBootstrapAdmin() {
  try {
    showToast("Menyiapkan pengaturan awal toko & katalog hadiah…");
    const newSettings = await bootstrapAdminStoreSetup();
    appState.settings = { ...appState.settings, ...(newSettings || {}) };
    appState.role = "admin";
    appState.activeMode = "admin";
    showToast("Pengaturan toko siap. Anda dapat berpindah antara Admin, Kasir, dan Pelanggan di atas.");
    renderAuthenticatedScreen();
  } catch (err) {
    showToast(err.message);
  }
}

function renderAuthenticatedScreen() {
  renderTopHeaderActions();
  const mainView = document.getElementById("main-view");
  if (!mainView) return;
  clearNode(mainView);
  window.scrollTo({ top: 0 });

  if (appState.activeMode === "admin" && appState.role === "admin") {
    mainView.appendChild(
      renderAdminDashboard({
        currentUser: appState.user,
        settings: appState.settings,
        onSettingsUpdated: (updated) => {
          appState.settings = { ...appState.settings, ...updated };
          renderTopHeaderActions();
        }
      })
    );
    return;
  }

  if (appState.activeMode === "cashier" && (appState.role === "admin" || appState.role === "cashier")) {
    mainView.appendChild(
      renderCashierView({
        currentUser: appState.user,
        settings: appState.settings
      })
    );
    return;
  }

  // Mode Pelanggan: jika belum punya profil customers/{uid}, tampilkan form pendaftaran
  if (!appState.customerProfile) {
    mainView.appendChild(
      renderRegisterView({
        user: appState.user,
        settings: appState.settings,
        onRegistered: (newProfile) => {
          appState.customerProfile = newProfile;
          renderAuthenticatedScreen();
        },
        onBootstrapAdmin: isSuperAdminEmail(appState.user?.email) ? handleBootstrapAdmin : null
      })
    );
    return;
  }

  mainView.appendChild(
    renderCustomerView({
      customer: appState.customerProfile,
      settings: appState.settings,
      canInstall: !isRunningStandalonePwa(),
      onInstallClick: handleInstallPwaClick,
      onSignOut: handleSignOut,
      onRefreshCustomer: async () => {
        appState.customerProfile = await fetchCustomerProfile(appState.user.uid);
        renderAuthenticatedScreen();
      }
    })
  );
}

function registerServiceWorkerWithUpdatePrompt() {
  if (!("serviceWorker" in navigator)) return;
  if (window.location.hostname === "appassets.androidplatform.net") return;
  if (window.location.protocol !== "https:" && window.location.hostname !== "localhost") return;

  navigator.serviceWorker
    .register("./sw.js")
    .then((reg) => {
      reg.addEventListener("updatefound", () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener("statechange", () => {
          if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
            showToast("Versi baru tersedia — Muat ulang", {
              duration: 12000,
              actionLabel: "Muat ulang",
              onAction: () => {
                newWorker.postMessage({ type: "SKIP_WAITING" });
                window.location.reload();
              }
            });
          }
        });
      });
    })
    .catch(() => {});
}

// Inisialisasi Aplikasi
function initApp() {
  initAppTheme();
  unlockAudioOnFirstTap();
  registerServiceWorkerWithUpdatePrompt();

  const inAppInfo = detectInAppBrowser();
  if (inAppInfo.isInApp) {
    const mainView = document.getElementById("main-view");
    if (mainView) {
      clearNode(mainView);
      mainView.appendChild(renderInAppBrowserGuard(inAppInfo));
    }
    return;
  }

  renderSkeletonScreen();

  // Satu-satunya penggerak navigasi: onAuthStateChanged
  subscribeAuthState(async (user) => {
    stopActiveCameraStream();
    appState.user = user;

    if (!user) {
      appState.role = "customer";
      appState.isSuperAdmin = false;
      appState.activeMode = "customer";
      appState.customerProfile = null;
      appState.isBootstrapping = false;
      renderLoginScreen();
      return;
    }

    renderSkeletonScreen();
    try {
      const isSuper = isSuperAdminEmail(user.email);
      if (isSuper) {
        try {
          await bootstrapAdminStoreSetup();
        } catch (e) {}
      }

      const [settings, staffInfo, customerProfile] = await Promise.all([
        fetchStoreSettings(),
        fetchCallerStaffRole(user.email),
        fetchCustomerProfile(user.uid)
      ]);
      appState.settings = settings || { ...DEFAULT_STORE_SETTINGS };
      appState.isSuperAdmin = Boolean(isSuper || staffInfo.isSuperAdmin);
      appState.role = isSuper ? "admin" : staffInfo.active ? staffInfo.role : "customer";
      appState.customerProfile = customerProfile || null;

      if (appState.role === "admin") {
        appState.activeMode = "admin";
      } else if (appState.role === "cashier") {
        appState.activeMode = "cashier";
      } else {
        appState.activeMode = "customer";
      }
    } catch (err) {
      const isSuper = isSuperAdminEmail(user.email);
      appState.isSuperAdmin = isSuper;
      appState.role = isSuper ? "admin" : "customer";
      appState.activeMode = isSuper ? "admin" : "customer";
    } finally {
      appState.isBootstrapping = false;
      renderAuthenticatedScreen();
    }
  });
}

initApp();
