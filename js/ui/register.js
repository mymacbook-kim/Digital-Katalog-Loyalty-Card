// Pendaftaran Pelanggan Baru: Nama Lengkap + Persetujuan Privasi (tampilan baru)
import { el, showToast, formatRupiah } from "../utils.js";
import { createIcon } from "../icons.js";
import { registerNewCustomer } from "../db.js";

export function renderRegisterView({ user, settings, onRegistered, onBootstrapAdmin }) {
  let isSubmitting = false;
  const target = settings?.stampTarget || 10;

  const nameInput = el("input", {
    id: "reg-fullname-input",
    type: "text",
    className: "input input-xl",
    placeholder: "Contoh: Siti Aminah",
    maxLength: 60,
    value: user?.displayName || "",
    autocomplete: "name"
  });

  const consentCheckbox = el("input", {
    id: "reg-privacy-consent",
    type: "checkbox"
  });

  const submitBtn = el("button", {
    id: "reg-submit-btn",
    type: "submit",
    className: "btn btn-primary btn-lg btn-block",
    textContent: "Aktifkan Kartu Member Digital"
  });

  const formEl = el(
    "form",
    {
      className: "stack",
      onSubmit: async (ev) => {
        ev.preventDefault();
        if (isSubmitting) return;
        const cleanName = nameInput.value.trim();
        if (cleanName.length < 2 || cleanName.length > 60) {
          showToast("Nama lengkap harus diisi antara 2 hingga 60 karakter.");
          nameInput.focus();
          return;
        }
        if (!consentCheckbox.checked) {
          showToast("Mohon centang persetujuan privasi untuk melanjutkan.");
          return;
        }

        isSubmitting = true;
        submitBtn.disabled = true;
        submitBtn.textContent = "Memproses…";
        try {
          const profile = await registerNewCustomer(cleanName);
          showToast("Kartu Member Cosmetic Loyalty Card berhasil dibuat.");
          if (typeof onRegistered === "function") {
            onRegistered(profile);
          }
        } catch (err) {
          showToast(err.message || "Gagal mendaftarkan profil.");
          isSubmitting = false;
          submitBtn.disabled = false;
          submitBtn.textContent = "Aktifkan Kartu Member Digital";
        }
      }
    },
    [
      el("div", { className: "field" }, [
        el("label", { className: "label", for: "reg-fullname-input", textContent: "Nama lengkap" }),
        nameInput,
        el("span", { className: "hint", textContent: "Nama ini tercetak di kartu dan terlihat oleh kasir." })
      ]),
      el("label", { className: "checkbox-row", for: "reg-privacy-consent" }, [
        consentCheckbox,
        el("span", {
          textContent: "Saya setuju data nama, email, dan riwayat stempel disimpan oleh Cosmetic Loyalty Card (UU PDP No. 27/2022)."
        })
      ]),
      submitBtn
    ]
  );

  const benefit = (icon, text) =>
    el("div", { className: "row", style: { alignItems: "flex-start" } }, [
      el("div", { className: "item-icon", style: { width: "36px", height: "36px", borderRadius: "11px" } }, [createIcon(icon, 18)]),
      el("div", { className: "lead", style: { paddingTop: "7px" }, textContent: text })
    ]);

  return el("div", { className: "page no-nav", style: { paddingTop: "var(--s-5)" } }, [
    el("div", { className: "stack-sm" }, [
      el("span", { className: "eyebrow", textContent: "Satu langkah lagi" }),
      el("h1", { className: "h1", textContent: "Aktifkan kartu member kamu" }),
      el("p", {
        className: "lead",
        style: { fontSize: "var(--fs-md)" },
        textContent: `Kumpulkan ${target} stempel untuk mendapatkan 1 Voucher Hadiah Kartu Penuh gratis.`
      })
    ]),
    el("div", { className: "card stack" }, [
      el("div", { className: "stack-sm" }, [
        benefit("stamp", `Belanja min. ${formatRupiah(settings?.minSpend || 85000)} per struk = 1 stempel.`),
        benefit("qr-code", "QR pribadi kamu ditunjukkan ke kasir — tidak perlu bawa kartu kertas.")
      ]),
      el("div", { className: "divider" }),
      formEl
    ]),
    typeof onBootstrapAdmin === "function"
      ? el("div", { className: "card card-flat stack-sm" }, [
          el("div", { className: "h3", textContent: "Pemilik toko?" }),
          el("p", {
            className: "lead",
            textContent: "Aktifkan akun ini sebagai Admin untuk membuka Dasbor Admin dan Layar Kasir."
          }),
          el("button", {
            type: "button",
            className: "btn btn-secondary btn-block",
            textContent: "Aktifkan Mode Admin & Kasir Toko",
            onClick: onBootstrapAdmin
          })
        ])
      : null
  ]);
}
