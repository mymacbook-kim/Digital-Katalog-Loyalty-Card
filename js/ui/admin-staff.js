// Kelola Tim Kasir & Admin (staff/{email}), Poster QR Toko Kustom (PNG/Cetak), & Unduh Buku Panduan Lengkap (tampilan baru)
import {
  el,
  clearNode,
  createQrElement,
  formatRupiah,
  downloadTextFile,
  downloadDataUrl,
  showToast
} from "../utils.js";
import { isSuperAdminUser } from "../config.js";
import { setLabel, createIcon } from "../icons.js";
import { fetchAllStaffAdmin, saveStaffMemberAdmin } from "../db.js";
import {
  GUIDE_MARKDOWN_CONTENT,
  buildGuidePrintableHtml,
  renderPosterCanvasPngDataUrl,
  openGuideReaderModal
} from "../guide-content.js";
import { badge, emptyState, skeletonList, initials } from "./kit.js";

function normalizePosterUrl(rawInput, fallbackWeb = "nabilacosmetic.id") {
  let val = String(rawInput || "").trim();
  if (!val) {
    val = `https://${String(fallbackWeb || "nabilacosmetic.id").replace(/^https?:\/\//i, "")}`;
  } else if (!/^https?:\/\//i.test(val)) {
    val = `https://${val}`;
  }
  return val;
}

function field(label, input, hint = "") {
  return el("div", { className: "field" }, [
    el("label", { className: "label", textContent: label }),
    input,
    hint ? el("span", { className: "hint", textContent: hint }) : null
  ]);
}

export function renderAdminStaffAndPosterView({ currentUser, settings }) {
  const container = el("div", { className: "stack", style: { gap: "var(--s-5)" } });
  const callerEmail = (currentUser?.email || "").trim().toLowerCase();
  const callerIsSuperAdmin = isSuperAdminUser(currentUser);

  // 1. Kartu Buku Panduan Operasional & Deployment Lengkap
  const guideCard = el("div", { className: "card card-gold stack no-print" }, [
    el("div", { className: "row" }, [
      el("div", { className: "item-icon" }, [createIcon("file-text", 20)]),
      el("div", {}, [
        el("h2", { className: "h2", textContent: "Buku panduan operasional" }),
        el("p", { className: "lead", textContent: "Panduan langkah demi langkah untuk Super Admin, Admin Toko, dan Kasir." })
      ])
    ]),
    el("p", {
      className: "lead",
      textContent:
        "Isinya: cara kerja QR unik NBL-XXXXX, cara unggah folder public/ ke Netlify Drop, cara pasang pintasan web di HP/tablet Kasir, hingga SOP harian."
    }),
    el("div", { className: "row-wrap" }, [
      el("button", {
        type: "button",
        className: "btn btn-primary",
        icon: "file-text",
        textContent: "Unduh Panduan HTML (Siap Cetak PDF)",
        onClick: () => {
          const html = buildGuidePrintableHtml(settings);
          downloadTextFile("Panduan-Lengkap-Cosmetic-Loyalty-Card.html", html, "text/html;charset=utf-8;");
          showToast("Panduan HTML (Siap Cetak PDF) berhasil diunduh.");
        }
      }),
      el("button", {
        type: "button",
        className: "btn btn-secondary",
        icon: "download",
        textContent: "Unduh Panduan Markdown (.md)",
        onClick: () => {
          downloadTextFile("PANDUAN-LENGKAP-NABILA-COSMETIC.md", GUIDE_MARKDOWN_CONTENT, "text/markdown;charset=utf-8;");
          showToast("Panduan Markdown (.md) berhasil diunduh.");
        }
      }),
      el("button", {
        type: "button",
        className: "btn btn-ghost",
        icon: "eye",
        textContent: "Baca Panduan di Layar",
        onClick: () => openGuideReaderModal(settings)
      })
    ])
  ]);

  // 2. Kelola Tim Kasir & Admin
  const staffListWrap = el("div", { className: "list" });
  const emailInput = el("input", {
    type: "email",
    className: "input",
    inputmode: "email",
    autocapitalize: "none",
    placeholder: callerIsSuperAdmin ? "kasir@gmail.com atau admin@gmail.com" : "kasir@gmail.com (otomatis huruf kecil)"
  });
  const nameInput = el("input", {
    type: "text",
    className: "input",
    placeholder: callerIsSuperAdmin ? "Nama Kasir / Admin" : "Nama Kasir",
    maxLength: 60
  });

  // Super Admin dapat memilih Kasir atau Admin baru; Admin biasa hanya dapat menambah Kasir
  const roleOptions = [el("option", { value: "cashier", textContent: "Kasir (Beri Stempel & Tukar Hadiah)" })];
  if (callerIsSuperAdmin) {
    roleOptions.push(el("option", { value: "admin", textContent: "Admin Baru (Kelola Kasir, Hadiah & Toko)" }));
  }
  const roleSelect = el("select", { className: "select" }, roleOptions);

  async function refreshStaffList() {
    clearNode(staffListWrap);
    staffListWrap.appendChild(skeletonList(2, 64));
    let list = [];
    try {
      list = await fetchAllStaffAdmin();
    } catch (err) {
      clearNode(staffListWrap);
      showToast(err.message);
      return;
    }
    clearNode(staffListWrap);
    if (!list.length) {
      staffListWrap.appendChild(emptyState({ icon: "users", title: "Belum ada staf yang terdaftar", text: "Tambahkan akun kasir pertama lewat formulir di atas." }));
      return;
    }

    list.forEach((st) => {
      const targetEmail = (st.email || "").trim().toLowerCase();
      const targetIsSuperAdmin = Boolean(st.isSuperAdmin);
      const isSelf = targetEmail === callerEmail;
      const targetRoleLabel = targetIsSuperAdmin ? "Super Admin Utama" : st.role === "admin" ? "Admin" : "Kasir";

      let actionElement = null;
      if (targetIsSuperAdmin) {
        actionElement = badge(isSelf ? "Akun Anda (Super Admin)" : "Super Admin Utama", { icon: "shield-check" });
      } else if (isSelf) {
        actionElement = badge("Akun Anda (Admin)");
      } else if (st.role === "admin" && !callerIsSuperAdmin) {
        actionElement = badge("Sesama Admin", { variant: "muted" });
      } else {
        actionElement = el("button", {
          type: "button",
          className: st.active ? "btn btn-danger btn-sm" : "btn btn-secondary btn-sm",
          textContent: st.active ? "Nonaktifkan" : "Aktifkan",
          onClick: async () => {
            try {
              await saveStaffMemberAdmin({
                email: targetEmail,
                name: st.name || "Staf Cosmetic",
                role: st.role || "cashier",
                active: !st.active
              });
              showToast(`Status staf ${targetEmail} diperbarui.`);
              refreshStaffList();
            } catch (err) {
              showToast(err.message);
            }
          }
        });
      }

      staffListWrap.appendChild(
        el("div", { className: "item", style: { opacity: st.active ? "1" : "0.7", flexWrap: "wrap" } }, [
          el("div", { className: "avatar", textContent: initials(st.name || targetEmail) }),
          el("div", { className: "item-main" }, [
            el("div", { className: "item-title", textContent: `${st.name || targetEmail}` }),
            el("div", { className: "item-sub", textContent: targetEmail }),
            el("div", { className: "row-wrap", style: { marginTop: "6px" } }, [
              badge(targetRoleLabel, { variant: "muted" }),
              badge(st.active ? "Aktif" : "Nonaktif", { variant: st.active ? "success" : "danger" })
            ])
          ]),
          el("div", { className: "item-end" }, [actionElement])
        ])
      );
    });
  }

  const staffCard = el("div", { className: "card stack no-print" }, [
    el("div", { className: "row-between wrap" }, [
      el("div", {}, [
        el("h2", { className: "h2", textContent: "Tim kasir & admin" }),
        el("p", {
          className: "lead",
          textContent: callerIsSuperAdmin
            ? "Anda masuk sebagai Super Admin. Anda dapat menambahkan Admin baru maupun akun Kasir (wajib @gmail.com)."
            : "Anda masuk sebagai Admin. Anda dapat menambahkan dan mengaktifkan/menonaktifkan akun Kasir (@gmail.com). Penambahan Admin baru khusus untuk Super Admin utama."
        })
      ]),
      badge(callerIsSuperAdmin ? "Hak akses: Super Admin Utama" : "Hak akses: Admin Toko", { icon: "shield-check" })
    ]),
    el(
      "form",
      {
        className: "stack-sm",
        onSubmit: async (ev) => {
          ev.preventDefault();
          const email = emailInput.value.trim().toLowerCase();
          const name = nameInput.value.trim();
          const chosenRole = callerIsSuperAdmin ? roleSelect.value : "cashier";
          if (!email.includes("@") || email.length < 5) {
            showToast("Masukkan alamat email Google (@gmail.com) yang valid.");
            return;
          }
          if (name.length < 2) {
            showToast("Masukkan nama staf minimal 2 karakter.");
            return;
          }
          try {
            await saveStaffMemberAdmin({ email, name, role: chosenRole, active: true });
            emailInput.value = "";
            nameInput.value = "";
            showToast(`${chosenRole === "admin" ? "Admin" : "Kasir"} ${email} berhasil disimpan.`);
            refreshStaffList();
          } catch (err) {
            showToast(err.message);
          }
        }
      },
      [
        el("div", { className: "form-grid" }, [
          field("Email Google staf (@gmail.com)", emailInput),
          field("Nama lengkap staf", nameInput),
          field("Peran", roleSelect)
        ]),
        el("button", {
          type: "submit",
          className: "btn btn-secondary",
          icon: "plus",
          textContent: callerIsSuperAdmin ? "Simpan Kasir / Admin" : "Tambah Kasir"
        })
      ]
    ),
    el("div", { className: "divider" }),
    staffListWrap
  ]);

  // 3. Poster QR Toko Siap Cetak A4/A5 + Pengaturan URL Kustom & Unduh Gambar PNG
  const defaultOrigin =
    window.location.origin &&
    window.location.origin !== "null" &&
    !window.location.origin.includes("androidplatform.net")
      ? window.location.origin
      : `https://${String(settings?.contactWeb || "nabilacosmetic.id").replace(/^https?:\/\//i, "")}`;

  const savedCustomUrl = localStorage.getItem("nabila_custom_poster_url");
  let activePosterUrl = normalizePosterUrl(savedCustomUrl || defaultOrigin, settings?.contactWeb);

  const posterQrHolder = el("div", {
    style: {
      background: "#FFFFFF",
      padding: "var(--s-4)",
      borderRadius: "18px",
      display: "inline-flex",
      border: "3px solid #E6BE6A",
      marginBottom: "var(--s-3)"
    }
  });
  const posterUrlDisplay = el("div", {
    className: "mono",
    style: { fontSize: "var(--fs-sm)", fontWeight: "600", color: "#FAE19C", marginTop: "var(--s-1)", wordBreak: "break-all" },
    textContent: activePosterUrl
  });

  function renderPosterQrPreview(urlToRender) {
    clearNode(posterQrHolder);
    posterQrHolder.appendChild(createQrElement(urlToRender, 6, 4));
    posterUrlDisplay.textContent = urlToRender;
  }

  renderPosterQrPreview(activePosterUrl);

  const posterUrlInput = el("input", {
    type: "url",
    className: "input",
    value: activePosterUrl,
    placeholder: "https://member-nabilacosmetic.netlify.app"
  });

  const downloadPngBtn = el("button", {
    type: "button",
    className: "btn btn-primary",
    icon: "download",
    textContent: "Unduh Gambar Poster (PNG)",
    onClick: async () => {
      downloadPngBtn.disabled = true;
      downloadPngBtn.textContent = "Merender PNG…";
      try {
        const pngDataUrl = await renderPosterCanvasPngDataUrl({ storeUrl: activePosterUrl, settings });
        downloadDataUrl("Poster-QR-Meja-Kasir-Cosmetic-Loyalty-Card.png", pngDataUrl);
        showToast("Gambar Poster QR (PNG resolusi tinggi) berhasil diunduh.");
      } catch (err) {
        showToast("Gagal membuat gambar PNG poster: " + (err?.message || err));
      } finally {
        downloadPngBtn.disabled = false;
        setLabel(downloadPngBtn, "download", "Unduh Gambar Poster (PNG)");
      }
    }
  });

  const posterCard = el("div", { className: "card stack poster-wrap" }, [
    el("div", { className: "stack no-print" }, [
      el("div", {}, [
        el("h2", { className: "h2", textContent: "Poster QR pendaftaran toko" }),
        el("p", {
          className: "lead",
          textContent: "Atur alamat web tempat pelanggan mendaftar, lalu unduh gambar PNG atau cetak ukuran A5/A4 untuk meja kasir."
        })
      ]),
      el("div", { className: "row-wrap" }, [
        downloadPngBtn,
        el("button", {
          type: "button",
          className: "btn btn-secondary",
          icon: "printer",
          textContent: "Cetak Poster QR",
          onClick: () => window.print()
        })
      ]),
      el(
        "form",
        {
          className: "stack-sm card-flat",
          style: { padding: "var(--s-4)", borderRadius: "var(--r-md)", background: "var(--surface-2)", border: "1px solid var(--line)" },
          onSubmit: (ev) => {
            ev.preventDefault();
            activePosterUrl = normalizePosterUrl(posterUrlInput.value, settings?.contactWeb);
            posterUrlInput.value = activePosterUrl;
            localStorage.setItem("nabila_custom_poster_url", activePosterUrl);
            renderPosterQrPreview(activePosterUrl);
            showToast(`QR Poster diperbarui ke: ${activePosterUrl}`);
          }
        },
        [
          field("Alamat link web pendaftaran (isi di dalam QR poster)", posterUrlInput),
          el("button", { type: "submit", className: "btn btn-secondary btn-sm", textContent: "Terapkan URL ke QR" })
        ]
      )
    ]),
    el("div", { className: "poster-print-card" }, [
      el("img", {
        src: "./assets/logo-utama.svg",
        alt: "COSMETIC LOYALTY CARD",
        style: { width: "100%", maxWidth: "280px", height: "auto", display: "block", margin: "0 auto var(--s-3)" },
        onerror: "this.style.display='none'"
      }),
      el("h3", {
        style: { fontFamily: "var(--font-display)", fontSize: "var(--fs-xl)", fontWeight: "700", color: "#FAE19C", margin: "0 0 var(--s-1)" },
        textContent: "Kartu Member Digital"
      }),
      el("p", {
        style: { fontSize: "var(--fs-md)", color: "#FFF8F0", margin: "0 0 var(--s-3)" },
        textContent: `Belanja min. ${formatRupiah(settings?.minSpend || 85000)} = 1 stempel. Kumpulkan ${settings?.stampTarget || 10} stempel untuk 1 voucher hadiah.`
      }),
      posterQrHolder,
      el("div", {
        style: { fontSize: "var(--fs-sm)", fontWeight: "700", color: "#FAE19C" },
        textContent: "Pindai dengan kamera HP, lalu masuk dengan Google (kurang dari 30 detik)"
      }),
      posterUrlDisplay,
      el("div", {
        style: { fontSize: "var(--fs-xs)", color: "#FFF8F0", marginTop: "var(--s-2)" },
        textContent: `${settings?.contactInstagram || "@nabilacosmetictanjung"} · WA: ${settings?.contactWhatsapp || "08152007762"}`
      })
    ])
  ]);

  refreshStaffList();
  container.appendChild(guideCard);
  container.appendChild(staffCard);
  container.appendChild(posterCard);
  return container;
}
