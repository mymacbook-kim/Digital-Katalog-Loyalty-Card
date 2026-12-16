// Kartu 3D Interaktif, Sensor Gerak / Geser Jari, & Modal QR Perbesar Datar (PRD Tugas 4 & 5)
import { el, clearNode, createQrElement, formatRupiah, showToast } from "../utils.js";
import { resolveInstagramUrl } from "../config.js";
import { setLabel } from "../icons.js";

// Fallback stempel saat folder assets masih kosong (sebelum logo diunggah).
const STAMP_FALLBACK_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#B40001" stroke="#E8C77B" stroke-width="4"/><path d="M18 33l9 9 19-20" stroke="#F7E7C6" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  );
function stampFallback(img) {
  img.onerror = null;
  img.src = STAMP_FALLBACK_SVG;
}

export function createCard3DComponent({ customer, settings, onOpenQrModal, onFlipChange }) {
  const cardTarget = Number(customer?.cardTarget || settings?.stampTarget || 10);
  const stamps = Math.max(0, Math.min(cardTarget, Number(customer?.stamps || 0)));
  const vouchers = Number(customer?.availableVouchers || 0);
  const theme = ["crimson", "coral", "obsidian"].includes(customer?.cardTheme) ? customer.cardTheme : "crimson";

  let isFlipped = false;
  let tiltX = 0;
  let tiltY = 0;
  let pointerStartX = null;
  let pointerStartY = null;
  let movedDistance = 0;

  const innerEl = el("div", {
    id: "loyalty-card-3d-inner",
    className: "card3d-inner smooth-return",
    role: "button",
    tabIndex: "0",
    "aria-label": `Kartu Member ${customer?.name || "Pelanggan"}. ${stamps} dari ${cardTarget} stempel. Ketuk kartu untuk membaliknya.`
  });

  function applyCardTransform(smooth = false) {
    if (smooth) {
      innerEl.classList.add("smooth-return");
    } else {
      innerEl.classList.remove("smooth-return");
    }
    const baseRotateY = isFlipped ? 180 : 0;
    innerEl.style.transform = `rotateY(${baseRotateY + tiltY}deg) rotateX(${tiltX}deg)`;
  }

  function flipCard(forceBack) {
    if (typeof forceBack === "boolean") {
      isFlipped = forceBack;
    } else {
      isFlipped = !isFlipped;
    }
    tiltX = 0;
    tiltY = 0;
    applyCardTransform(true);
    if (typeof onFlipChange === "function") {
      onFlipChange(isFlipped);
    }
  }

  // Sisi Depan Kartu (Gambar 2: Logo Utama Emas Bermahkota NABILA COSMETIC)
  const igDisplay = settings?.contactInstagram || "@nabilacosmetictanjung";
  const igHref = resolveInstagramUrl(igDisplay);

  const frontFace = el("div", { className: "card3d-face card3d-front" }, [
    el("div", { className: "card3d-glare" }),
    el("div", { className: "card-front-top" }, [
      el("div", { className: "card-logo-box" }, [
        el("img", {
          src: "./assets/logo-kartu.svg",
          alt: "COSMETIC LOYALTY CARD",
          className: "card-logo-img",
          onerror: "this.style.display='none'"
        })
      ]),
      el("span", {
        className: "card-chip",
        textContent: `Min. ${formatRupiah(settings?.minSpend || 85000)} = 1 stempel`
      })
    ]),
    el("div", { className: "card-front-middle" }, [
      el("div", { className: "card-member-info" }, [
        el("div", { className: "card-member-label", textContent: "Kartu Member" }),
        el("div", { className: "card-member-name", textContent: customer?.name || "Pelanggan Setia" }),
        el("div", { className: "card-member-code", textContent: customer?.uniqueCode || "NBL-00000" })
      ]),
      el("div", { className: "card-stats-pills" }, [
        el("div", { className: "card-stat-box" }, [
          el("div", { id: "card-front-stamps-val", className: "card-stat-val", textContent: `${stamps}/${cardTarget}` }),
          el("div", { className: "card-stat-lbl", textContent: "Stempel" })
        ]),
        el("div", { className: "card-stat-box" }, [
          el("div", { id: "card-front-vouchers-val", className: "card-stat-val", textContent: String(vouchers) }),
          el("div", { className: "card-stat-lbl", textContent: "Voucher" })
        ])
      ])
    ]),
    el("div", { className: "card-front-strip" }, [
      el("a", {
        href: igHref,
        target: "_blank",
        rel: "noopener noreferrer",
        className: "icon-text",
        icon: "instagram",
        iconSize: 14,
        textContent: igDisplay.startsWith("http") ? "@nabilacosmetictanjung" : igDisplay,
        onClick: (ev) => ev.stopPropagation()
      }),
      el("span", { className: "icon-text", icon: "message-circle", iconSize: 14, textContent: settings?.contactWhatsapp || "08152007762" })
    ])
  ]);

  // Sisi Belakang Kartu (Slot Stempel Krem + QR Pribadi)
  const qrMiniBox = el(
    "button",
    {
      type: "button",
      id: "card-qr-enlarge-btn",
      className: "card-qr-trigger",
      "aria-label": "Perbesar QR Pribadi untuk dipindai kasir",
      onClick: (ev) => {
        ev.stopPropagation();
        if (typeof onOpenQrModal === "function") {
          onOpenQrModal(customer?.uniqueCode || "NBL-00000");
        }
      }
    },
    [createQrElement(customer?.uniqueCode || "NBL-00000", 3, 4)]
  );

  const slotsGrid = el("div", {
    id: "card-stamp-slots-grid",
    className: "stamp-slots-grid",
    style: {
      gridTemplateColumns: `repeat(${Math.min(5, Math.ceil(cardTarget / 2))}, 1fr)`
    }
  });

  for (let i = 0; i < cardTarget; i++) {
    const isFilled = i < stamps;
    const isLast = i === cardTarget - 1;
    const rotDeg = ((i * 7) % 15) - 7;
    const slotNode = el(
      "div",
      {
        className: `stamp-slot ${isFilled ? "filled" : ""}`,
        dataset: { slotIndex: String(i) }
      },
      [
        isFilled
          ? el("img", {
              src: "./assets/favicon.svg",
              alt: `Stempel ${i + 1}`,
              className: "stamp-seal-icon",
              style: { transform: `rotate(${rotDeg}deg)` },
              onerror: (ev) => stampFallback(ev.currentTarget)
            })
          : isLast
            ? el("span", { className: "icon-text", icon: "gift", iconSize: 16, "aria-label": "Hadiah kartu penuh" })
            : el("span", { textContent: String(i + 1) })
      ]
    );
    slotsGrid.appendChild(slotNode);
  }

  const backFace = el("div", { className: "card3d-face card3d-back" }, [
    el("div", { className: "card3d-glare" }),
    el("div", { className: "card-back-top" }, [
      el("div", { className: "card-back-headline" }, [
        el("span", {
          id: "card-back-progress-label",
          className: "card-back-title",
          textContent: `${stamps} dari ${cardTarget} stempel`
        }),
        el("span", {
          className: "card-back-sub",
          textContent: `${customer?.uniqueCode || "—"} · ketuk QR untuk perbesar`
        })
      ]),
      qrMiniBox
    ]),
    slotsGrid,
    el("div", { className: "card-front-strip" }, [
      el("span", { textContent: settings?.promoTitle || `Min. ${formatRupiah(settings?.minSpend || 85000)} = 1 stempel` }),
      el("span", { className: "icon-text", icon: "ticket", iconSize: 16, textContent: "Kartu penuh = +1 voucher" })
    ])
  ]);

  innerEl.appendChild(frontFace);
  innerEl.appendChild(backFace);

  const stageEl = el("div", {
    id: "loyalty-card-3d-stage",
    className: `card3d-stage card-theme-${theme}`
  }, [innerEl]);

  // Interaksi Sentuh / Geser Jari Tanpa Transition Panjang Saat Bergerak (PRD Tugas 5)
  stageEl.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest("#card-qr-enlarge-btn, a")) return;
    pointerStartX = ev.clientX;
    pointerStartY = ev.clientY;
    movedDistance = 0;
  });

  stageEl.addEventListener("pointermove", (ev) => {
    if (pointerStartX === null) return;
    const dx = ev.clientX - pointerStartX;
    const dy = ev.clientY - pointerStartY;
    movedDistance = Math.hypot(dx, dy);
    const rect = stageEl.getBoundingClientRect();
    const normX = ((ev.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const normY = ((ev.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    tiltY = Math.max(-14, Math.min(14, normX * 12));
    tiltX = Math.max(-12, Math.min(12, -normY * 10));
    applyCardTransform(false);
  });

  const endInteraction = () => {
    if (pointerStartX === null) return;
    const wasTap = movedDistance < 12;
    pointerStartX = null;
    pointerStartY = null;
    if (wasTap) {
      flipCard();
    } else {
      tiltX = 0;
      tiltY = 0;
      applyCardTransform(true);
    }
  };

  stageEl.addEventListener("pointerup", endInteraction);
  stageEl.addEventListener("pointercancel", () => {
    pointerStartX = null;
    tiltX = 0;
    tiltY = 0;
    applyCardTransform(true);
  });

  innerEl.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      flipCard();
    }
  });

  // Izin Sensor Gerak (Hanya diminta dari ketukan tombol eksplisit pelanggan - PRD 11.4 & Tugas 5)
  async function requestMotionTilt() {
    try {
      if (
        typeof DeviceOrientationEvent !== "undefined" &&
        typeof DeviceOrientationEvent.requestPermission === "function"
      ) {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== "granted") {
          showToast("Sensor gerak tidak diizinkan — mode geser jari tetap aktif.");
          return;
        }
      }
      window.addEventListener(
        "deviceorientation",
        (ev) => {
          if (pointerStartX !== null) return;
          const gamma = Number(ev.gamma || 0);
          const beta = Number(ev.beta || 0);
          tiltY = Math.max(-14, Math.min(14, gamma * 0.35));
          tiltX = Math.max(-12, Math.min(12, (beta - 45) * 0.25));
          applyCardTransform(false);
        },
        { passive: true }
      );
      showToast("Efek miring sensor gerak aktif.");
    } catch (e) {
      showToast("Mode geser jari aktif untuk memiringkan kartu.");
    }
  }

  return {
    element: stageEl,
    flipCard,
    setThemeClass: (newTheme) => {
      stageEl.className = `card3d-stage card-theme-${newTheme}`;
    },
    getSlotElement: (slotIdx) => slotsGrid.querySelector(`[data-slot-index="${slotIdx}"]`),
    requestMotionTilt
  };
}

// Modal QR Perbesar Datar & Terang (Tanpa Efek Miring atau Kilau)
export function openFlatQrModal({ uniqueCode, customerName, settings }) {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;
  clearNode(modalRoot);

  const onKey = (ev) => {
    if (ev.key === "Escape") close();
  };
  const close = () => {
    document.removeEventListener("keydown", onKey);
    clearNode(modalRoot);
  };
  document.addEventListener("keydown", onKey);

  const savePngBtn = el("button", {
    type: "button",
    className: "btn btn-secondary btn-block",
    icon: "download",
    textContent: "Simpan Gambar Kartu QR (PNG)",
    onClick: async () => {
      savePngBtn.disabled = true;
      savePngBtn.textContent = "Menyiapkan gambar…";
      try {
        const { renderMemberCardPngDataUrl } = await import("../guide-content.js");
        const { downloadDataUrl } = await import("../utils.js");
        const dataUrl = await renderMemberCardPngDataUrl({
          uniqueCode: uniqueCode || "NBL-00000",
          customerName: customerName || "Pelanggan Cosmetic",
          settings
        });
        downloadDataUrl(`Kartu-Member-${uniqueCode || "NBL"}.png`, dataUrl);
        showToast("Gambar Kartu QR berhasil disimpan.");
      } catch (err) {
        showToast("Gagal menyimpan gambar QR.");
      } finally {
        savePngBtn.disabled = false;
        setLabel(savePngBtn, "download", "Simpan Gambar Kartu QR (PNG)");
      }
    }
  });

  const backdrop = el(
    "div",
    {
      className: "modal-backdrop",
      style: { alignItems: "center", padding: "var(--s-4)" },
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Tunjukkan QR ini ke kasir",
      onClick: (ev) => {
        if (ev.target === backdrop) close();
      }
    },
    [
      el("div", { className: "qr-flat-modal" }, [
        el("div", {
          style: { fontSize: "var(--fs-xs)", fontWeight: "700", color: "#B40001", letterSpacing: "0.1em" },
          textContent: "NABILA COSMETIC"
        }),
        el("h2", {
          style: { fontFamily: "var(--font-display)", fontSize: "var(--fs-xl)", fontWeight: "700", margin: "4px 0 4px", color: "#120C0E" },
          textContent: "Tunjukkan QR ini ke kasir"
        }),
        el("p", {
          style: { fontSize: "var(--fs-sm)", color: "#5B5254", margin: "0 0 var(--s-2)" },
          textContent: "Naikkan kecerahan layar HP agar kamera kasir membaca dalam 1 detik."
        }),
        el("div", { className: "qr-flat-box" }, [createQrElement(uniqueCode || "NBL-00000", 9, 4)]),
        el("div", {
          style: {
            fontSize: "var(--fs-xl)",
            fontWeight: "700",
            fontFamily: "var(--font-mono)",
            letterSpacing: "0.08em",
            color: "#120C0E"
          },
          textContent: uniqueCode || "NBL-00000"
        }),
        el("div", {
          style: { fontSize: "var(--fs-sm)", fontWeight: "600", color: "#5B5254", marginBottom: "var(--s-5)" },
          textContent: customerName || "Pelanggan Cosmetic"
        }),
        el("div", { className: "stack-sm" }, [
          savePngBtn,
          el("button", {
            type: "button",
            className: "btn btn-primary btn-block",
            textContent: "Tutup",
            onClick: close
          })
        ])
      ])
    ]
  );

  modalRoot.appendChild(backdrop);
}
