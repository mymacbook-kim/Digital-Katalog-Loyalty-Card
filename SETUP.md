# Setup Cosmetic Loyalty Card — Firebase + Netlify (Panduan Juri & Pemilik)

Panduan ini mengubah aplikasi dari demo lokal menjadi aplikasi online dengan
**Firestore**, **login Google**, dan **kode juri** rahasia yang tidak terlihat
di browser.

> Rahasia yang dipakai:
> - Kode juri rahasia → hanya di environment Netlify + Netlify Function (server).
> - Service Account Firebase → hanya di environment Netlify.
> - `apiKey` Firebase web → memang publik (desain Firebase); data dilindungi
>   `firestore.rules`.

---

## 1. Buat project Firebase

1. Buka <https://console.firebase.google.com> → **Add project**.
2. Nama bebas, mis. `cosmetic-loyalty-card`. Google Analytics boleh dimatikan.
3. Setelah project jadi, buka **Build → Firestore Database → Create database**.
   - Pilih **Production mode** (aturan akan kita isi sendiri).
   - Region: `asia-southeast2 (Jakarta)`.
4. Buka **Build → Authentication → Get started**.
   - Tab **Sign-in method** → aktifkan **Google** → isi support email → **Save**.
5. Masih di Authentication → tab **Settings → Authorized domains**. Tambahkan:
   - `localhost`
   - domain Netlify Anda nanti (mis. `cosmetic-loyalty-card.netlify.app`)

## 2. Daftarkan aplikasi web & ambil konfigurasi

1. **Project settings (ikon roda gigi) → General → Your apps → Web (`</>`)**.
2. Nama app bebas → **Register app**.
3. Salin nilai `firebaseConfig`:
   - `apiKey`
   - `authDomain`
   - `projectId`
   - `storageBucket`
   - `messagingSenderId`
   - `appId`
4. Nilai-nilai ini menjadi environment Netlify (langkah 6). Tidak perlu diketik
   ke dalam kode.

## 3. Pasang aturan keamanan Firestore

1. Buka **Firestore Database → Rules**.
2. Salin seluruh isi file `firestore.rules` dari repo ini, tempel, lalu **Publish**.
3. (Opsional, untuk indeks) Buka **Firestore → Indexes** dan buat indeks sesuai
   `firestore.indexes.json`, atau pakai Firebase CLI:

   ```bash
   npm i -g firebase-tools
   firebase login
   firebase use --add           # pilih project Anda
   firebase deploy --only firestore:rules,firestore:indexes
   ```

### Cara aturan menentukan peran

| Sumber | Dipakai oleh | Cara kerja |
| --- | --- | --- |
| Custom claim `superAdmin` / `role` | Juri (kode rahasia dari panitia) | Diterbitkan server lewat Netlify Function |
| Dokumen `staff/{email}` | Pemilik & staf yang login Google | `role: admin/cashier`, `isSuperAdmin: true/false`, `active: true` |

Artinya: **staf Google langsung berfungsi** setelah emailnya ditambahkan ke
koleksi `staff`, tanpa perlu custom claim.

## 4. Buat Super Admin pertama (pemilik toko)

1. Login sekali ke aplikasi dengan akun Google Anda (lewat tombol Google).
   Jika muncul form pendaftaran pelanggan, jangan diisi dulu — cukup pastikan
   akun Google sudah pernah masuk.
2. Buka **Firestore Database → Data** → **Start collection**:
   - Collection ID: `staff`
   - Document ID: **email Anda huruf kecil**, mis. `pemilik@gmail.com`
   - Fields:
     - `email` (string): `pemilik@gmail.com`
     - `name` (string): `Pemilik Toko`
     - `role` (string): `admin`
     - `active` (boolean): `true`
     - `isSuperAdmin` (boolean): `true`
     - `addedAt` (number): `1765756800000` (boleh timestamp apa pun)
3. Muat ulang aplikasi → akun Anda sekarang **Super Admin** dan bisa membuka
   Dasbor Admin, mengubah pengaturan, serta menambah staf.

> Ganti `pemilik@gmail.com` dengan email Google pemilik toko yang sebenarnya.
> Dokumen `settings/store` dan katalog hadiah dibuat otomatis saat Super Admin
> pertama masuk.

## 5. Dapatkan Service Account untuk Netlify Function

1. **Project settings → Service accounts → Generate new private key**.
2. File JSON terunduh. **Jangan commit file ini.**
3. Buka file, lalu jadikan satu baris JSON (boleh pakai situs JSON minifier
   atau `jq -c . file.json`). Seluruh isi JSON menjadi nilai env
   `FIREBASE_SERVICE_ACCOUNT` di Netlify (langkah 6).

## 6. Environment variables di Netlify

Buka **Netlify → Site configuration → Environment variables → Add a variable**.
Tambahkan satu per satu:

| Key | Nilai |
| --- | --- |
| `FIREBASE_API_KEY` | dari `firebaseConfig.apiKey` |
| `FIREBASE_AUTH_DOMAIN` | dari `firebaseConfig.authDomain` |
| `FIREBASE_PROJECT_ID` | dari `firebaseConfig.projectId` |
| `FIREBASE_STORAGE_BUCKET` | dari `firebaseConfig.storageBucket` |
| `FIREBASE_MESSAGING_SENDER_ID` | dari `firebaseConfig.messagingSenderId` |
| `FIREBASE_APP_ID` | dari `firebaseConfig.appId` |
| `JURI_CODE` | kode rahasia pilihan Anda (jangan ditulis di repo) |
| `FIREBASE_SERVICE_ACCOUNT` | isi JSON service account (satu baris) |

> `JURI_CODE` hanya dibaca oleh Netlify Function di server. Kode ini **tidak**
> ikut ke bundle browser, sehingga tidak muncul di View Source / DevTools.

## 7. Deploy ke Netlify

### Cara A — Hubungkan repo GitHub

1. Push repo ini ke GitHub (pastikan `.env` tidak ikut; sudah ada `.gitignore`).
2. Netlify → **Add new site → Import an existing project** → pilih repo.
3. Isi:
   - **Build command**: `npm run build`
   - **Publish directory**: `public`
4. **Deploy site**.
5. Setelah dapat domain, tambahkan domain itu ke **Authorized domains** Firebase
   (langkah 1.5), lalu deploy ulang.

### Cara B — Netlify CLI (tanpa GitHub)

```bash
npm i -g netlify-cli
netlify login
netlify init
netlify env:set FIREBASE_API_KEY "..."
# ulangi netlify env:set untuk semua variabel di tabel atas
netlify deploy --build --prod
```

Konfigurasi build, folder publish, dan functions sudah ada di `netlify.toml`.

## 8. Uji lokal

```bash
npm install
cp .env.example .env      # isi nilai Firebase + JURI_CODE
netlify dev               # menjalankan build + functions (juri berfungsi)
```

- `netlify dev` diperlukan agar Netlify Function `juri-login` bisa diuji lokal.
- `npm run dev` hanya menyajikan `public/` tanpa function (login juri akan gagal,
  login Google tetap bisa jika `localhost` ada di Authorized domains).

## 9. Alur juri (untuk lomba)

1. Buka situs → landing page.
2. Klik **Masuk dengan kode juri** → ketik kode rahasia dari panitia → **Masuk sebagai Juri**.
3. Muncul pilihan peran: **Super Admin**, **Kasir**, atau **Pelanggan**.
4. Pilih peran yang ingin diuji. Juri yang memilih Super Admin mendapat akses penuh.
5. Untuk mengganti peran: keluar akun lalu masukkan kode lagi.

Kode dapat diganti kapan saja lewat env `JURI_CODE` di Netlify (tanpa ubah kode).

## 10. Jika ada masalah

| Gejala | Penyebab & solusi |
| --- | --- |
| `Firebase config belum lengkap` di Console | Env Firebase belum diset / build belum dijalankan ulang. Set env lalu **Deploys → Trigger deploy**. |
| `auth/unauthorized-domain` saat login Google | Domain Netlify belum ditambahkan di **Authentication → Authorized domains**. |
| `Missing or insufficient permissions` | `firestore.rules` belum di-publish, atau dokumen `staff` belum dibuat/diaktifkan. |
| Login juri: "Server juri belum siap" | `FIREBASE_SERVICE_ACCOUNT` salah/terpotong. Tempel ulang JSON satu baris penuh. |
| Login juri: "Kode juri tidak valid" | `JURI_CODE` di Netlify tidak sama dengan kode yang Anda set (atau ada spasi). |
| Halaman putih | Buka Console browser; biasanya konfigurasi Firebase kosong atau file `js/` tidak ter-copy ke `public/`. Jalankan `npm run build`. |

## 11. Catatan keamanan

- `.env` dan service account **tidak boleh** masuk GitHub. `.gitignore` sudah
  mengabaikannya.
- Folder `public/` di-deploy apa adanya. Folder ini hanya berisi kode aplikasi +
  konfigurasi Firebase publik — tidak ada `JURI_CODE` maupun service account.
- Ganti `JURI_CODE` sebelum lomba jika perlu, tanpa mengubah kode.
- `assets/` sengaja kosong: letakkan `favicon.svg`, `brand-logo.jpg`,
  `brand-icon.jpg`, `logo-kartu.svg`, `logo-utama.svg` di sana saat sudah siap.
  Aplikasi tetap berjalan tanpa file tersebut (logo disembunyikan, stempel
  memakai gambar cadangan).
