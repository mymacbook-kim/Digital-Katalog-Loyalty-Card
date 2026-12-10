// Pengaturan Toko (Khusus Super Admin) & Kelola Katalog Hadiah oleh Admin (tampilan baru)
import { el, clearNode, showToast } from "../utils.js";
import { createRewardIcon, REWARD_ICON_LABELS, createIcon } from "../icons.js";
import { REWARD_EMOJIS, isSuperAdminEmail } from "../config.js";
import {
  updateStoreSettingsAdmin,
  fetchAllRewardsAdmin,
  saveRewardItem
} from "../db.js";
import { badge, banner, switchRow, emptyState, skeletonList } from "./kit.js";

function field(label, input, hint = "") {
  return el("div", { className: "field" }, [
    el("label", { className: "label", textContent: label }),
    input,
    hint ? el("span", { className: "hint", textContent: hint }) : null
  ]);
}

export function renderAdminManageView({ currentUser, settings, onSettingsSaved }) {
  const container = el("div", { className: "stack", style: { gap: "var(--s-5)" } });
  const callerIsSuperAdmin = isSuperAdminEmail(currentUser?.email);

  // 1. Form Pengaturan Toko — hanya Super Admin yang dapat mengubah
  const mk = (props) => el("input", { className: "input", disabled: !callerIsSuperAdmin, ...props });

  const storeNameInput = mk({ type: "text", value: settings?.storeName || "Nabila Cosmetic", maxLength: 80 });
  const minSpendInput = mk({ type: "number", inputmode: "numeric", value: String(settings?.minSpend || 85000), min: 1000, max: 10000000 });
  const stampTargetInput = mk({ type: "number", inputmode: "numeric", value: String(settings?.stampTarget || 10), min: 3, max: 20 });
  const cooldownInput = mk({ type: "number", inputmode: "numeric", value: String(settings?.cooldownSeconds || 60), min: 0, max: 86400 });
  const undoWindowInput = mk({ type: "number", inputmode: "numeric", value: String(settings?.undoWindowMinutes || 10), min: 1, max: 1440 });
  const promoInput = mk({ type: "text", value: settings?.promoTitle || "Min. Rp 85.000 = 1 Stempel", maxLength: 120 });
  const igInput = mk({ type: "text", value: settings?.contactInstagram || "@nabilacosmetictanjung", maxLength: 80 });
  const waInput = mk({ type: "text", value: settings?.contactWhatsapp || "08152007762", maxLength: 60 });
  const webInput = mk({ type: "text", value: settings?.contactWeb || "nabilacosmetic.id", maxLength: 120 });

  const oneStampSwitch = switchRow({
    title: "Batasi 1 stempel per pelanggan per hari",
    sub: "Memakai zona waktu WIB. Jika dimatikan, berlaku jeda detik di bawah.",
    icon: "clock",
    checked: settings?.oneStampPerDay !== false
  });
  const oneStampCheckbox = oneStampSwitch.input;
  oneStampCheckbox.disabled = !callerIsSuperAdmin;

  const saveSettingsBtn = el("button", {
    type: "submit",
    className: "btn btn-primary btn-lg btn-block",
    textContent: "Simpan Pengaturan Toko"
  });

  const settingsForm = el(
    "form",
    {
      className: "card stack",
      onSubmit: async (ev) => {
        ev.preventDefault();
        if (!callerIsSuperAdmin) {
          showToast("Hanya Super Admin utama yang dapat mengubah pengaturan dan minimal belanja toko.");
          return;
        }
        const minSpend = Number(minSpendInput.value);
        const stampTarget = Number(stampTargetInput.value);
        const cooldownSeconds = Number(cooldownInput.value);
        const undoWindowMinutes = Number(undoWindowInput.value);

        if (minSpend < 1000 || minSpend > 10000000) {
          showToast("Minimal belanja harus antara Rp 1.000 hingga Rp 10.000.000.");
          return;
        }
        if (stampTarget < 3 || stampTarget > 20) {
          showToast("Target stempel harus antara 3 hingga 20.");
          return;
        }

        const payload = {
          storeName: storeNameInput.value.trim() || "Nabila Cosmetic",
          minSpend,
          stampTarget,
          oneStampPerDay: Boolean(oneStampCheckbox.checked),
          cooldownSeconds: Math.max(0, cooldownSeconds),
          undoWindowMinutes: Math.max(1, undoWindowMinutes),
          promoTitle: promoInput.value.trim(),
          contactInstagram: igInput.value.trim(),
          contactWhatsapp: waInput.value.trim(),
          contactWeb: webInput.value.trim()
        };

        saveSettingsBtn.disabled = true;
        saveSettingsBtn.textContent = "Memproses…";
        try {
          await updateStoreSettingsAdmin(payload);
          showToast("Pengaturan toko berhasil disimpan. Perubahan target stempel berlaku untuk kartu baru.");
          if (typeof onSettingsSaved === "function") onSettingsSaved(payload);
        } catch (err) {
          showToast(err.message);
        } finally {
          saveSettingsBtn.disabled = false;
          saveSettingsBtn.textContent = "Simpan Pengaturan Toko";
        }
      }
    },
    [
      el("div", { className: "row-between wrap" }, [
        el("div", {}, [
          el("h2", { className: "h2", textContent: "Pengaturan toko" }),
          el("p", {
            className: "lead",
            textContent: callerIsSuperAdmin
              ? "Perubahan minimal belanja langsung berlaku di semua layar. Target stempel hanya berlaku untuk kartu baru."
              : "Aturan toko dikunci untuk Super Admin utama. Admin biasa tetap bisa mengelola Katalog Hadiah di bawah."
          })
        ]),
        badge(callerIsSuperAdmin ? "Akses penuh Super Admin" : "Hanya baca", { icon: callerIsSuperAdmin ? "shield-check" : "lock" })
      ]),

      el("div", { className: "stack-sm" }, [
        el("h3", { className: "h3", textContent: "Aturan stempel" }),
        el("div", { className: "form-grid" }, [
          field("Minimal belanja per struk (Rp)", minSpendInput),
          field("Target stempel kartu baru (3–20)", stampTargetInput),
          field("Batas waktu batalkan oleh kasir (menit)", undoWindowInput),
          field("Jeda detik (bila aturan harian mati)", cooldownInput)
        ]),
        oneStampSwitch.node
      ]),

      el("div", { className: "stack-sm" }, [
        el("h3", { className: "h3", textContent: "Tampilan kartu & kontak" }),
        el("div", { className: "form-grid" }, [
          field("Nama toko", storeNameInput),
          field("Teks promo di kartu", promoInput),
          field("Instagram toko", igInput),
          field("WhatsApp toko", waInput),
          field("Alamat web toko", webInput)
        ])
      ]),

      callerIsSuperAdmin
        ? saveSettingsBtn
        : banner("Pengaturan minimal belanja dan aturan toko hanya dapat diubah oleh Super Admin Utama.", { icon: "lock" })
    ]
  );

  // 2. Kelola Katalog Hadiah — tidak dihapus, hanya dinonaktifkan
  const rewardsListWrap = el("div", { className: "list" });
  const rwTitleInput = el("input", { type: "text", className: "input", placeholder: "Nama hadiah (maks. 60 karakter)", maxLength: 60 });
  const rwDescInput = el("input", { type: "text", className: "input", placeholder: "Deskripsi singkat hadiah", maxLength: 200 });
  const rwIconSelect = el(
    "select",
    { className: "select" },
    REWARD_EMOJIS.map((em) => el("option", { value: em, textContent: `Ikon: ${REWARD_ICON_LABELS[em] || "Hadiah"}` }))
  );

  async function refreshRewardsAdmin() {
    clearNode(rewardsListWrap);
    rewardsListWrap.appendChild(skeletonList(2, 64));
    let items = [];
    try {
      items = await fetchAllRewardsAdmin();
    } catch (err) {
      clearNode(rewardsListWrap);
      showToast(err.message);
      return;
    }
    clearNode(rewardsListWrap);
    if (!items.length) {
      rewardsListWrap.appendChild(emptyState({ icon: "gift", title: "Belum ada hadiah terdaftar", text: "Tambahkan hadiah pertama lewat formulir di atas." }));
      return;
    }
    items.forEach((rw, idx) => {
      rewardsListWrap.appendChild(
        el("div", { className: "item", style: { opacity: rw.active ? "1" : "0.7" } }, [
          el("span", { className: "reward-icon-box" }, [createRewardIcon(rw.icon)]),
          el("div", { className: "item-main" }, [
            el("div", { className: "item-title", textContent: rw.title }),
            el("div", { className: "item-sub", textContent: rw.description || "" }),
            el("div", { style: { marginTop: "6px" } }, [badge(rw.active ? "Aktif" : "Nonaktif", { variant: rw.active ? "success" : "muted" })])
          ]),
          el("div", { className: "item-end" }, [
            el("button", {
              type: "button",
              className: rw.active ? "btn btn-danger btn-sm" : "btn btn-secondary btn-sm",
              textContent: rw.active ? "Nonaktifkan" : "Aktifkan",
              onClick: async () => {
                try {
                  await saveRewardItem({
                    rewardId: rw.id,
                    title: rw.title,
                    description: rw.description || "",
                    icon: rw.icon || "🎁",
                    active: !rw.active,
                    sortOrder: Number(rw.sortOrder || idx + 1)
                  });
                  showToast(`Status hadiah "${rw.title}" diperbarui.`);
                  refreshRewardsAdmin();
                } catch (err) {
                  showToast(err.message);
                }
              }
            })
          ])
        ])
      );
    });
  }

  const rewardsCard = el("div", { className: "card stack" }, [
    el("div", {}, [
      el("h2", { className: "h2", textContent: "Katalog hadiah voucher" }),
      el("p", {
        className: "lead",
        textContent: "Hadiah lama tidak dihapus agar riwayat transaksi tetap utuh, tetapi bisa dinonaktifkan kapan saja."
      })
    ]),
    el(
      "form",
      {
        className: "stack-sm",
        onSubmit: async (ev) => {
          ev.preventDefault();
          const title = rwTitleInput.value.trim();
          if (title.length < 2 || title.length > 60) {
            showToast("Judul hadiah harus antara 2 hingga 60 karakter.");
            return;
          }
          try {
            await saveRewardItem({
              rewardId: "",
              title,
              description: rwDescInput.value.trim() || "Tukar dengan 1 Voucher Hadiah Kartu Penuh",
              icon: rwIconSelect.value,
              active: true,
              sortOrder: 10
            });
            rwTitleInput.value = "";
            rwDescInput.value = "";
            showToast("Hadiah baru berhasil ditambahkan.");
            refreshRewardsAdmin();
          } catch (err) {
            showToast(err.message);
          }
        }
      },
      [
        el("div", { className: "form-grid" }, [
          field("Judul hadiah (≤ 60 karakter)", rwTitleInput),
          field("Deskripsi", rwDescInput),
          field("Ikon hadiah", rwIconSelect)
        ]),
        el("button", { type: "submit", className: "btn btn-secondary", icon: "plus", textContent: "Tambah hadiah" })
      ]
    ),
    el("div", { className: "divider" }),
    rewardsListWrap
  ]);

  refreshRewardsAdmin();

  container.appendChild(settingsForm);
  container.appendChild(rewardsCard);
  return container;
}
