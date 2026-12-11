# Desain: Nabila Loyalty + Supabase (demo, produksi, multi-toko)

Tanggal: 2026-12-11
Status: draf untuk disetujui
Pemilik: Hakim & Uno (Tim Korem)

## 1. Ringkasan

Aplikasi yang sekarang adalah PWA statis (HTML/CSS/JS tanpa build step) dengan data demo di
`localStorage`. Dokumen ini menjelaskan cara menyambungkannya ke Supabase sehingga:

1. Demo untuk juri tetap jalan **tanpa internet dan tanpa database**.
2. Nabila Cosmetic bisa memakainya **sehari-hari** dengan data nyata.
3. Fondasinya siap dipakai **toko lain** tanpa menulis ulang aplikasi.

Kunci desainnya: `js/db.js` sudah menjadi satu-satunya pintu akses data. Kita pertahankan
kontrak itu, lalu tambahkan dua adaptor di belakangnya — `local` (demo) dan `cloud` (Supabase).
UI tidak perlu tahu data berasal dari mana.

## 2. Tujuan

- Demo juri tidak bisa gagal karena wifi atau database.
- Staf Nabila bisa mendaftarkan pelanggan, memberi stempel, membatalkan, dan menukar hadiah
  dengan data yang sama di beberapa perangkat.
- Pemilik toko bisa melihat dasbor, mengelola katalog produk, hadiah, dan tim.
- Menambah toko kedua = menambah satu baris `stores` + akun owner, tanpa mengubah kode.
- Aturan bisnis (1 stempel/hari, batas batal 10 menit, saldo voucher) dijaga di server,
  bukan di browser. Minimal belanja diperiksa kasir dari struk (lihat 9.3).

## 3. Non-tujuan (sekarang)

- Pembayaran online, keranjang, ongkir, dan checkout.
- Aplikasi mobile native.
- Antrean offline (stempel saat sinyal putus lalu dikirim nanti).
- UI onboarding toko mandiri (self-service signup), billing, dan panel super-admin lintas toko.
- Notifikasi push/WhatsApp otomatis.

## 4. Anti-tujuan (dianggap gagal walau teknisnya jalan)

- Demo juri bergantung pada koneksi atau akun cloud.
- Kunci `service_role` Supabase ada di kode frontend.
- Kasir bisa mengubah data di luar aturan toko lewat konsol browser.
- Satu toko bisa melihat data toko lain.
- Menyalin seluruh repo per toko.

## 5. Batasan

- Frontend tetap statis: ES Module, tanpa bundler. SDK Supabase dimuat dari CDN.
- Dikerjakan 2 orang paruh waktu; target ±10–12 hari kerja.
- Supabase free tier (bisa pause bila tidak aktif seminggu).
- Perangkat toko: HP/tablet dengan browser modern; internet toko tidak selalu stabil.
- Kode lama Firestore masih tersedia di zip asli, tetapi tidak dipakai lagi.

## 6. Keputusan arsitektur

### 6.1 Supabase, bukan Firebase

Dipilih Supabase karena skema relasionalnya mudah diperiksa, migrasi bisa disimpan sebagai SQL,
aturan akses per baris (RLS) eksplisit, dan laporan/multi-toko lebih mudah dengan SQL.
Konsekuensinya `js/db.js` ditulis ulang (±1–2 hari), bukan sekadar menyalakan ulang kode Firestore.

### 6.2 `store_id` sejak awal, UI multi-toko belakangan

Semua tabel transaksional punya `store_id`. Lomba memakai satu toko. Menambah toko kedua nanti
cukup baris baru di `stores` + staf, tanpa migrasi besar.

### 6.3 Dua mode data yang hidup berdampingan

- `local` — data contoh di `localStorage`; dipakai demo juri.
- `cloud` — Supabase; dipakai produksi.

Pemilihan: `?mode=demo` memaksa lokal (disimpan di `sessionStorage` sampai logout), selain itu
`auto` memakai cloud bila konfigurasi Supabase terisi. Bila cloud gagal, aplikasi **tidak**
diam-diam pindah mode; tampil pesan + tombol "Coba lagi" dan "Masuk mode demo".

### 6.4 Operasi berisiko lewat fungsi database (RPC)

Beri stempel, batalkan, tukar voucher, registrasi, dan ubah pengaturan dijalankan sebagai fungsi
Postgres `security definer`. Ini menggantikan transaksi Firestore: aman saat dua kasir menekan
bersamaan, dan aturan bisnis tidak bisa dilewati dari konsol browser. Tabel transaksi tidak
punya izin tulis langsung untuk klien.

### 6.5 Tabel `codes` dihapus

Kode unik cukup dijaga `unique (store_id, code)` + ulang acak saat bentrok. Tidak perlu koleksi
kunci terpisah seperti di Firestore.

### 6.6 Hapus pelanggan = soft delete

`customers.deleted_at` diisi, bukan baris dihapus. Riwayat transaksi tetap utuh untuk audit.
Pelanggan terhapus tidak bisa dipakai: pencarian, stempel, tukar voucher, dan login ditolak
dengan pesan "keanggotaan dinonaktifkan". Hanya owner yang bisa memulihkan lewat
`restore_customer`; mendaftar ulang tidak otomatis menghidupkan saldo lama.

### 6.7 Super Admin = peran `owner` di tabel `staff`

Daftar email owner tidak lagi ditanam di kode. Peran `owner | admin | cashier` disimpan di DB
dan dipakai UI maupun RLS. Ini yang membuat aplikasi siap multi-toko.

## 7. Arsitektur aplikasi

```
index.html
js/app.js                 router & state (tidak berubah banyak)
js/auth.js                pilih mode: picker demo / Supabase Auth Google
js/db.js                  fasad: 20 fungsi lama + fungsi katalog, delegasi ke adaptor
js/session.js             peran pemakai (owner/admin/kasir/pelanggan) untuk UI
js/data/local.js          isi store.js sekarang (demo + seed)
js/data/cloud.js          implementasi Supabase + normalisasi snake_case -> camelCase
js/supabase.js            lazy import SDK, satu client
js/runtime-config.js      url, anon key, slug toko, dataMode
js/ui/                    layar (pelanggan, kasir, admin, katalog baru)
```

Alur login cloud:

1. `signInWithOAuth({ provider: "google" })`.
2. Setelah sesi ada, ambil email dari JWT.
3. `staff` dicari berdasarkan `(store_id, email)` → peran.
4. Tanpa baris `staff` → peran pelanggan; bila belum punya profil → layar registrasi →
   RPC `register_customer`.

Normalisasi data dilakukan di `cloud.js` supaya UI tetap memakai nama field lama
(`uniqueCode`, `availableVouchers`, `lastStampAtMillis`, `createdAtMillis`).

### 7.1 Peran di UI

Saat ini empat berkas UI memanggil `isSuperAdminEmail(email)` dari `config.js` dan satu berkas
menampilkan `SUPER_ADMIN_EMAILS` (`app.js`, `ui/admin-manage.js`, `ui/admin-dashboard.js`,
`ui/admin-staff.js`). Daftar itu tidak berlaku lagi di cloud karena owner hidup di tabel `staff`.
Karena itu ditambah `js/session.js` yang menyimpan hasil `fetchCallerStaffRole` selama sesi:

```js
export function isOwner()            // true untuk peran owner
export function canManageAdmins()    // owner saja
export function roleLabel()
```

Keempat berkas diganti memakai fungsi ini (bukan email). Label "Super Admin" di UI menjadi
"Owner"/"Pemilik". Ini pekerjaan kecil tetapi wajib; tanpa itu cloud akan salah mengenali owner.

Penanganan error: kode/ pesan Postgres dipetakan ke kalimat Indonesia yang sudah ada
(`mapFriendlyError`), termasuk `23505` (duplikat), `42501` (ditolak aturan akses), dan pesan
`raise exception` dari RPC.

## 8. Skema database

Ringkas (DDL lengkap di Lampiran A):

| Tabel | Isi | Catatan |
| :--- | :--- | :--- |
| `stores` | slug, nama, `settings jsonb` | satu baris per toko |
| `staff` | email, nama, peran, aktif | PK `(store_id, email)` |
| `customers` | profil, kode, stempel, voucher, tema | PK = `auth.users.id`, soft delete |
| `customer_private` | email pelanggan | hanya manajer toko yang bisa baca |
| `transactions` | stamp / void / redeem | append-only, tanpa izin tulis klien |
| `rewards` | katalog hadiah | dikelola admin |
| `products` | katalog produk | publik boleh baca yang aktif |

`stores.settings` menyimpan `minSpend`, `stampTarget`, `oneStampPerDay`, `cooldownSeconds`,
`undoWindowMinutes`, `promoTitle`, dan kontak toko — bentuknya sama dengan
`DEFAULT_STORE_SETTINGS` sekarang.

## 9. Keamanan

### 9.1 Peran

| Aksi | Pelanggan | Kasir | Admin | Owner |
| :--- | :---: | :---: | :---: | :---: |
| Lihat profil sendiri | ✅ | – | – | – |
| Lihat semua pelanggan toko | ❌ | ✅ | ✅ | ✅ |
| Lihat email pelanggan | hanya sendiri | ❌ | ✅ | ✅ |
| Beri / batalkan stempel | ❌ | ✅ (batal ≤10 mnt) | ✅ | ✅ |
| Tukar voucher | ❌ | ✅ | ✅ | ✅ |
| Kelola hadiah & produk | ❌ | ❌ | ✅ | ✅ |
| Ubah pengaturan toko | ❌ | ❌ | ❌ | ✅ |
| Tambah kasir | ❌ | ❌ | ✅ | ✅ |
| Tambah admin / ubah owner | ❌ | ❌ | ❌ | ✅ |
| Hapus pelanggan (soft) | ❌ | ❌ | ❌ | ✅ |

### 9.2 RLS

- `customers`: baca bila `id = auth.uid()` **atau** staf toko; tidak ada update langsung
  (tema lewat RPC); delete hanya owner (soft).
- `customer_private`: baca hanya manajer toko (`admin`/`owner`); ditulis lewat RPC.
- `transactions`: baca bila milik sendiri atau staf toko; tidak ada insert/update/delete klien.
- `staff`: baca baris sendiri atau manajer toko; perubahan lewat RPC `save_staff`.
- `rewards` / `products`: baca publik untuk yang `active`; tulis manajer.
- `stores`: baca publik (branding + pengaturan tampilan); tulis lewat RPC owner.

Fungsi bantu `current_staff_role(p_store_id)` dan `is_store_manager(p_store_id)` adalah
`security definer` dengan `search_path` dipatok, dipakai RLS dan RPC.

### 9.3 Aturan yang dijaga server

- 1 stempel per pelanggan per hari (zona Asia/Jakarta), atau jeda detik bila aturan harian mati.
- Target kartu diambil dari pengaturan toko saat kartu baru.
- Kartu penuh → stempel kembali 0, voucher +1, completed_cards +1.
- Batal: hanya transaksi stempel terakhir; kasir dibatasi `undoWindowMinutes`; voucher yang
  sudah ditukar tidak bisa dibatalkan.
- Tukar voucher: saldo voucher > 0 dan hadiah aktif milik toko yang sama.
- Tidak bisa memberi stempel ke akun sendiri.
- Minimal belanja **tidak** ditegakkan server: kasir memeriksa struk, lalu aplikasi menyimpan
  ambang saat itu sebagai `min_spend_snapshot` untuk audit. Tidak ada input nominal.
- Pelanggan dengan `deleted_at` tidak muncul di pencarian, tidak bisa di-stempel/di-tukar, dan
  saat login melihat pesan "keanggotaan dinonaktifkan, hubungi toko" (bukan form daftar ulang).
  Owner dapat memulihkan lewat `restore_customer`.
- Email pelanggan hanya terlihat oleh manajer (admin/owner) lewat tabel `customer_private`;
  kasir tidak pernah menerima email.

### 9.4 Prinsip

- Kunci anon hanya untuk klien; `service_role` hanya dipakai skrip seed di mesin sendiri.
- Negatif-tes wajib: anon tidak bisa membaca `customers`/`transactions`; kasir tidak bisa
  menulis transaksi langsung; admin tidak bisa mengubah pengaturan toko.

## 10. Kontrak data (`js/db.js`)

Fungsi lama dipertahankan bentuk masuk/keluar dan pesan errornya. Tambahan untuk katalog:

| Fungsi | Masukan | Keluaran |
| :--- | :--- | :--- |
| `fetchProducts()` | – | produk aktif toko |
| `fetchProductsAdmin()` | – | semua produk |
| `saveProduct(product)` | id?, nama, kategori, deskripsi, harga, gambar, aktif, urutan | – |
| `deleteProduct(id)` | id | – |

Kontrak ditulis lengkap di `docs/data-contract.md` sebelum pekerjaan paralel dimulai
(nama fungsi, field, tipe, pesan error). Perubahan bentuk data wajib memperbarui dokumen itu.

Catatan cloud:

- `bootstrapAdminStoreSetup()` tidak lagi membuat data; ia hanya mengembalikan pengaturan toko.
  Seed owner, hadiah, dan produk dilakukan sekali lewat SQL (skrip di mesin sendiri).
- `fetchAdminDashboardBundle()` memfilter `deleted_at is null` dan `store_id` toko aktif.
- `fetchCustomerProfile()` mengembalikan profil dengan penanda `deleted: true` bila keanggotaan
  dinonaktifkan, supaya UI bisa menampilkan layar "hubungi toko" (bukan form daftar ulang).
- `lookupCustomerByCode()` dan `searchCustomersByPrefix()` tidak pernah mengembalikan pelanggan
  terhapus.


## 11. Rencana kegiatan rinci

Estimasi dalam hari kerja per orang. "A" = data/cloud, "B" = produk/UI.
Keduanya boleh saling membantu bila tugasnya selesai.

### Fase 0 — Amankan demo (hari 1)

| # | Kegiatan | PIC | Estimasi | Keluaran |
| :--- | :--- | :--- | :--- | :--- |
| 0.1 | Tag `demo-v1`, deploy Netlify demo | B | 2 jam | URL demo stabil |
| 0.2 | Tombol/tanda "Mode Demo", dukung `?mode=demo` | A | 2 jam | Mode demo eksplisit |
| 0.3 | Uji 3 peran di 2 HP + mode pesawat | A+B | 2 jam | Checklist lulus |
| 0.4 | Skrip demo 3 menit untuk juri | B | 1 jam | Naskah demo |

Selesai bila: demo URL jalan offline setelah muat pertama, dan tidak ada perubahan kode data.

### Fase 1 — Kontrak & pondasi (hari 2–3)

| # | Kegiatan | PIC | Estimasi | Keluaran |
| :--- | :--- | :--- | :--- | :--- |
| 1.1 | Tulis `docs/data-contract.md` | A+B | 2 jam | Kontrak beku |
| 1.2 | Pecah `db.js` → fasad + `data/local.js` | B | 3 jam | Struktur adaptor, perilaku sama |
| 1.3 | Proyek Supabase + migrasi 0001 + seed Nabila | A | 4 jam | DB kosong siap |
| 1.4 | Aktifkan Google OAuth + redirect URL | A | 2 jam | Login cloud jalan |
| 1.5 | Halaman katalog (daftar, cari, filter, detail) dengan adaptor lokal | B | 1 hari | Katalog bisa dinilai |
| 1.6 | `js/session.js` + ganti cek `isSuperAdminEmail` di 4 berkas UI | B | 3 jam | Peran tidak lagi dari email |

Catatan: 1.4 dimulai hari pertama karena persetujuan OAuth Google bisa lama.

### Fase 2 — Cloud inti (hari 4–6)

| # | Kegiatan | PIC | Estimasi | Keluaran |
| :--- | :--- | :--- | :--- | :--- |
| 2.1 | RPC `register_customer`, `set_card_theme` | A | 3 jam | Registrasi & tema aman |
| 2.2 | RPC `give_stamp`, `undo_last_stamp`, `redeem_voucher` | A | 1 hari | Aturan bisnis di server |
| 2.3 | RLS semua tabel + tes negatif | A | 1 hari | Matriks akses terbukti |
| 2.4 | `supabase.js`, `data/cloud.js`, `auth.js` cloud | A | 1,5 hari | Aplikasi baca/tulis cloud |
| 2.5 | CRUD katalog di admin memakai adaptor | B | 1 hari | Admin kelola produk |
| 2.6 | Petakan error + status kosong/memuat | B | 0,5 hari | UX tahan gagal |
| 2.7 | Uji 2 perangkat + matriks peran | A+B | 0,5 hari | Stempel sinkron, akses benar |
| 2.8 | Layar "keanggotaan dinonaktifkan" + tombol Pulihkan di admin | B | 3 jam | Soft delete terlihat jelas |

Selesai bila: stempel dari HP kasir terlihat di HP pelanggan setelah muat ulang, dan semua
negatif-tes RLS ditolak.

### Fase 3 — Rebrand & produksi Nabila (hari 7–9)

| # | Kegiatan | PIC | Estimasi | Keluaran |
| :--- | :--- | :--- | :--- | :--- |
| 3.1 | Nama baru, logo, palet, manifest, judul halaman | B | 1 hari | Tampilan baru |
| 3.2 | Seed data asli: hadiah, produk, tim, pengaturan | A | 3 jam | Data Nabila siap |
| 3.3 | SOP staf + poster QR + panduan singkat | B | 4 jam | Staf bisa mandiri |
| 3.4 | Backup: jadwal ekspor CSV + catatan restore | A | 2 jam | Rencana cadangan |
| 3.5 | Uji sehari penuh di toko | A+B | 1 hari | Temuan lapangan |

### Fase 4 — Siap toko kedua (hari 10–11)

| # | Kegiatan | PIC | Estimasi | Keluaran |
| :--- | :--- | :--- | :--- | :--- |
| 4.1 | Skrip `seed_store.sql` (slug, nama, owner) | A | 3 jam | Toko baru < 15 menit |
| 4.2 | Pemilihan toko (`?store=slug` / domain) | A | 3 jam | Routing toko |
| 4.3 | Uji dua toko, data terpisah | A+B | 0,5 hari | Isolasi terbukti |

Di luar fase ini: onboarding mandiri, billing, antrean offline.

### Milestone

- M1 (hari 1): demo aman.
- M2 (hari 3): katalog lokal jalan.
- M3 (hari 6): cloud live + RLS terbukti.
- M4 (hari 9): Nabila siap produksi.
- M5 (hari 11): toko kedua siap.

## 12. Verifikasi

Checklist yang harus lulus sebelum dianggap selesai:

1. Demo: mode pesawat, 3 peran, registrasi, stempel, batal, tukar, reset data.
2. Cloud positif: login 3 peran, registrasi pelanggan baru, stempel, kartu penuh → voucher,
   batal dalam 10 menit, batal ditolak setelah 10 menit untuk kasir, admin bisa batal kapan saja,
   tukar voucher, angka dasbor, ekspor CSV.
3. Cloud negatif: anon tidak bisa membaca pelanggan/transaksi; kasir tidak bisa insert transaksi;
   kasir tidak bisa ubah pengaturan; admin tidak bisa hapus pelanggan; pelanggan tidak bisa
   membaca data pelanggan lain; kasir tidak menerima email pelanggan.
4. Dua perangkat: aksi kasir terlihat di perangkat pelanggan setelah muat ulang.
5. Isolasi toko: akun toko A tidak melihat data toko B.
6. Soft delete: pelanggan terhapus tidak bisa dicari, di-stempel, atau menukar voucher; owner
   memulihkan lewat tombol Pulihkan dan kartu lama berlaku lagi.

## 13. Risiko & mitigasi

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| Proyek Supabase free tier pause | Data tidak bisa diakses saat demo | Mode demo untuk juri; bangunkan proyek H-1; pertimbangkan Pro bila dipakai harian |
| Verifikasi OAuth Google lama | Login cloud tertunda | Mulai hari 1; pakai mode Testing dengan daftar test user |
| Salah RLS | Data bocor / aksi ditolak | Tes negatif dengan anon key; tidak ada service key di klien |
| Wifi lokasi lomba | Demo gagal | Demo lokal offline + cadangan hotspot |
| Scope melebar (katalog jadi toko online) | Tidak selesai | Katalog baca + CRUD admin saja; tanpa keranjang/bayar |
| Redirect URL salah | Login gagal di domain baru | Catat semua URL di runbook deploy |

## 14. Yang perlu diputuskan pemilik

1. Tanggal lomba / tenggat, untuk mengunci scope.
2. Nama baru aplikasi dan toko.
3. Katalog: diakses tanpa login (halaman publik) atau hanya setelah login? Harga ditampilkan?
   Tombol pesan WhatsApp? Sumber foto produk?
4. Domain: cukup `*.netlify.app` atau pakai domain sendiri?
5. Siapa pemegang akun Supabase dan akun Google Cloud (untuk OAuth).
6. **Penting:** apakah aplikasi Firebase lama sudah dipakai pelanggan nyata (kode `NBL-xxxxx`
   tercetak, saldo stempel/voucher berjalan)? Jika ya, perlu fase migrasi data + penyambungan
   ulang identitas; bukan sekadar seed.
7. Boleh satu akun Google menjadi anggota di lebih dari satu toko? Rekomendasi: ya, dengan
   PK `(store_id, id)` sejak awal (tambahan ±0,5 hari); tanpa itu toko kedua harus menolak
   pelanggan lama dengan pesan khusus.

## Lampiran A — Draf DDL

```sql
create extension if not exists pgcrypto;
create extension if not exists citext;

create table stores (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  name text not null,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table staff (
  store_id uuid not null references stores(id) on delete cascade,
  email citext not null,
  name text,
  role text not null check (role in ('owner','admin','cashier')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (store_id, email)
);

create table customers (
  id uuid primary key references auth.users(id) on delete cascade,
  store_id uuid not null references stores(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  code text not null check (code ~ '^NBL-[A-Z0-9]{5}$'),
  stamps int not null default 0 check (stamps >= 0),
  card_target int not null default 10 check (card_target between 3 and 20),
  completed_cards int not null default 0 check (completed_cards >= 0),
  vouchers int not null default 0 check (vouchers >= 0),
  redeemed_count int not null default 0 check (redeemed_count >= 0),
  total_stamps int not null default 0 check (total_stamps >= 0),
  card_theme text not null default 'crimson' check (card_theme in ('crimson','coral','obsidian')),
  created_at timestamptz not null default now(),
  last_stamp_at timestamptz,
  last_tx_id uuid,
  deleted_at timestamptz,
  unique (store_id, code)
);
create index customers_store_name_idx on customers (store_id, lower(name) text_pattern_ops);
create index customers_store_last_stamp_idx on customers (store_id, last_stamp_at desc);

create table customer_private (
  store_id uuid not null references stores(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  email citext not null,
  consent_at timestamptz not null default now(),
  consent_version text not null default 'v3.1',
  primary key (store_id, customer_id)
);

create table rewards (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  title text not null,
  description text,
  icon text default '🎁',
  active boolean not null default true,
  sort_order int not null default 10,
  updated_at timestamptz not null default now()
);

create table products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  category text,
  description text,
  price int check (price >= 0),
  image_url text,
  active boolean not null default true,
  sort_order int not null default 10,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_store_idx on products (store_id, active, sort_order);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  customer_code text not null,
  staff_email citext not null,
  type text not null check (type in ('stamp','void','redeem_voucher')),
  stamps_delta int not null default 0,
  vouchers_delta int not null default 0,
  completed_cards_delta int not null default 0,
  min_spend_snapshot int,
  stamps_before int,
  card_target_before int,
  last_stamp_at_before timestamptz,
  reward_id uuid references rewards(id),
  reward_title text,
  ref_tx_id uuid references transactions(id),
  created_at timestamptz not null default now()
);
create index transactions_store_created_idx on transactions (store_id, created_at desc);
create index transactions_customer_created_idx on transactions (customer_id, created_at desc);
```

Catatan: `customers.last_tx_id` sengaja tanpa foreign key untuk menghindari ketergantungan
melingkar dengan `transactions`.

## Lampiran B — Fungsi database (RPC)

| Fungsi | Pemakai | Inti |
| :--- | :--- | :--- |
| `register_customer(slug, name)` | pelanggan baru | buat kode unik, target dari pengaturan, tulis email dari JWT ke `customer_private`, tolak duplikat |
| `set_card_theme(theme)` | pelanggan | ubah tema milik sendiri |
| `give_stamp(customer_id)` | kasir/admin/owner | validasi rules, tolak pelanggan terhapus, update kartu + transaksi |
| `undo_last_stamp(customer_id)` | kasir/admin/owner | pulihkan snapshot, batas waktu untuk kasir |
| `redeem_voucher(customer_id, reward_id)` | kasir/admin/owner | kurangi voucher, catat transaksi |
| `save_staff(store_id, email, name, role, active)` | admin/owner | admin hanya boleh kasir; owner penuh |
| `update_store_settings(store_id, settings)` | owner | validasi angka, simpan jsonb |
| `delete_customer(customer_id)` | owner | isi `deleted_at` |
| `restore_customer(customer_id)` | owner | kosongkan `deleted_at` |

Semua fungsi: `security definer`, `search_path = public`, izin `execute` hanya untuk
`authenticated`, dan memeriksa peran pemanggil di dalam fungsi.
