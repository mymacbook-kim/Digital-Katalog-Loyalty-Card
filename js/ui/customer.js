// Layar Pelanggan (tampilan baru): 4 tab — Kartu, Hadiah, Riwayat, Akun. Semua fungsi lama dipertahankan.
import {
  el,
  clearNode,
  formatRupiah,
  formatWibDateTime,
  showToast,
  setAmbientGlowTheme,
  getAppTheme,
  applyAppTheme
} from "../utils.js";
import { createCard3DComponent, openFlatQrModal } from "./card3d.js";
import { createIcon, createRewardIcon } from "../icons.js";
import { resolveInstagramUrl } from "../config.js";
import { playStampHandleSequence, getAudioMutedState, toggleAudioMutedState } from "./stamp-anim.js";
import { saveCustomerCardTheme, fetchCustomerTransactions, fetchActiveRewards } from "../db.js";
import {
  createNav,
  emptyState,
  skeletonList,
  switchRow,
  segmented,
  badge,
  firstName,
  initials,
  whatsappUrl,
  sectionHead
} from "./kit.js";

const CARD_THEMES = [
  { id: "crimson", name: "Merah Marun Klasik", desc: "Warna resmi Nabila Cosmetic dengan aksen emas" },
  { id: "coral", name: "Koral Nabila", desc: "Nuansa hangat koral dengan kontras tinggi yang mudah dibaca" },
  { id: "obsidian", name: "Hitam Obsidian VIP", desc: "Tampilan elegan gelap metalik berlapis emas" }
];

export function renderCustomerView({
  customer,
  settings,
  canInstall = false,
  onInstallClick = null,
  onSignOut = null,
  onRefreshCustomer
}) {
  let activeCustomer = { ...customer };
  let activeTab = "kartu";
  let transactionsList = [];
  let rewardsList = [];
  let isLoadingData = true;
  let pendingStampAnim = null;

  const target = () => Number(activeCustomer.cardTarget || settings?.stampTarget || 10);

  const initialTheme = CARD_THEMES.some((t) => t.id === activeCustomer.cardTheme) ? activeCustomer.cardTheme : "crimson";
  setAmbientGlowTheme(initialTheme);

  const showQr = () =>
    openFlatQrModal({
      uniqueCode: activeCustomer.uniqueCode,
      customerName: activeCustomer.name,
      settings
    });

  const cardComp = createCard3DComponent({
    customer: activeCustomer,
    settings,
    onOpenQrModal: () => showQr()
  });

  const panelEl = el("div", { className: "page" });

  // ---------- Tab: Kartu ----------
  function renderKartuTab() {
    const stamps = Math.max(0, Math.min(target(), Number(activeCustomer.stamps || 0)));
    const remaining = Math.max(0, target() - stamps);
    const pct = Math.round((stamps / Math.max(1, target())) * 100);
    const minSpend = formatRupiah(settings?.minSpend || 85000);

    let remainingText = `${remaining} stempel lagi untuk 1 voucher hadiah.`;
    if (stamps === 0) remainingText = `Belanja min. ${minSpend} untuk mendapatkan stempel pertama kamu.`;
    else if (remaining === 1) remainingText = "1 stempel lagi — kartu penuh berarti 1 voucher hadiah!";

    const playPreview = () => {
      const slotIdx = Math.max(0, (Number(activeCustomer.stamps || 1) - 1) % target());
      playStampHandleSequence({ cardComponent: cardComp, targetSlotIndex: slotIdx, isFullCard: false });
    };

    panelEl.appendChild(
      el("div", { className: "stack-sm" }, [
        el("h1", { className: "h1", textContent: `Halo, ${firstName(activeCustomer.name) || "Member"}` }),
        el("p", { className: "lead", style: { fontSize: "var(--fs-md)" }, textContent: `Belanja min. ${minSpend} per struk = 1 stempel.` })
      ])
    );

    panelEl.appendChild(
      el("div", { style: { padding: "var(--s-2) 0 var(--s-3)" } }, [
        cardComp.element,
        el("p", { className: "card-hint", textContent: "Ketuk kartu untuk membalik · geser untuk memiringkan" })
      ])
    );

    panelEl.appendChild(
      el("div", { className: "stack-sm" }, [
        el("button", {
          type: "button",
          id: "btn-open-flat-qr",
          className: "btn btn-primary btn-lg btn-block",
          icon: "qr-code",
          iconSize: 20,
          textContent: "Tunjukkan QR ke Kasir",
          onClick: showQr
        }),
        el("div", { className: "method-grid" }, [
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-sm",
            icon: "flip-horizontal",
            textContent: "Balik Kartu",
            onClick: () => cardComp.flipCard()
          }),
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-sm",
            icon: "stamp",
            textContent: "Lihat Animasi Stempel",
            onClick: playPreview
          })
        ])
      ])
    );

    panelEl.appendChild(
      el("div", { className: "card stack" }, [
        el("div", { className: "row-between" }, [
          el("div", {}, [
            el("div", { className: "label-sm", textContent: "Stempel kartu aktif" }),
            el("div", {
              className: "num",
              style: { fontFamily: "var(--font-display)", fontSize: "var(--fs-2xl)", fontWeight: "700", lineHeight: "1.1" },
              textContent: `${stamps} / ${target()}`
            })
          ]),
          badge(`Kartu ke-${Number(activeCustomer.completedCards || 0) + 1}`, { icon: "layers" })
        ]),
        el("div", { className: "progress", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(target()), "aria-valuenow": String(stamps) }, [
          el("div", { className: "progress-fill", style: { width: `${pct}%` } })
        ]),
        el("p", { className: "lead", textContent: remainingText }),
        el("div", { className: "stat-tiles" }, [
          el("div", { className: "stat-tile" }, [
            el("div", { className: "stat-val", textContent: String(activeCustomer.availableVouchers || 0) }),
            el("div", { className: "stat-lbl", textContent: "Voucher hadiah" })
          ]),
          el("div", { className: "stat-tile" }, [
            el("div", { className: "stat-val", textContent: String(activeCustomer.completedCards || 0) }),
            el("div", { className: "stat-lbl", textContent: "Kartu selesai" })
          ])
        ])
      ])
    );
  }

  // ---------- Tab: Hadiah (voucher, katalog, koleksi) ----------
  function renderHadiahTab() {
    const voucherCount = Number(activeCustomer.availableVouchers || 0);

    panelEl.appendChild(
      el("div", { className: "card card-hero stack" }, [
        el("div", { className: "row" }, [
          el("div", {
            className: "num",
            style: { fontFamily: "var(--font-display)", fontSize: "3rem", fontWeight: "700", lineHeight: "1" },
            textContent: String(voucherCount)
          }),
          el("div", {}, [
            el("div", { className: "h3", style: { color: "#FFF8F0" }, textContent: "Voucher hadiah siap tukar" }),
            el("div", {
              className: "muted",
              style: { fontSize: "var(--fs-sm)" },
              textContent: voucherCount > 0 ? "Tukar dengan hadiah pilihan di katalog." : "Selesaikan 1 kartu penuh untuk mendapatkannya."
            })
          ])
        ]),
        el("p", {
          className: "muted",
          style: { fontSize: "var(--fs-sm)" },
          textContent: "Tunjukkan QR pribadi kamu ke kasir, lalu pilih hadiahnya di toko."
        }),
        el("button", {
          type: "button",
          className: "btn btn-block",
          style: { background: "#FFF8F0", color: "#8E0001", borderColor: "#FFF8F0" },
          icon: "qr-code",
          textContent: "Tunjukkan QR",
          onClick: showQr
        })
      ])
    );

    panelEl.appendChild(sectionHead("Katalog hadiah toko", "Hadiah yang bisa ditukar dengan 1 voucher."));

    if (isLoadingData) {
      panelEl.appendChild(skeletonList(2, 68));
    } else if (!rewardsList.length) {
      panelEl.appendChild(emptyState({ icon: "gift", title: "Katalog sedang diperbarui", text: "Toko sedang menyiapkan hadiah terbaru. Cek lagi nanti ya." }));
    } else {
      const listWrap = el("div", { className: "list" });
      rewardsList.forEach((rw) => {
        listWrap.appendChild(
          el("div", { className: "item" }, [
            el("div", { className: "reward-icon-box" }, [createRewardIcon(rw.icon)]),
            el("div", { className: "item-main" }, [
              el("div", { className: "item-title", textContent: rw.title || "Hadiah Nabila" }),
              el("div", { className: "item-sub", textContent: rw.description || "Tukar dengan 1 Voucher Hadiah Kartu Penuh" })
            ]),
            el("div", { className: "item-end" }, [badge("1 voucher")])
          ])
        );
      });
      panelEl.appendChild(listWrap);
    }

    // Koleksi Kartu Selesai: dibentuk dari transaksi stamp dengan completedCardsDelta == 1 yang tidak dibatalkan
    const voidedRefSet = new Set(transactionsList.filter((tx) => tx.type === "void" && tx.refTxId).map((tx) => tx.refTxId));
    const completedTxList = transactionsList.filter(
      (tx) => tx.type === "stamp" && Number(tx.completedCardsDelta) === 1 && !voidedRefSet.has(tx.id)
    );
    const completedCount = activeCustomer.completedCards || completedTxList.length;

    panelEl.appendChild(
      el("div", { style: { marginTop: "var(--s-3)" } }, [
        sectionHead(`Koleksi kartu selesai (${completedCount})`, "Kartu penuh tersimpan di sini.")
      ])
    );

    if (isLoadingData) {
      panelEl.appendChild(skeletonList(1, 64));
    } else if (!completedTxList.length && !activeCustomer.completedCards) {
      panelEl.appendChild(
        emptyState({ icon: "layers", title: "Belum ada kartu yang selesai", text: "Setiap kartu yang mencapai target penuh akan tersimpan di koleksi ini." })
      );
    } else {
      const list = el("div", { className: "list" });
      completedTxList.forEach((tx, index) => {
        list.appendChild(
          el("div", { className: "item", style: { borderColor: "var(--tint-line)" } }, [
            el("div", { className: "item-icon" }, [createIcon("crown", 20)]),
            el("div", { className: "item-main" }, [
              el("div", { className: "item-title", textContent: `Kartu Penuh #${completedTxList.length - index}` }),
              el("div", { className: "item-sub", textContent: `Selesai pada ${formatWibDateTime(tx.createdAtMillis || tx.createdAt)}` })
            ]),
            el("div", { className: "item-end" }, [badge("+1 voucher", { icon: "ticket" })])
          ])
        );
      });
      panelEl.appendChild(list);
    }
  }

  // ---------- Tab: Riwayat ----------
  function renderRiwayatTab() {
    panelEl.appendChild(sectionHead("Riwayat stempel & penukaran", "Semua stempel dan hadiah kamu tercatat di sini."));

    if (isLoadingData) {
      panelEl.appendChild(skeletonList(4, 64));
      return;
    }
    if (!transactionsList.length) {
      panelEl.appendChild(
        emptyState({
          icon: "history",
          title: "Belum ada riwayat transaksi",
          text: `Belanja minimal ${formatRupiah(settings?.minSpend || 85000)} dan tunjukkan QR ke kasir untuk mendapatkan stempel pertama kamu.`
        })
      );
      return;
    }

    const list = el("div", { className: "list" });
    transactionsList.forEach((tx) => {
      let label = "Stempel Belanja";
      let badgeText = "+1 stempel";
      let badgeVariant = "success";
      let icon = "stamp";
      let iconTone = "is-success";
      if (tx.type === "redeem_voucher") {
        label = `Tukar Hadiah: ${tx.rewardTitle || "Hadiah Toko"}`;
        badgeText = "-1 voucher";
        badgeVariant = "";
        icon = "gift";
        iconTone = "";
      } else if (tx.type === "void") {
        label = "Pembatalan Stempel";
        badgeText = "-1 stempel";
        badgeVariant = "danger";
        icon = "rotate-ccw";
        iconTone = "is-danger";
      } else if (Number(tx.completedCardsDelta) === 1) {
        label = "Stempel Penutup Kartu Penuh";
        badgeText = "+1 voucher";
        badgeVariant = "";
        icon = "ticket";
        iconTone = "";
      }

      list.appendChild(
        el("div", { className: "item" }, [
          el("div", { className: `item-icon ${iconTone}`.trim() }, [createIcon(icon, 20)]),
          el("div", { className: "item-main" }, [
            el("div", { className: "item-title", textContent: label }),
            el("div", { className: "item-sub", textContent: formatWibDateTime(tx.createdAtMillis || tx.createdAt) })
          ]),
          el("div", { className: "item-end" }, [badge(badgeText, { variant: badgeVariant })])
        ])
      );
    });
    panelEl.appendChild(list);
  }

  // ---------- Tab: Akun (warna kartu, suara, sensor gerak, tema, kontak, keluar) ----------
  function renderAkunTab() {
    const code = activeCustomer.uniqueCode || "NBL-00000";

    panelEl.appendChild(
      el("div", { className: "card row" }, [
        el("div", { className: "avatar avatar-lg", textContent: initials(activeCustomer.name) }),
        el("div", { className: "grow" }, [
          el("div", { className: "h3", style: { overflowWrap: "anywhere" }, textContent: activeCustomer.name || "Pelanggan Nabila" }),
          el("div", { className: "mono", style: { color: "var(--accent)", fontWeight: "700" }, textContent: code }),
          activeCustomer.email ? el("div", { className: "item-sub", textContent: activeCustomer.email }) : null
        ]),
        el("button", {
          type: "button",
          className: "icon-btn",
          title: "Salin kode member",
          "aria-label": "Salin kode member",
          onClick: async () => {
            try {
              await navigator.clipboard.writeText(code);
              showToast("Kode member disalin.");
            } catch (e) {
              showToast("Gagal menyalin kode. Catat kode secara manual.");
            }
          }
        }, [createIcon("copy", 18)])
      ])
    );

    // Warna kartu
    panelEl.appendChild(sectionHead("Warna kartu", "Pilih tampilan kartu 3D kamu."));
    const swatchList = el("div", { className: "list" });
    const paintSwatches = () => {
      clearNode(swatchList);
      CARD_THEMES.forEach((th) => {
        const isCurrent = (activeCustomer.cardTheme || "crimson") === th.id;
        swatchList.appendChild(
          el(
            "button",
            {
              type: "button",
              className: `swatch ${isCurrent ? "selected" : ""}`,
              "aria-pressed": isCurrent ? "true" : "false",
              onClick: async () => {
                if (isCurrent) return;
                activeCustomer.cardTheme = th.id;
                cardComp.setThemeClass(th.id);
                setAmbientGlowTheme(th.id);
                paintSwatches();
                try {
                  await saveCustomerCardTheme(th.id);
                  showToast(`Warna kartu diubah ke ${th.name}`);
                } catch (err) {
                  showToast(err.message);
                }
              }
            },
            [
              el("span", { className: `swatch-chip ${th.id}` }),
              el("span", { className: "grow" }, [
                el("span", { className: "item-title", style: { display: "block" }, textContent: th.name }),
                el("span", { className: "item-sub", style: { display: "block" }, textContent: th.desc })
              ]),
              isCurrent ? badge("Dipakai", { icon: "check" }) : null
            ]
          )
        );
      });
    };
    paintSwatches();
    panelEl.appendChild(swatchList);

    // Pengaturan tampilan & suara
    panelEl.appendChild(sectionHead("Pengaturan"));
    const settingsList = el("div", { className: "list" });

    const sound = switchRow({
      title: "Suara ketukan stempel",
      sub: "Bunyi saat stempel baru masuk ke kartu",
      icon: "volume-2",
      checked: !getAudioMutedState(),
      id: "switch-sound",
      onChange: (_checked, input) => {
        const muted = toggleAudioMutedState();
        input.checked = !muted;
        showToast(muted ? "Suara ketukan stempel dibisukan." : "Suara ketukan stempel diaktifkan.");
      }
    });
    settingsList.appendChild(sound.node);

    settingsList.appendChild(
      el("button", { type: "button", className: "item", onClick: () => cardComp.requestMotionTilt() }, [
        el("div", { className: "item-icon is-muted" }, [createIcon("smartphone", 18)]),
        el("div", { className: "item-main" }, [
          el("div", { className: "item-title", textContent: "Sensor gerak" }),
          el("div", { className: "item-sub", textContent: "Kartu ikut miring saat HP digerakkan" })
        ]),
        el("div", { className: "item-end" }, [createIcon("chevron-right", 18)])
      ])
    );

    const themeSeg = segmented({
      label: "Tema aplikasi",
      value: getAppTheme(),
      options: [
        { id: "light", label: "Terang" },
        { id: "dark", label: "Gelap" }
      ],
      onSelect: (id) => {
        applyAppTheme(id);
        showToast(id === "dark" ? "Tema Gelap aktif di perangkat ini." : "Tema Terang aktif di perangkat ini.");
      }
    });
    settingsList.appendChild(
      el("div", { className: "item" }, [
        el("div", { className: "item-icon is-muted" }, [createIcon("palette", 18)]),
        el("div", { className: "item-main" }, [el("div", { className: "item-title", textContent: "Tema aplikasi" })]),
        el("div", { className: "item-end" }, [themeSeg.node])
      ])
    );

    if (canInstall && typeof onInstallClick === "function") {
      settingsList.appendChild(
        el("button", { type: "button", className: "item", onClick: onInstallClick }, [
          el("div", { className: "item-icon is-muted" }, [createIcon("download", 18)]),
          el("div", { className: "item-main" }, [
            el("div", { className: "item-title", textContent: "Pasang di layar utama" }),
            el("div", { className: "item-sub", textContent: "Buka lebih cepat seperti aplikasi biasa" })
          ]),
          el("div", { className: "item-end" }, [createIcon("chevron-right", 18)])
        ])
      );
    }
    panelEl.appendChild(settingsList);

    // Kontak toko
    const igDisplay = settings?.contactInstagram || "@nabilacosmetictanjung";
    const waDisplay = settings?.contactWhatsapp || "08152007762";
    const waHref = whatsappUrl(waDisplay);
    panelEl.appendChild(sectionHead("Hubungi toko"));
    const contactList = el("div", { className: "list" }, [
      el("a", {
        className: "item",
        href: resolveInstagramUrl(igDisplay),
        target: "_blank",
        rel: "noopener noreferrer",
        style: { textDecoration: "none" }
      }, [
        el("div", { className: "item-icon is-muted" }, [createIcon("instagram", 18)]),
        el("div", { className: "item-main" }, [
          el("div", { className: "item-title", textContent: "Instagram" }),
          el("div", { className: "item-sub", textContent: igDisplay.startsWith("http") ? "@nabilacosmetictanjung" : igDisplay })
        ]),
        el("div", { className: "item-end" }, [createIcon("chevron-right", 18)])
      ]),
      waHref
        ? el("a", {
            className: "item",
            href: waHref,
            target: "_blank",
            rel: "noopener noreferrer",
            style: { textDecoration: "none" }
          }, [
            el("div", { className: "item-icon is-muted" }, [createIcon("message-circle", 18)]),
            el("div", { className: "item-main" }, [
              el("div", { className: "item-title", textContent: "WhatsApp" }),
              el("div", { className: "item-sub", textContent: waDisplay })
            ]),
            el("div", { className: "item-end" }, [createIcon("chevron-right", 18)])
          ])
        : null
    ]);
    panelEl.appendChild(contactList);

    if (typeof onSignOut === "function") {
      panelEl.appendChild(
        el("button", {
          type: "button",
          id: "btn-logout-customer",
          className: "btn btn-danger btn-block",
          icon: "log-out",
          textContent: "Keluar dari akun",
          onClick: onSignOut
        })
      );
    }
  }

  // ---------- Navigasi ----------
  function renderActiveTab() {
    clearNode(panelEl);
    if (activeTab === "kartu") renderKartuTab();
    else if (activeTab === "hadiah") renderHadiahTab();
    else if (activeTab === "riwayat") renderRiwayatTab();
    else renderAkunTab();
  }

  const nav = createNav({
    label: "Menu Pelanggan",
    active: activeTab,
    items: [
      { id: "kartu", label: "Kartu", icon: "credit-card" },
      { id: "hadiah", label: "Hadiah", icon: "gift" },
      { id: "riwayat", label: "Riwayat", icon: "history" },
      { id: "akun", label: "Akun", icon: "user" }
    ],
    onSelect: (id) => {
      activeTab = id;
      nav.setActive(id);
      renderActiveTab();
      window.scrollTo({ top: 0 });
      if (id === "kartu" && typeof pendingStampAnim === "function") {
        const run = pendingStampAnim;
        pendingStampAnim = null;
        setTimeout(run, 350);
      }
    }
  });

  const voucherTotal = Number(activeCustomer.availableVouchers || 0);
  if (voucherTotal > 0) {
    const giftBtn = nav.node.querySelectorAll(".nav-item")[1];
    if (giftBtn) giftBtn.appendChild(el("span", { className: "nav-badge", textContent: String(voucherTotal) }));
  }

  // Muat riwayat transaksi & katalog hadiah aktif + cek apakah ada animasi stempel baru yang belum diputar
  Promise.all([fetchCustomerTransactions(activeCustomer.uid), fetchActiveRewards()])
    .then(([txs, rws]) => {
      transactionsList = txs || [];
      rewardsList = rws || [];
      isLoadingData = false;
      if (activeTab === "hadiah" || activeTab === "riwayat") renderActiveTab();

      const lastTxId = activeCustomer.lastTxId;
      const seenKey = `nabila_lastAnimatedTx_${activeCustomer.uid}`;
      const prevSeenTx = localStorage.getItem(seenKey);
      if (lastTxId && !lastTxId.startsWith("void_") && lastTxId !== prevSeenTx) {
        localStorage.setItem(seenKey, lastTxId);
        const latestTx = transactionsList.find((t) => t.id === lastTxId);
        if (latestTx && latestTx.type === "stamp") {
          const isFull = Number(latestTx.completedCardsDelta) === 1;
          const targetIdx = isFull ? target() - 1 : Math.max(0, Number(activeCustomer.stamps || 1) - 1);
          const run = () =>
            playStampHandleSequence({ cardComponent: cardComp, targetSlotIndex: targetIdx, isFullCard: isFull });
          if (activeTab === "kartu") setTimeout(run, 350);
          else pendingStampAnim = run;
        }
      }
    })
    .catch(() => {
      isLoadingData = false;
      if (activeTab === "hadiah" || activeTab === "riwayat") renderActiveTab();
      showToast("Gagal memuat riwayat dan katalog hadiah. Coba buka ulang aplikasi.");
    });

  renderActiveTab();

  return el("div", { className: "cust-root" }, [panelEl, nav.node]);
}
