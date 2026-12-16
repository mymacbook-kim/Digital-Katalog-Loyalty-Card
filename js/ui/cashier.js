// Layar Kasir (tampilan baru): Pindai/Cari, Baris Stempel 2D, Beri Stempel Atomik, Toast Batalkan 10 Detik, & Tukar Hadiah
import { el, clearNode, formatRupiah, getWibDateKey, showToast } from "../utils.js";
import { createScannerPanel, stopActiveCameraStream } from "./scanner.js";
import { createIcon, createRewardIcon, setLabel } from "../icons.js";
import {
  playCashierStampOverlayAnimation,
  ensureAudioUnlocked,
  getAudioMutedState,
  toggleAudioMutedState
} from "./stamp-anim.js";
import {
  lookupCustomerByCode,
  searchCustomersByPrefix,
  giveStampToCustomer,
  undoCustomerLastStamp,
  redeemCustomerVoucher,
  fetchCustomerProfile,
  fetchActiveRewards
} from "../db.js";
import { openModal, badge, banner, emptyState, initials } from "./kit.js";

export function renderCashierView({ currentUser, settings }) {
  stopActiveCameraStream();

  let selectedCustomer = null;
  let searchResults = [];
  let isProcessingAction = false;
  let activeRewards = [];

  fetchActiveRewards().then((rws) => {
    activeRewards = rws || [];
  });

  const rightDetailCol = el("div", { id: "cashier-customer-detail-col" });

  function canGiveStampToday(cust) {
    if (!cust) return { allowed: false, reason: "" };
    if (cust.uid === currentUser?.uid) {
      return { allowed: false, reason: "Tidak bisa memberi stempel ke akun sendiri." };
    }
    const lastTs = cust.lastStampAt;
    if (!lastTs) return { allowed: true, reason: "" };

    let lastMillis = 0;
    if (typeof lastTs === "number") lastMillis = lastTs;
    else if (lastTs.seconds) lastMillis = lastTs.seconds * 1000;
    else if (typeof lastTs.toDate === "function") lastMillis = lastTs.toDate().getTime();

    if (!lastMillis) return { allowed: true, reason: "" };

    if (settings?.oneStampPerDay !== false) {
      if (getWibDateKey(lastMillis) === getWibDateKey(Date.now())) {
        return { allowed: false, reason: "Pelanggan ini sudah dapat stempel hari ini." };
      }
    } else {
      const cooldownSec = Number(settings?.cooldownSeconds || 60);
      const elapsedSec = Math.floor((Date.now() - lastMillis) / 1000);
      if (elapsedSec < cooldownSec) {
        return {
          allowed: false,
          reason: `Jeda aktif — tunggu ${cooldownSec - elapsedSec} detik lagi.`
        };
      }
    }
    return { allowed: true, reason: "" };
  }

  function openRedeemRewardModal(cust) {
    if (!activeRewards.length) {
      showToast("Belum ada hadiah aktif di daftar hadiah toko.");
      return;
    }

    let chosenReward = activeRewards[0];
    let modalHandle = null;

    const confirmBtn = el("button", {
      type: "button",
      className: "btn btn-primary btn-lg btn-block",
      textContent: `Konfirmasi Tukar: ${chosenReward.title}`,
      onClick: async () => {
        if (isProcessingAction) return;
        isProcessingAction = true;
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Memproses…";
        try {
          await redeemCustomerVoucher(cust.uid, chosenReward.id, chosenReward.title);
          selectedCustomer = await fetchCustomerProfile(cust.uid);
          modalHandle.close();
          renderCustomerPanel();
          showToast(`Hadiah "${chosenReward.title}" berhasil ditukar (-1 Voucher).`);
        } catch (err) {
          showToast(err.message);
          confirmBtn.disabled = false;
          confirmBtn.textContent = `Konfirmasi Tukar: ${chosenReward.title}`;
        } finally {
          isProcessingAction = false;
        }
      }
    });

    const optionsWrap = el("div", { className: "list", style: { margin: "var(--s-4) 0" } });

    function renderRewardChoices() {
      clearNode(optionsWrap);
      activeRewards.forEach((rw) => {
        const isSelected = chosenReward?.id === rw.id;
        optionsWrap.appendChild(
          el(
            "button",
            {
              type: "button",
              className: `item ${isSelected ? "selected" : ""}`,
              onClick: () => {
                chosenReward = rw;
                confirmBtn.textContent = `Konfirmasi Tukar: ${chosenReward.title}`;
                renderRewardChoices();
              }
            },
            [
              el("span", { className: "reward-icon-box" }, [createRewardIcon(rw.icon)]),
              el("div", { className: "item-main" }, [
                el("div", { className: "item-title", textContent: rw.title }),
                el("div", { className: "item-sub", textContent: rw.description || "" })
              ]),
              el("div", { className: "item-end" }, [badge(isSelected ? "Dipilih" : "Pilih", { icon: isSelected ? "check" : null })])
            ]
          )
        );
      });
    }

    renderRewardChoices();

    modalHandle = openModal({
      label: "Tukar Hadiah",
      content: [
        el("h2", { className: "h2", textContent: `Tukar hadiah — ${cust.name}` }),
        el("p", {
          className: "lead",
          style: { marginTop: "var(--s-1)" },
          textContent: `Saldo saat ini: ${cust.availableVouchers} voucher. Pilih hadiah yang diserahkan ke pelanggan:`
        }),
        optionsWrap,
        el("div", { className: "stack-sm" }, [
          confirmBtn,
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-block",
            textContent: "Batal",
            onClick: () => modalHandle.close()
          })
        ])
      ]
    });
  }

  // Di HP, panel pelanggan berada di bawah pemindai: gulir otomatis saat pelanggan baru dipilih / hasil pencarian muncul
  let lastFocusKey = "";
  function focusDetailOnSmallScreens() {
    const key = selectedCustomer ? `c:${selectedCustomer.uid}` : searchResults.length ? `s:${searchResults.length}` : "";
    const changed = key && key !== lastFocusKey;
    lastFocusKey = key;
    if (changed && window.innerWidth < 900) {
      requestAnimationFrame(() => {
        try {
          rightDetailCol.scrollIntoView({ behavior: "smooth", block: "start" });
        } catch (e) {}
      });
    }
  }

  function renderCustomerPanel() {
    clearNode(rightDetailCol);
    focusDetailOnSmallScreens();

    if (searchResults.length > 0 && !selectedCustomer) {
      const list = el("div", { className: "list", style: { marginTop: "var(--s-4)" } });
      searchResults.forEach((item) => {
        list.appendChild(
          el(
            "button",
            {
              type: "button",
              className: "item",
              onClick: () => {
                selectedCustomer = item;
                searchResults = [];
                renderCustomerPanel();
              }
            },
            [
              el("div", { className: "avatar", textContent: initials(item.name) }),
              el("div", { className: "item-main" }, [
                el("div", { className: "item-title", textContent: item.name }),
                el("div", { className: "item-sub mono", textContent: item.uniqueCode })
              ]),
              el("div", { className: "item-end" }, [
                badge(`${item.stamps || 0}/${item.cardTarget || 10} stempel · ${item.availableVouchers || 0} voucher`)
              ])
            ]
          )
        );
      });
      rightDetailCol.appendChild(
        el("div", { className: "card" }, [
          el("h2", { className: "h2", textContent: `Hasil pencarian nama (${searchResults.length})` }),
          el("p", { className: "lead", textContent: "Ketuk nama pelanggan yang dimaksud." }),
          list
        ])
      );
      return;
    }

    if (!selectedCustomer) {
      rightDetailCol.appendChild(
        el("div", { className: "card" }, [
          emptyState({
            icon: "scan-line",
            title: "Siap memindai pelanggan",
            text: `Syarat: minimal belanja ${formatRupiah(settings?.minSpend || 85000)} per struk = 1 stempel.`
          })
        ])
      );
      return;
    }

    const cust = selectedCustomer;
    const target = Number(cust.cardTarget || settings?.stampTarget || 10);
    const stamps = Number(cust.stamps || 0);
    const vouchers = Number(cust.availableVouchers || 0);
    const isNextFull = stamps === target - 1;
    const stampCheck = canGiveStampToday(cust);

    // Baris Stempel 2D Datar (Tanpa Kartu 3D di Layar Kasir)
    const row2D = el("div", { className: "stamp-dots" });
    for (let i = 0; i < target; i++) {
      const filled = i < stamps;
      const isNext = i === stamps && stampCheck.allowed;
      const isRewardSlot = i === target - 1;
      const dot = el("div", {
        className: `stamp-dot ${filled ? "filled" : ""} ${isNext ? "is-next" : ""} ${!filled && isRewardSlot ? "is-reward" : ""}`.replace(/\s+/g, " ").trim(),
        dataset: { cashierSlotIndex: String(i) },
        "aria-label": filled ? `Stempel ${i + 1} terisi` : `Stempel ${i + 1} kosong`
      });
      if (filled) {
        dot.appendChild(createIcon("check", 18));
      } else if (isRewardSlot) {
        dot.appendChild(createIcon("gift", 18));
      } else {
        dot.textContent = String(i + 1);
      }
      row2D.appendChild(dot);
    }

    const giveStampBtn = el("button", {
      type: "button",
      id: "btn-cashier-give-stamp",
      className: "btn btn-primary btn-lg btn-block",
      disabled: !stampCheck.allowed || isProcessingAction,
      icon: isProcessingAction ? null : "stamp",
      iconSize: 20,
      textContent: isProcessingAction ? "Memproses…" : "Beri Stempel",
      onClick: async () => {
        if (isProcessingAction || !stampCheck.allowed) return;
        ensureAudioUnlocked();
        isProcessingAction = true;
        giveStampBtn.disabled = true;
        giveStampBtn.textContent = "Memproses…";

        try {
          const res = await giveStampToCustomer(cust.uid);
          selectedCustomer = await fetchCustomerProfile(cust.uid);
          isProcessingAction = false;
          renderCustomerPanel();

          // Putar animasi transisi halus gagang stempel langsung pada dot yang baru terisi
          const stampedIdx = res.isFullCard
            ? Math.max(0, target - 1)
            : Math.max(0, Number(selectedCustomer?.stamps || 1) - 1);
          requestAnimationFrame(() => {
            const dotEl = rightDetailCol.querySelector(`[data-cashier-slot-index="${stampedIdx}"]`);
            playCashierStampOverlayAnimation({
              targetElement: dotEl,
              isFullCard: Boolean(res.isFullCard)
            });
          });

          // Toast "Stempel diberikan · Batalkan" selama 10 detik
          showToast(
            res.isFullCard
              ? "Stempel ke-10 diberikan. Kartu penuh (+1 voucher)"
              : "Stempel diberikan",
            {
              duration: 10000,
              actionLabel: "Batalkan",
              onAction: async () => {
                try {
                  await undoCustomerLastStamp(cust.uid);
                  selectedCustomer = await fetchCustomerProfile(cust.uid);
                  renderCustomerPanel();
                  showToast("Stempel terakhir berhasil dibatalkan.");
                } catch (undoErr) {
                  showToast(undoErr.message);
                }
              }
            }
          );
        } catch (err) {
          isProcessingAction = false;
          renderCustomerPanel();
          showToast(err.message);
        }
      }
    });

    const redeemBtn = el("button", {
      type: "button",
      id: "btn-cashier-redeem",
      icon: "gift",
      className: "btn btn-secondary btn-block",
      disabled: vouchers < 1 || isProcessingAction,
      textContent: vouchers >= 1 ? `Tukar Hadiah (${vouchers} Voucher)` : "Tukar Hadiah (belum punya voucher)",
      onClick: () => openRedeemRewardModal(cust)
    });

    const canUndoLast =
      cust.lastTxId && !String(cust.lastTxId).startsWith("void_") && cust.uid !== currentUser?.uid;

    rightDetailCol.appendChild(
      el("div", { className: "card card-gold stack" }, [
        el("div", { className: "row-between", style: { alignItems: "flex-start" } }, [
          el("div", { className: "row", style: { alignItems: "flex-start", minWidth: "0" } }, [
            el("div", { className: "avatar avatar-lg", textContent: initials(cust.name) }),
            el("div", { style: { minWidth: "0" } }, [
              el("div", { className: "eyebrow", textContent: "Pelanggan ditemukan" }),
              el("h2", { className: "h2", style: { overflowWrap: "anywhere" }, textContent: cust.name }),
              el("div", { className: "mono", style: { fontWeight: "700", color: "var(--accent)" }, textContent: cust.uniqueCode })
            ])
          ]),
          el("div", { className: "stat-tile", style: { textAlign: "center", padding: "var(--s-3)", minWidth: "72px" } }, [
            el("div", { className: "stat-val", style: { fontSize: "var(--fs-xl)" }, textContent: String(vouchers) }),
            el("div", { className: "stat-lbl", textContent: "Voucher" })
          ])
        ]),

        // Pengingat Syarat Belanja Minimal
        banner(`Syarat: minimal belanja ${formatRupiah(settings?.minSpend || 85000)} per struk = 1 stempel`, { icon: "info" }),

        // Peringatan Sebelum Memberi Stempel Penutup Kartu
        isNextFull
          ? banner(`Stempel ke-${target} memenuhi kartu dan menambah 1 voucher hadiah.`, { variant: "warn", icon: "triangle-alert" })
          : null,

        el("div", { className: "stack-sm" }, [
          el("div", { className: "row-between" }, [
            el("span", { className: "label", textContent: "Progres kartu" }),
            el("span", { className: "num", style: { fontWeight: "700" }, textContent: `${stamps} dari ${target} stempel` })
          ]),
          row2D
        ]),

        !stampCheck.allowed ? banner(stampCheck.reason, { variant: "danger", icon: "lock" }) : null,

        el("div", { className: "sticky-actions" }, [giveStampBtn, redeemBtn]),

        el("div", { className: "row-between wrap" }, [
          canUndoLast
            ? el("button", {
                type: "button",
                className: "btn btn-danger btn-sm",
                icon: "undo-2",
                textContent: "Batalkan Stempel Terakhir",
                onClick: async () => {
                  try {
                    await undoCustomerLastStamp(cust.uid);
                    selectedCustomer = await fetchCustomerProfile(cust.uid);
                    renderCustomerPanel();
                    showToast("Stempel terakhir berhasil dibatalkan.");
                  } catch (err) {
                    showToast(err.message);
                  }
                }
              })
            : el("span"),
          el("button", {
            type: "button",
            className: "btn btn-ghost btn-sm",
            icon: "scan-line",
            textContent: "Pindai Berikutnya",
            onClick: () => {
              selectedCustomer = null;
              searchResults = [];
              renderCustomerPanel();
            }
          })
        ])
      ])
    );
  }

  const scannerCol = createScannerPanel({
    onCodeDetected: async (code) => {
      try {
        const cust = await lookupCustomerByCode(code);
        selectedCustomer = cust;
        searchResults = [];
        renderCustomerPanel();
        showToast(`Pelanggan ditemukan: ${cust.name}`);
      } catch (err) {
        showToast(err.message);
      }
    },
    onNameSearch: async (nameQuery) => {
      try {
        const results = await searchCustomersByPrefix(nameQuery);
        if (!results.length) {
          showToast("Pelanggan dengan nama tersebut tidak ditemukan.");
          return;
        }
        if (results.length === 1) {
          selectedCustomer = results[0];
          searchResults = [];
        } else {
          selectedCustomer = null;
          searchResults = results;
        }
        renderCustomerPanel();
      } catch (err) {
        showToast(err.message);
      }
    }
  });

  renderCustomerPanel();

  const cashierAudioToggleBtn = el("button", {
    type: "button",
    id: "btn-cashier-audio-toggle",
    className: "btn btn-ghost btn-sm",
    icon: getAudioMutedState() ? "volume-x" : "volume-2",
    iconSize: 16,
    "aria-pressed": getAudioMutedState() ? "true" : "false",
    textContent: getAudioMutedState() ? "Suara stempel mati" : "Suara stempel aktif",
    onClick: () => {
      const muted = toggleAudioMutedState();
      if (!muted) ensureAudioUnlocked();
      cashierAudioToggleBtn.setAttribute("aria-pressed", muted ? "true" : "false");
      setLabel(
        cashierAudioToggleBtn,
        muted ? "volume-x" : "volume-2",
        muted ? "Suara stempel mati" : "Suara stempel aktif",
        16
      );
      showToast(muted ? "Suara efek stempel di layar Kasir dibisukan." : "Suara efek stempel di layar Kasir diaktifkan.");
    }
  });

  const cashierToolbar = el("div", { className: "cashier-toolbar" }, [
    badge(`Min. ${formatRupiah(settings?.minSpend || 85000)} = 1 stempel`, { icon: "stamp" }),
    cashierAudioToggleBtn
  ]);

  return el("div", { className: "page-wide" }, [
    el("div", { className: "cashier-layout" }, [cashierToolbar, scannerCol, rightDetailCol])
  ]);
}
