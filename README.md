# Cosmetic Loyalty Card

Karya Tim Korem (Hakim & Uno) untuk lomba Techcomfest — Web Application.

Kartu member digital dengan **Firestore** (data cloud multi-perangkat), login
**Google** (Firebase Auth), kode akses **juri** dengan pemilihan peran, dan deploy
ke **Netlify** dari folder `public/`.

## Fitur

- Kartu member 3D (balik, miring, sensor gerak), QR pribadi, simpan PNG
- Stempel belanja: minimal belanja, 1 stempel/hari, batalkan 10 menit
- Voucher hadiah, katalog hadiah, riwayat transaksi, ganti warna kartu
- Layar kasir: kamera live, foto QR, cari kode/nama, tukar hadiah
- Dasbor admin: ringkasan, grafik 30 hari, daftar pelanggan, audit kasir, ekspor CSV
- Pengaturan toko, katalog hadiah, tim kasir, poster QR, buku panduan
- **Akses juri**: kode khusus di landing → pilih Super Admin / Kasir / Pelanggan
- PWA: bisa dipasang ke layar utama

## Peran

| Peran | Cara masuk | Bisa mencoba |
| --- | --- | --- |
| Pelanggan | Google | Kartu 3D, voucher, riwayat, tema kartu |
| Kasir | Google (terdaftar di `staff`) | Cari pelanggan, beri stempel, batalkan, tukar hadiah |
| Admin | Google (terdaftar di `staff`) | Dasbor, hadiah, tim kasir |
| Super Admin | Google (staff + `isSuperAdmin`) atau kode juri | Semua fitur + pengaturan toko |
| Juri | Kode juri rahasia | Memilih peran bebas saat masuk |

## Menjalankan

```bash
npm install
cp .env.example .env   # isi konfigurasi Firebase + JURI_CODE
netlify dev            # build + jalankan functions (login juri bekerja)
```

Atau build saja:

```bash
npm run build          # menghasilkan folder public/
```

## Struktur

```
index.html            # shell aplikasi (config Firebase disuntik saat build)
css/                  # tema & komponen
js/firebase.js        # inisialisasi Firebase (Auth + Firestore)
js/auth.js            # login Google & sesi
js/store.js           # akses koleksi Firestore
js/db.js              # operasi data (stempel, voucher, staf, dll.)
js/ui/                # layar pelanggan, kasir, admin
js/vendor/            # qrcode-generator & jsQR (lokal)
netlify/functions/    # juri-login.js (validasi kode di server)
firestore.rules       # aturan keamanan Firestore
scripts/build-public.js # menyusun folder public/ dari env
public/               # hasil build = yang di-deploy
assets/               # kosong, siap untuk gambar/logo Anda
```

## Setup lengkap

Ikuti **[SETUP.md](SETUP.md)** untuk:

1. membuat project Firebase + Firestore + login Google,
2. memasang `firestore.rules`,
3. membuat Super Admin pertama,
4. mengatur environment Netlify (termasuk `JURI_CODE` dan service account),
5. deploy dan menguji alur juri.

## Keamanan

- Kode juri rahasia hanya ada di environment Netlify dan divalidasi di Netlify Function;
  kode tidak pernah dikirim ke browser.
- Service account Firebase hanya di environment Netlify, tidak masuk repo.
- `apiKey` Firebase web memang publik menurut desain Firebase; data dilindungi
  oleh `firestore.rules`.
- `.env` diabaikan `.gitignore`.

## Lisensi

MIT — lihat [LICENSE](LICENSE).
