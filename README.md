# Digital-Katalog-Loyalty-Card

Karya oleh Tim Korem (Hakim &amp; Uno ) untuk lomba Techcomfest 2027 bidang Web Application

Nabila Loyalty — kartu member digital, katalog hadiah, layar kasir stempel, dan dasbor admin
untuk Nabila Cosmetic. Aplikasi web PWA yang berjalan **tanpa Firebase maupun server**:
seluruh data demo disimpan di `localStorage` browser.

## Akun demo

Tekan **Masuk dengan Google**, lalu pilih akun:

| Akun | Peran | Bisa mencoba |
| :--- | :--- | :--- |
| Nabila Rahma | Pelanggan | Kartu 3D, voucher, riwayat, ganti warna kartu |
| Kasir Demo | Kasir | Cari pelanggan, beri stempel, batalkan, tukar hadiah |
| Super Admin | Admin Toko | Dasbor, pelanggan, aktivitas, pengaturan, tim, poster QR |

Setelah masuk sebagai Admin/Kasir, gunakan pengalih **Admin · Kasir · Pelanggan** di bawah bilah atas.
Data contoh sudah terisi: 10 pelanggan, riwayat 30 hari, voucher, 4 hadiah, dan tim kasir.

## Menjalankan

Aplikasi memakai ES Module, jadi harus dibuka lewat web server (bukan klik dua kali `index.html`).

```bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
```

Atau seret folder ini ke <https://app.netlify.com/drop>. Untuk GitHub Pages, aktifkan Pages
pada branch `main` (root) — `index.html` sudah berada di akar repo.

## Fitur

- Kartu member 3D (balik, miring, sensor gerak), QR pribadi, simpan PNG
- Stempel belanja dengan aturan minimal belanja, 1 stempel/hari, batalkan 10 menit
- Voucher hadiah, koleksi kartu penuh, riwayat transaksi
- Layar kasir: kamera live, foto QR, cari kode/nama, tukar hadiah
- Dasbor admin: ringkasan, grafik 30 hari, daftar pelanggan, audit kasir, ekspor CSV
- Pengaturan toko, katalog hadiah, tim kasir, poster QR, buku panduan
- PWA: bisa dipasang ke layar utama dan tetap jalan offline

## Struktur

```
index.html          # shell aplikasi
css/                # tema & komponen
js/app.js           # router & state
js/auth.js          # login demo
js/store.js         # penyimpanan lokal + data contoh
js/db.js            # operasi data
js/ui/              # layar pelanggan, kasir, admin
js/vendor/          # qrcode-generator & jsQR (lokal)
```

## Mengatur ulang data demo

```js
localStorage.removeItem("nabila_demo_db_v1");
localStorage.removeItem("nabila_demo_session_v1");
location.reload();
```

## Lisensi

MIT — lihat [LICENSE](LICENSE).
