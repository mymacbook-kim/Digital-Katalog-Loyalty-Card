// Konten Buku Panduan Operasional, Deployment 100% Web PWA (Tanpa APK), & Generator Poster QR PNG Siap Cetak
import { el, clearNode, drawQrToCanvas, downloadTextFile, downloadDataUrl, formatRupiah, showToast } from "./utils.js";

export const GUIDE_MARKDOWN_CONTENT = `# BUKU PANDUAN LENGKAP OPERASIONAL, DEPLOYMENT WEB & SOP HARIAN
## Digital Loyalty Card — Nabila Cosmetic (PRD v3.1 — 100% Web PWA Tanpa APK)

---

## DAFTAR ISI
1. **Bab 1: Cara Kerja Sistem QR Unik (NBL-XXXXX) & Poster QR Pendaftaran Toko**
2. **Bab 2: Langkah Demi Langkah Meng-online-kan Aplikasi Web (Netlify Drop & Mac Localhost — Sesuai PRD v3.1)**
3. **Bab 3: Pengaturan Wajib di Firebase Console Agar Login Google Berjalan di Domain Web Baru**
4. **Bab 4: Cara Mengatur URL, Mengunduh PNG, & Mencetak Poster QR Meja Kasir**
5. **Bab 5: Cara Kasir & Pelanggan Memakai Aplikasi Lewat Browser HP/Tablet + Pasang Pintasan Layar Utama (PWA)**
6. **Bab 6: Pembagian Hak Akses & SOP Lengkap (Super Admin, Admin Toko, dan Kasir Web)**
7. **Bab 7: Checklist Go-Live Toko, Cadangan CSV Mingguan (Paket Spark Gratis), & Solusi Cepat**

---

## BAB 1: CARA KERJA SISTEM QR UNIK (NBL-XXXXX) & POSTER QR PENDAFTARAN TOKO

### 1.1 Apakah QR Code Pelanggan Digenerate Otomatis dan Pasti Berbeda?
**Ya, 100% otomatis dan dijamin tidak mungkin kembar.**
- Setiap kali pelanggan baru membuka alamat web toko di browser HP, masuk menggunakan akun Google (@gmail.com), dan menyelesaikan pendaftaran pertama kali, sistem otomatis membuat **Kode Member Unik** berformat **NBL-XXXXX** (contoh: NBL-7K9P2).
- Kode tersebut diacak secara kriptografis (\`window.crypto.getRandomValues\`) menggunakan **31 karakter anti-ambigu**:
  - Karakter yang dipakai: \`23456789ABCDEFGHJKMNPQRSTUVWXYZ\`
  - Karakter yang sengaja dihapus: angka \`0\`, \`1\` dan huruf \`O\`, \`I\`, \`L\` agar kasir tidak pernah salah baca saat mengetik kode secara manual.
  - Total kombinasi unik mencapai **28.629.151 kombinasi**.
- **Penguncian Anti-Kembar di Database (\`/codes/{NBL-XXXXX}\`)**:
  - Saat akun pelanggan dibuat, sistem menjalankan transaksi atomik (\`writeBatch\`) yang mendaftarkan dokumen \`/codes/NBL-XXXXX\`.
  - Aturan keamanan Cloud Firestore (\`firestore.rules\`) mengunci dokumen \`/codes/{code}\` dengan aturan \`allow create\` hanya jika kode belum pernah ada dan \`allow update: if false\` (tidak pernah bisa ditimpa oleh siapa pun).
  - Apabila secara kebetulan kode yang diacak sudah terpakai, aplikasi otomatis mengacak kode baru hingga 5 kali percobaan sebelum disimpan.

### 1.2 Perbedaan 2 Jenis QR Code di Toko Nabila Cosmetic
1. **Poster QR Toko (Meja Kasir)**:
   - **Siapa yang memindai**: Pelanggan (menggunakan kamera HP / Google Lens).
   - **Isi QR**: Alamat Link Web Toko (misal \`https://member-nabilacosmetic.netlify.app\`) agar pelanggan langsung membuka halaman daftar/masuk member di browser HP tanpa instal aplikasi.
   - **Lokasi**: Dicetak ukuran A5/A4 dan ditaruh di akrilik meja kasir.
2. **QR Kartu Member Pribadi**:
   - **Siapa yang memindai**: Kasir (menggunakan menu *Kamera Live* atau *Foto QR* di browser HP/tablet Kasir).
   - **Isi QR**: Kode Unik Pelanggan (\`NBL-XXXXX\`) untuk menambah +1 stempel atau menukar voucher hadiah.
   - **Lokasi**: Di layar browser HP milik masing-masing Pelanggan.

---

## BAB 2: LANGKAH DEMI LANGKAH MENG-ONLINE-KAN APLIKASI WEB (100% WEB PWA TANPA APK — SESUAI PRD v3.1)

Sesuai **PRD v3.1 (\`SETUP.md\`)**, aplikasi ini dirancang **100% berbasis Web (PWA)** di dalam folder **\`public/\`**. Seluruh peran (**Pelanggan, Kasir, Admin Toko, dan Super Admin**) cukup mengakses **satu alamat website yang sama** dari browser HP, tablet, atau laptop tanpa perlu menginstal file \`.apk\` sama sekali.

### Langkah 2.1: Unduh File Proyek (ZIP) dari Google AI Studio
1. Di halaman **Google AI Studio Build**, klik menu **Settings / Export**.
2. Pilih **Download ZIP / Export Project** untuk mengunduh seluruh kode proyek ke komputer/Mac Anda, lalu ekstrak (*Unzip*).
3. Di dalamnya terdapat folder bernama **\`public/\`** yang berisi seluruh aplikasi web lengkap siap pakai.

### Langkah 2.2: Online-kan Folder \`public/\` ke Netlify Drop (Gratis 10 Detik — PRD Langkah 9)
1. Buka situs **https://app.netlify.com/drop** di komputer/Mac Anda (daftar/masuk gratis menggunakan akun Google Anda).
2. Buka folder hasil ekstrak ZIP proyek tadi, lalu **seret dan lepaskan (Drag & Drop) HANYA folder \`public/\`** langsung ke halaman Netlify Drop.
3. Tunggu 5–10 detik hingga statusnya **Published**.
4. Klik **Site configuration > Change site name**, lalu ubah menjadi misalnya: \`member-nabilacosmetic\`.
5. Kini Anda memiliki alamat web resmi gratis: **\`https://member-nabilacosmetic.netlify.app\`**.

### Langkah 2.3: Cara Menjalankan di Mac secara Lokal (Opsional — PRD Langkah 6)
Buka aplikasi **Terminal** di Mac, lalu jalankan:
\`\`\`bash
cd public
python3 -m http.server 8000
\`\`\`
Kemudian buka Chrome atau Safari ke alamat: \`http://localhost:8000\`.

---

## BAB 3: PENGATURAN WAJIB DI FIREBASE CONSOLE AGAR LOGIN GOOGLE BERJALAN DI DOMAIN WEB BARU

> **WAJIB DILAKUKAN (PRD Langkah 4)!** Agar tombol "Masuk dengan Google" berfungsi di alamat web Netlify/domain baru Anda, daftarkan domain tersebut ke Firebase Authorized Domains:

1. Buka **https://console.firebase.google.com/** dan masuk menggunakan akun Google pemilik proyek Anda.
2. Pilih proyek Firebase aplikasi ini: **\`nabila-cosmetic-loyalty\`**.
3. Di menu sebelah kiri, klik **Build > Authentication**.
4. Klik tab **Settings** (di bagian atas), lalu pilih menu **Authorized domains**.
5. Klik tombol **Add domain**.
6. Ketikkan alamat domain website toko Anda **tanpa \`https://\`** (contoh: \`member-nabilacosmetic.netlify.app\`).
7. Klik **Add**. Selesai!

---

## BAB 4: CARA MENGATUR URL, MENGUNDUH PNG, & MENCETAK POSTER QR MEJA KASIR

1. Buka alamat web toko Anda, lalu masuk menggunakan akun **Super Admin** (\`mymacbookalhakim@gmail.com\` / \`mylaptopalhakim@gmail.com\`) atau **Admin Toko**.
2. Buka **Dasbor Admin > Tim Kasir & Poster QR**.
3. Pada bagian **Poster QR Pendaftaran Toko (Meja Kasir)**, masukkan alamat web toko Anda di kolom **Alamat Link Web Pendaftaran Toko** (contoh: \`https://member-nabilacosmetic.netlify.app\`), lalu klik **Terapkan URL ke QR**.
4. Klik tombol **Unduh Gambar Poster (PNG)** untuk mengunduh gambar poster resolusi tinggi siap cetak (ukuran A4/A5), atau klik **Cetak Poster QR** untuk langsung mencetak / simpan PDF.
5. Pasang poster di stand akrilik meja kasir.

---

## BAB 5: CARA KASIR & PELANGGAN MEMAKAI APLIKASI LEWAT BROWSER HP/TABLET + PASANG PINTASAN WEB (PWA)

1. **Buka Link Web di Browser HP/Tablet Kasir**:
   - Di HP/Tablet Android: buka link web toko di **Google Chrome**.
   - Di iPhone/iPad: buka link web toko di **Safari**.
2. **Pasang Pintasan di Layar Utama HP/Tablet (\`Pasang di HP\`)**:
   - Ketuk tombol **Pasang di HP** di pojok kanan atas aplikasi web.
   - **Di Chrome Android**: Ketuk **Instal / Tambahkan ke Layar Utama** pada pop-up yang muncul (atau ketuk menu titik tiga \`⋮\` -> pilih **Tambahkan ke Layar Utama**).
   - **Di Safari iPhone/iPad**: Ketuk ikon **Bagikan (kotak dengan panah ke atas)** di bagian bawah Safari -> pilih **Tambah ke Layar Utama (Add to Home Screen)**.
3. **Buka Seperti Aplikasi Asli**:
   - Ikon **Nabila Loyalty** akan muncul di layar depan HP/tablet kasir dan terbuka layar penuh tanpa perlu file APK!

---

## BAB 6: PEMBAGIAN HAK AKSES & SOP LENGKAP (SUPER ADMIN, ADMIN TOKO, DAN KASIR WEB)

### 6.1 Kewenangan Super Admin (\`mymacbookalhakim@gmail.com\` & \`mylaptopalhakim@gmail.com\`)
- Satu-satunya yang dapat **menambahkan/menonaktifkan Admin Baru** (\`@gmail.com\`).
- Satu-satunya yang dapat **mengubah Minimal Belanja & Pengaturan Toko (\`settings/main\`)**.
- Satu-satunya yang dapat **menghapus akun pelanggan** di tabel pelanggan.
- Memiliki seluruh akses Admin Toko dan Kasir (dapat berpindah mode **Admin / Kasir / Pelanggan** di bilah atas).

### 6.2 Kewenangan Admin Toko (\`role: admin\`)
- Dapat melihat grafik analitik harian, daftar pelanggan, log transaksi, dan mengunduh laporan CSV.
- Dapat mengelola Katalog Hadiah Voucher (\`rewards\`).
- Dapat **menambahkan dan mengaktifkan/menonaktifkan akun Kasir (\`@gmail.com\`)**.
- **Tidak dapat** mengubah minimal belanja toko (\`settings/main\` terkunci hanya-baca) dan **tidak dapat** menghapus akun pelanggan.

### 6.3 SOP Harian Kasir di Browser Web (\`role: cashier\`)
1. **Memberi +1 Stempel**:
   - Pastikan struk belanja mencapai minimal belanja toko (contoh: Min. Rp 85.000).
   - Pindai QR pelanggan langsung dari browser menggunakan **Kamera Live**, **Foto QR**, atau **ketik 5 huruf kode \`NBL-XXXXX\` / nama pelanggan**.
   - Klik tombol emas **Beri Stempel**.
2. **Membatalkan Stempel Salah Pencet (Maks. 10 Menit)**:
   - Jika salah tekan, klik tombol **Batalkan** pada notifikasi bawah layar atau tombol **Batalkan Stempel Terakhir** di layar kasir dalam waktu 10 menit. Stempel otomatis dikurangi 1.
3. **Menukar Voucher Hadiah**:
   - Saat pelanggan memiliki voucher aktif (setiap 10 stempel penuh = +1 voucher), klik **Tukar Hadiah**, pilih hadiah yang diinginkan pelanggan, lalu klik **Konfirmasi Tukar**.

---

## BAB 7: CHECKLIST GO-LIVE TOKO & CADANGAN CSV MINGGUAN (PAKET SPARK GRATIS)

- [ ] Ekspor ZIP proyek dari AI Studio, lalu tarik **HANYA folder \`public/\`** ke **https://app.netlify.com/drop**.
- [ ] Daftarkan domain \`....netlify.app\` di **Firebase Console (\`nabila-cosmetic-loyalty\`) > Authentication > Settings > Authorized domains**.
- [ ] Login di link web dengan \`mymacbookalhakim@gmail.com\` atau \`mylaptopalhakim@gmail.com\` dan periksa pengaturan minimal belanja & katalog hadiah.
- [ ] Tambahkan seluruh email \`@gmail.com\` kasir di tab **Tim Kasir & Poster QR**.
- [ ] Masukkan URL web toko pada Poster QR Toko, unduh PNG / cetak poster, dan pasang di meja kasir.
- [ ] Buka link web di browser HP/tablet Kasir, login dengan Gmail kasir, lalu ketuk **Pasang di HP** untuk memasang pintasan layar utama.
- [ ] **Wajib Setiap Minggu (Catatan Paket Spark PRD Langkah 9)**: Unduh **Ekspor CSV Pelanggan & Aktivitas Transaksi** dari Dasbor Admin sebagai cadangan data mingguan di komputer.
`;

// Buat dokumen HTML lengkap siap cetak PDF (A4) dengan desain mewah Nabila Cosmetic (100% Web PWA)
export function buildGuidePrintableHtml(settings = {}) {
  const minSpendFormatted = formatRupiah(settings?.minSpend || 85000);
  const stampTarget = settings?.stampTarget || 10;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Buku Panduan Operasional & Deployment Web — Nabila Cosmetic</title>
  <style>
    :root {
      --maroon: #8E0001;
      --maroon-dark: #4A0406;
      --gold: #D4AF37;
      --gold-light: #F7E5A9;
      --ink: #1C1917;
      --muted: #57534E;
      --bg: #FAF7F2;
      --card: #FFFFFF;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
      color: var(--ink);
      background: var(--bg);
      line-height: 1.65;
    }
    .top-print-bar {
      position: sticky;
      top: 0;
      z-index: 100;
      background: var(--maroon-dark);
      color: #FFF;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
      border-bottom: 2px solid var(--gold);
    }
    .top-print-bar button {
      background: linear-gradient(135deg, #F7E5A9, #D4AF37);
      color: #2A0800;
      border: none;
      padding: 10px 20px;
      border-radius: 10px;
      font-weight: 800;
      font-size: 14px;
      cursor: pointer;
    }
    .page-wrap {
      max-width: 900px;
      margin: 28px auto 60px;
      padding: 0 20px;
    }
    .hero-cover {
      background: linear-gradient(135deg, var(--maroon), var(--maroon-dark));
      color: #FFF;
      padding: 36px 32px;
      border-radius: 20px;
      border: 3px solid var(--gold);
      margin-bottom: 28px;
      text-align: center;
    }
    .hero-badge {
      display: inline-block;
      background: rgba(212, 175, 55, 0.22);
      border: 1px solid var(--gold);
      color: var(--gold-light);
      padding: 4px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 10px;
    }
    .hero-cover h1 {
      margin: 0 0 8px;
      font-size: 28px;
      color: var(--gold-light);
      letter-spacing: 0.03em;
    }
    .hero-cover p {
      margin: 0;
      font-size: 15px;
      color: #FCE7F3;
    }
    .chapter-card {
      background: var(--card);
      border: 1px solid #E7E0D6;
      border-left: 6px solid var(--maroon);
      border-radius: 16px;
      padding: 24px 28px;
      margin-bottom: 22px;
      box-shadow: 0 4px 14px rgba(0,0,0,0.04);
      page-break-inside: avoid;
    }
    .chapter-card h2 {
      margin-top: 0;
      color: var(--maroon);
      font-size: 20px;
      border-bottom: 2px solid #F3EDE2;
      padding-bottom: 8px;
    }
    .chapter-card h3 {
      color: var(--maroon-dark);
      font-size: 16px;
      margin-top: 18px;
      margin-bottom: 6px;
    }
    .callout {
      background: #FFFBEB;
      border: 1px solid #F59E0B;
      border-left: 5px solid #D97706;
      padding: 14px 16px;
      border-radius: 10px;
      margin: 14px 0;
      font-size: 14px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 14px 0;
      font-size: 13.5px;
    }
    th, td {
      border: 1px solid #E5E0D8;
      padding: 10px 12px;
      text-align: left;
    }
    th {
      background: var(--maroon);
      color: #FFF;
      font-weight: 700;
    }
    tr:nth-child(even) td {
      background: #FAF8F5;
    }
    code {
      background: #F3EFEA;
      color: var(--maroon);
      padding: 2px 6px;
      border-radius: 5px;
      font-family: Consolas, monospace;
      font-size: 13px;
      font-weight: 700;
    }
    ul, ol {
      padding-left: 22px;
    }
    li {
      margin-bottom: 6px;
    }
    .checklist-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px 0;
      border-bottom: 1px dashed #E7E0D6;
    }
    .checkbox-square {
      width: 18px;
      height: 18px;
      border: 2px solid var(--maroon);
      border-radius: 4px;
      flex-shrink: 0;
      margin-top: 3px;
    }
    @media print {
      body { background: #FFF; }
      .top-print-bar { display: none !important; }
      .page-wrap { margin: 0; max-width: 100%; padding: 0; }
      .chapter-card { box-shadow: none; border: 1px solid #CCC; border-left: 5px solid var(--maroon); }
    }
  </style>
</head>
<body>
  <div class="top-print-bar">
    <div>
      <strong>Buku Panduan Web PWA Nabila Cosmetic</strong> — Klik tombol di kanan untuk mencetak atau menyimpan sebagai PDF
    </div>
    <button onclick="window.print()">Cetak / Simpan sebagai PDF</button>
  </div>

  <div class="page-wrap">
    <div class="hero-cover">
      <div class="hero-badge">DOKUMEN RESMI OPERASIONAL & DEPLOYMENT (PRD v3.1)</div>
      <h1>DIGITAL LOYALTY CARD — NABILA COSMETIC</h1>
      <p>Panduan Lengkap 100% Web PWA (Pelanggan, Kasir, Admin & Super Admin Lewat Browser Tanpa Instal APK)</p>
    </div>

    <div class="chapter-card">
      <h2>BAB 1: Cara Kerja Sistem QR Unik (NBL-XXXXX) & Poster QR Toko</h2>
      <h3>1.1 Apakah QR Code Pelanggan Digenerate Otomatis dan Pasti Berbeda?</h3>
      <p><strong>Ya, 100% otomatis dan dijamin tidak mungkin kembar.</strong></p>
      <ul>
        <li>Setiap pelanggan yang baru pertama kali membuka link web toko, login menggunakan akun Google (<code>@gmail.com</code>), dan mengisi profil singkat akan langsung mendapatkan kode unik berformat <code>NBL-XXXXX</code> (contoh: <code>NBL-7K9P2</code>).</li>
        <li>Kode dibuat dengan generator kriptografis (<code>window.crypto.getRandomValues</code>) dari 31 karakter anti-ambigu (tanpa angka <code>0/1</code> dan huruf <code>O/I/L</code>) dengan lebih dari <strong>28,6 juta kombinasi</strong>.</li>
        <li><strong>Penguncian Anti-Kembar di Database (<code>/codes/{NBL-XXXXX}</code>)</strong>: Sistem menyimpan kode ke koleksi <code>/codes/</code> secara atomik. Aturan keamanan Firestore menolak kode yang sudah pernah ada (<code>allow update: if false</code>), dan aplikasi otomatis mengacak ulang bila terjadi tabrakan.</li>
      </ul>

      <h3>1.2 Perbedaan 2 Jenis QR Code di Toko Nabila Cosmetic</h3>
      <table>
        <thead>
          <tr>
            <th>Jenis QR Code</th>
            <th>Siapa yang Memindai?</th>
            <th>Isi di Dalam QR Code</th>
            <th>Lokasi Pemasangan</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>1. Poster QR Toko (Meja Kasir)</strong></td>
            <td><strong>Pelanggan</strong> (pakai kamera HP masing-masing)</td>
            <td>Alamat Link Web Toko (misal <code>https://member-nabilacosmetic.netlify.app</code>) untuk daftar/buka kartu member di browser</td>
            <td>Dicetak ukuran A5/A4 di <strong>meja kasir</strong></td>
          </tr>
          <tr>
            <td><strong>2. QR Kartu Member Pribadi</strong></td>
            <td><strong>Kasir</strong> (pakai browser HP/tablet Kasir)</td>
            <td>Kode Unik Pelanggan (<code>NBL-XXXXX</code>) untuk tambah +1 stempel atau tukar hadiah</td>
            <td>Di layar browser HP masing-masing <strong>Pelanggan</strong></td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="chapter-card">
      <h2>BAB 2: Langkah Demi Langkah Meng-online-kan Aplikasi Web (100% Web PWA Sesuai PRD v3.1)</h2>
      <p>Sesuai <strong>PRD v3.1 (<code>SETUP.md</code>)</strong>, aplikasi ini adalah <strong>Web PWA murni</strong> di dalam folder <code>public/</code>. Pelanggan, Kasir, dan Admin semuanya cukup membuka <strong>satu alamat link web yang sama</strong> lewat browser (Chrome di Android / Safari di iPhone &amp; iPad / Mac) tanpa perlu file APK.</p>

      <h3>Langkah 2.1: Unduh ZIP Proyek dari Google AI Studio</h3>
      <ol>
        <li>Di halaman <strong>Google AI Studio Build</strong>, buka menu <strong>Settings / Export</strong> di pojok kanan atas.</li>
        <li>Pilih <strong>Download ZIP / Export Project</strong> untuk mengunduh kode proyek ke komputer/Mac Anda, lalu ekstrak (<em>Unzip</em>) file tersebut.</li>
        <li>Di dalam hasil ekstrak tersebut terdapat folder bernama <strong><code>public/</code></strong> yang berisi aplikasi web lengkap siap pakai.</li>
      </ol>

      <h3>Langkah 2.2: Unggah Folder <code>public/</code> ke Netlify Drop (Gratis 10 Detik — PRD Langkah 9)</h3>
      <ol>
        <li>Buka situs <strong><a href="https://app.netlify.com/drop" target="_blank">https://app.netlify.com/drop</a></strong> di komputer/Mac Anda (login gratis).</li>
        <li><strong>Seret dan lepaskan (Drag &amp; Drop) HANYA folder <code>public/</code></strong> ke halaman Netlify Drop tersebut (jangan menyeret folder luarnya).</li>
        <li>Tunggu 10 detik hingga situs aktif, lalu ubah nama situs di <em>Site configuration &gt; Change site name</em> menjadi misalnya <code>member-nabilacosmetic</code> sehingga alamatnya menjadi <code>https://member-nabilacosmetic.netlify.app</code>.</li>
      </ol>

      <h3>Langkah 2.3: Menjalankan Lokal di Mac Tanpa Node.js (Opsional — PRD Langkah 6)</h3>
      <p>Buka Terminal di Mac, jalankan <code>cd public &amp;&amp; python3 -m http.server 8000</code>, lalu buka Chrome/Safari ke <code>http://localhost:8000</code>.</p>
    </div>

    <div class="chapter-card">
      <h2>BAB 3: Pengaturan Wajib di Firebase Console (Authorized Domains — PRD Langkah 4)</h2>
      <div class="callout">
        <strong>Penting:</strong> Agar tombol <em>"Masuk dengan Google"</em> berfungsi saat Pelanggan, Kasir, dan Admin membuka alamat web baru Anda (misalnya domain Netlify), Anda <strong>wajib</strong> mendaftarkan domain tersebut di Firebase Console.
      </div>
      <ol>
        <li>Buka <strong><a href="https://console.firebase.google.com/" target="_blank">https://console.firebase.google.com/</a></strong> dan pilih proyek <code>nabila-cosmetic-loyalty</code>.</li>
        <li>Klik menu <strong>Build &gt; Authentication</strong> di bilah kiri.</li>
        <li>Buka tab <strong>Settings</strong> &gt; klik <strong>Authorized domains</strong>.</li>
        <li>Klik tombol <strong>Add domain</strong>, ketikkan domain web Anda tanpa <code>https://</code> (contoh: <code>member-nabilacosmetic.netlify.app</code>), lalu klik <strong>Add</strong>.</li>
      </ol>
    </div>

    <div class="chapter-card">
      <h2>BAB 4: Cara Mengatur URL, Mengunduh PNG, & Mencetak Poster QR Meja Kasir</h2>
      <ol>
        <li>Buka alamat web toko Anda, lalu masuk dengan akun <strong>Super Admin</strong> (<code>mymacbookalhakim@gmail.com</code> / <code>mylaptopalhakim@gmail.com</code>) atau <strong>Admin Toko</strong>.</li>
        <li>Buka <strong>Dasbor Admin &gt; Tim Kasir &amp; Poster QR</strong>.</li>
        <li>Pada bagian <strong>Poster QR Pendaftaran Toko (Meja Kasir)</strong>, masukkan alamat URL web toko Anda (contoh: <code>https://member-nabilacosmetic.netlify.app</code>) lalu klik <strong>Terapkan URL ke QR</strong>.</li>
        <li>Klik <strong>Unduh Gambar Poster (PNG)</strong> untuk menyimpan file gambar siap cetak beresolusi tinggi, atau klik <strong>Cetak Poster QR</strong> untuk mencetak langsung ke kertas A5/A4 dan pasang di akrilik meja kasir.</li>
      </ol>
    </div>

    <div class="chapter-card">
      <h2>BAB 5: Cara Kasir & Pelanggan Memasang Pintasan Web di Layar Utama HP/Tablet (PWA)</h2>
      <p>Kasir maupun Pelanggan dapat memasang ikon <strong>Nabila Loyalty</strong> di layar utama HP/tablet agar terbuka layar penuh seperti aplikasi asli tanpa perlu instal APK:</p>
      <ul>
        <li><strong>Di HP / Tablet Android (Google Chrome)</strong>: Buka link web toko di Chrome, ketuk tombol <strong>Pasang di HP</strong> di kanan atas aplikasi (atau ketuk ikon titik tiga <code>⋮</code> di pojok kanan atas Chrome &gt; pilih <strong>Tambahkan ke Layar Utama / Instal Aplikasi</strong>).</li>
        <li><strong>Di iPhone / iPad (Safari)</strong>: Buka link web toko di Safari, ketuk ikon <strong>Bagikan (kotak dengan panah ke atas)</strong> di bagian bawah layar Safari, gulir ke bawah, lalu ketuk <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</li>
      </ul>
    </div>

    <div class="chapter-card">
      <h2>BAB 6: Matriks Hak Akses & SOP Harian (Super Admin, Admin Toko, Kasir Web)</h2>
      <table>
        <thead>
          <tr>
            <th>Fitur / Kewenangan</th>
            <th>Pelanggan</th>
            <th>Kasir Web</th>
            <th>Admin Toko</th>
            <th>Super Admin Utama</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Kartu Member 3D &amp; QR <code>NBL-XXXXX</code></td>
            <td>Ya</td>
            <td>Ya</td>
            <td>Ya</td>
            <td>Ya</td>
          </tr>
          <tr>
            <td>Scan QR di Browser, Beri +1 Stempel, Batal Stempel (≤10 mnt), Tukar Hadiah</td>
            <td>Tidak</td>
            <td>Ya</td>
            <td>Ya</td>
            <td>Ya</td>
          </tr>
          <tr>
            <td>Lihat Analitik, Tabel Pelanggan, Ekspor CSV, &amp; Kelola Hadiah</td>
            <td>Tidak</td>
            <td>Tidak</td>
            <td>Ya</td>
            <td>Ya</td>
          </tr>
          <tr>
            <td>Tambah / Nonaktifkan <strong>Kasir</strong> (<code>@gmail.com</code>)</td>
            <td>Tidak</td>
            <td>Tidak</td>
            <td>Ya</td>
            <td>Ya</td>
          </tr>
          <tr>
            <td>Tambah / Nonaktifkan <strong>Admin Baru</strong> (<code>@gmail.com</code>)</td>
            <td>Tidak</td>
            <td>Tidak</td>
            <td>Terkunci</td>
            <td><strong>Khusus Super Admin</strong></td>
          </tr>
          <tr>
            <td>Ubah Minimal Belanja &amp; Aturan Toko (<code>settings/main</code>)</td>
            <td>Tidak</td>
            <td>Tidak</td>
            <td>Hanya Baca</td>
            <td><strong>Khusus Super Admin</strong></td>
          </tr>
          <tr>
            <td>Hapus Akun Pelanggan dari Database</td>
            <td>Tidak</td>
            <td>Tidak</td>
            <td>Ditolak</td>
            <td><strong>Khusus Super Admin</strong></td>
          </tr>
        </tbody>
      </table>

      <h3>SOP Singkat Kasir di Browser HP/Tablet:</h3>
      <ul>
        <li><strong>Beri +1 Stempel</strong>: Pastikan belanja pelanggan minimal <strong>${minSpendFormatted}</strong>. Pindai QR pelanggan dengan <em>Kamera Live</em>, <em>Foto QR</em>, atau ketik kode <code>NBL-XXXXX</code> / nama pelanggan. Klik tombol emas <strong>Beri Stempel</strong>.</li>
        <li><strong>Salah Pencet Stempel?</strong>: Klik tombol <strong>Batalkan</strong> pada notifikasi bawah layar atau tombol <strong>Batalkan Stempel Terakhir</strong> dalam waktu maksimal <strong>10 menit</strong>.</li>
        <li><strong>Tukar Voucher Hadiah</strong>: Saat pelanggan mengumpulkan ${stampTarget} stempel penuh, mereka otomatis mendapat <strong>+1 Voucher</strong>. Klik <strong>Tukar Hadiah</strong>, pilih hadiah di daftar aktif, lalu klik <strong>Konfirmasi Tukar</strong>.</li>
      </ul>
    </div>

    <div class="chapter-card">
      <h2>BAB 7: Checklist Go-Live Toko & Cadangan CSV Mingguan</h2>
      <div class="checklist-item"><div class="checkbox-square"></div><div>Ekspor ZIP proyek dari AI Studio, lalu seret <strong>HANYA folder <code>public/</code></strong> ke <strong>https://app.netlify.com/drop</strong>.</div></div>
      <div class="checklist-item"><div class="checkbox-square"></div><div>Daftarkan domain <code>....netlify.app</code> Anda di <strong>Firebase Console (<code>nabila-cosmetic-loyalty</code>) &gt; Authentication &gt; Settings &gt; Authorized domains</strong>.</div></div>
      <div class="checklist-item"><div class="checkbox-square"></div><div>Buka link web toko, login dengan akun Super Admin (<code>mymacbookalhakim@gmail.com</code> atau <code>mylaptopalhakim@gmail.com</code>), dan periksa pengaturan minimal belanja (${minSpendFormatted}) serta katalog hadiah.</div></div>
      <div class="checklist-item"><div class="checkbox-square"></div><div>Daftarkan seluruh alamat email <code>@gmail.com</code> staf kasir di menu <strong>Tim Kasir &amp; Poster QR</strong>.</div></div>
      <div class="checklist-item"><div class="checkbox-square"></div><div>Masukkan URL web toko di menu Poster QR Toko, klik <strong>Unduh Gambar Poster (PNG)</strong> atau cetak langsung, lalu pasang di meja kasir.</div></div>
      <div class="checklist-item"><div class="checkbox-square"></div><div>Buka link web toko di browser Chrome/Safari HP Kasir, login dengan Gmail kasir, lalu ketuk <strong>Pasang di HP</strong> agar tampil di layar utama HP kasir.</div></div>
      <div class="checklist-item"><div class="checkbox-square"></div><div><strong>Rutin Setiap Minggu (PRD Langkah 9)</strong>: Unduh <strong>Ekspor CSV Pelanggan &amp; Log Transaksi</strong> dari Dasbor Admin sebagai cadangan data mingguan di komputer.</div></div>
    </div>
  </div>
</body>
</html>`;
}

// Helper muat gambar untuk digambar ke Canvas
function loadImageForCanvas(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Gambar persegi panjang bersudut membulat di Canvas 2D
function fillRoundRect(ctx, x, y, w, h, r, fillStyle, strokeStyle = null, lineWidth = 2) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

// Render Poster QR Pendaftaran Toko Resolusi Tinggi (1200 x 1700 px - Rasio A4/A5) menjadi PNG Data URL
export async function renderPosterCanvasPngDataUrl({ storeUrl, settings }) {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 1700;
  const ctx = canvas.getContext("2d");

  // 1. Latar belakang crimson solid
  ctx.fillStyle = "#B40001";
  ctx.fillRect(0, 0, 1200, 1700);

  // Bingkai Emas Ganda
  fillRoundRect(ctx, 40, 40, 1120, 1620, 36, null, "#E6BE6A", 6);
  fillRoundRect(ctx, 58, 58, 1084, 1584, 28, null, "rgba(250, 225, 156, 0.45)", 2);

  // 2. Logo Utama Nabila Cosmetic (proporsional tanpa kotak tumpang tindih)
  const logoImg = await loadImageForCanvas("./assets/logo-utama.svg");
  let currentY = 104;
  if (logoImg) {
    const natW = Math.max(1, logoImg.naturalWidth || logoImg.width || 680);
    const natH = Math.max(1, logoImg.naturalHeight || logoImg.height || 220);
    const maxLogoW = 580;
    const maxLogoH = 210;
    const scale = Math.min(maxLogoW / natW, maxLogoH / natH);
    const logoW = Math.round(natW * scale);
    const logoH = Math.round(natH * scale);
    const logoX = Math.round((1200 - logoW) / 2);
    ctx.drawImage(logoImg, logoX, currentY, logoW, logoH);
    currentY += logoH + 54;
  } else {
    ctx.fillStyle = "#FAE19C";
    ctx.font = "700 54px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("NABILA COSMETIC", 600, currentY + 70);
    currentY += 120;
  }

  // 3. Judul Utama Poster
  ctx.textAlign = "center";
  ctx.fillStyle = "#FAE19C";
  ctx.font = "700 52px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Kartu Member Digital", 600, currentY);

  currentY += 52;
  ctx.fillStyle = "#FFF8F0";
  ctx.font = "700 30px 'Segoe UI', Arial, sans-serif";
  const minSpendText = formatRupiah(settings?.minSpend || 85000);
  const targetStamps = settings?.stampTarget || 10;
  ctx.fillText(`Belanja min. ${minSpendText} = 1 stempel`, 600, currentY);

  currentY += 44;
  ctx.fillStyle = "#FAE19C";
  ctx.font = "700 32px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(`Kumpulkan ${targetStamps} stempel untuk 1 voucher hadiah`, 600, currentY);

  // 4. Kotak Putih QR Code di Tengah
  currentY += 48;
  const qrBoxSize = 540;
  const qrBoxX = Math.round((1200 - qrBoxSize) / 2);
  fillRoundRect(ctx, qrBoxX - 18, currentY - 18, qrBoxSize + 36, qrBoxSize + 36, 36, "#FFFFFF", "#E6BE6A", 8);
  drawQrToCanvas(ctx, storeUrl, qrBoxX, currentY, qrBoxSize);

  currentY += qrBoxSize + 75;

  // 5. Instruksi 3 Langkah Cepat
  ctx.fillStyle = "#FAE19C";
  ctx.font = "700 32px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Cara Daftar dan Mengumpulkan Stempel (kurang dari 30 detik)", 600, currentY);

  currentY += 50;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "600 26px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("1. Pindai QR di atas dengan kamera HP atau Google Lens", 600, currentY);
  currentY += 42;
  ctx.fillText("2. Ketuk 'Masuk dengan Google' (@gmail.com) langsung di browser HP", 600, currentY);
  currentY += 42;
  ctx.fillText("3. Tunjukkan QR Kartu Member Anda ke kasir setiap berbelanja.", 600, currentY);

  // 6. Alamat URL & Kontak Toko di Bawah
  currentY += 64;
  fillRoundRect(ctx, 140, currentY - 38, 920, 60, 18, "rgba(11, 9, 10, 0.28)", "#E6BE6A", 2);
  ctx.fillStyle = "#FAE19C";
  ctx.font = "700 25px Consolas, monospace";
  ctx.fillText(storeUrl, 600, currentY);

  currentY += 62;
  ctx.fillStyle = "#E7D5C9";
  ctx.font = "600 24px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(
    `${settings?.contactInstagram || "@nabilacosmetictanjung"}   •   WA: ${settings?.contactWhatsapp || "08152007762"}`,
    600,
    currentY
  );

  return canvas.toDataURL("image/png");
}

// Render Kartu QR Pribadi Pelanggan (PNG) agar Pelanggan bisa simpan ke Galeri HP
export async function renderMemberCardPngDataUrl({ uniqueCode, customerName, settings }) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 1280;
  const ctx = canvas.getContext("2d");

  const bgGrad = ctx.createLinearGradient(0, 0, 960, 1280);
  bgGrad.addColorStop(0, "#7A0001");
  bgGrad.addColorStop(1, "#180406");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 960, 1280);

  fillRoundRect(ctx, 36, 36, 888, 1208, 32, null, "#E6BE6A", 5);

  ctx.textAlign = "center";
  ctx.fillStyle = "#FAE19C";
  ctx.font = "900 42px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("NABILA COSMETIC", 480, 130);

  ctx.fillStyle = "#FFF8F0";
  ctx.font = "700 26px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("KARTU QR MEMBER RESMI", 480, 176);

  const qrSize = 520;
  const qrX = Math.round((960 - qrSize) / 2);
  const qrY = 230;
  fillRoundRect(ctx, qrX - 16, qrY - 16, qrSize + 32, qrSize + 32, 30, "#FFFFFF", "#E6BE6A", 6);
  drawQrToCanvas(ctx, uniqueCode || "NBL-00000", qrX, qrY, qrSize);

  ctx.fillStyle = "#FAE19C";
  ctx.font = "900 54px Consolas, monospace";
  ctx.fillText(uniqueCode || "NBL-00000", 480, 845);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 36px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(customerName || "Pelanggan Setia", 480, 910);

  ctx.fillStyle = "#E5D2C5";
  ctx.font = "600 24px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Tunjukkan QR ini ke Kasir Nabila Cosmetic saat berbelanja", 480, 985);
  ctx.fillText(
    `Min. ${formatRupiah(settings?.minSpend || 85000)} = 1 Stempel · ${settings?.stampTarget || 10} Stempel = 1 Voucher Hadiah`,
    480,
    1030
  );

  return canvas.toDataURL("image/png");
}

// Modal Pembaca Panduan Lengkap di dalam Aplikasi (100% Web PWA Sesuai PRD v3.1)
export function openGuideReaderModal(settings = {}) {
  const modalRoot = document.getElementById("modal-root");
  if (!modalRoot) return;
  clearNode(modalRoot);

  const close = () => clearNode(modalRoot);

  const sections = [
    {
      title: "1. Sistem QR Unik Pelanggan (NBL-XXXXX) vs Poster QR Toko",
      points: [
        "QR Pelanggan (NBL-XXXXX): Digenerate otomatis secara kriptografis saat pelanggan pertama kali login Google & daftar di web. Dikunci di koleksi /codes/{NBL-XXXXX} sehingga 100% unik dan mustahil kembar.",
        "Poster QR Meja Kasir: Berisi alamat link web toko (misal https://member-nabilacosmetic.netlify.app). Dipindai oleh kamera HP pelanggan agar langsung masuk ke web kartu member tanpa perlu instal aplikasi apa pun."
      ]
    },
    {
      title: "2. Cara Online-kan Aplikasi 100% Web PWA Tanpa APK (PRD Langkah 9)",
      points: [
        "Ekspor ZIP Proyek dari menu Settings / Export di Google AI Studio, lalu ekstrak (Unzip) di komputer/Mac Anda.",
        "Buka https://app.netlify.com/drop, lalu seret HANYA folder 'public/' ke halaman tersebut (tunggu 10 detik hingga aktif).",
        "Semua peran (Pelanggan, Kasir, Admin Toko, dan Super Admin) cukup membuka 1 link web yang sama lewat browser HP/tablet/laptop (Chrome/Safari)!",
        "Untuk uji coba lokal di Mac tanpa internet publik: jalankan 'cd public && python3 -m http.server 8000' di Terminal lalu buka http://localhost:8000."
      ]
    },
    {
      title: "3. Wajib: Daftarkan Domain Web Baru di Firebase Authorized Domains (PRD Langkah 4)",
      points: [
        "Buka https://console.firebase.google.com/ -> pilih proyek nabila-cosmetic-loyalty.",
        "Masuk ke menu Build > Authentication > tab Settings > Authorized domains.",
        "Klik Add domain, masukkan domain Netlify/web toko Anda (tanpa https://), lalu klik Add agar Login Google berjalan lancar di semua perangkat."
      ]
    },
    {
      title: "4. Cara Kasir Membuka Mode Kasir di Browser HP/Tablet + Pasang Pintasan PWA",
      points: [
        "Kasir cukup membuka alamat web toko di Google Chrome (Android) atau Safari (iPhone/iPad) dan login dengan email @gmail.com kasir yang telah didaftarkan Admin.",
        "Ketuk tombol 'Pasang di HP' di pojok kanan atas untuk menambahkan ikon Nabila Loyalty ke layar utama HP/tablet kasir (terbuka layar penuh seperti aplikasi asli tanpa APK)."
      ]
    },
    {
      title: "5. Pembagian Kewenangan & Cadangan CSV Mingguan",
      points: [
        "Super Admin Utama (mymacbookalhakim@gmail.com & mylaptopalhakim@gmail.com): Akses penuh, satu-satunya yang bisa menambah Admin baru, mengubah Minimal Belanja (settings/main), dan menghapus pelanggan.",
        "Admin Toko (role: admin): Bisa menambah/menonaktifkan Kasir (@gmail.com), mengelola hadiah, melihat analitik & unduh CSV. Tidak bisa mengubah minimal belanja dan tidak bisa menghapus pelanggan.",
        "Kasir Web (role: cashier): Scan QR pelanggan langsung dari browser (Kamera Live / Foto QR / Kode NBL-XXXXX), beri +1 stempel, batalkan stempel salah tekan (maks. 10 menit), dan tukar voucher hadiah.",
        "Wajib Setiap Minggu (PRD Langkah 9): Unduh Ekspor CSV Pelanggan & Log Transaksi dari Dasbor Admin sebagai cadangan data di komputer."
      ]
    }
  ];

  const backdrop = el(
    "div",
    {
      className: "modal-backdrop",
      role: "dialog",
      "aria-modal": "true",
      onClick: (ev) => {
        if (ev.target === backdrop) close();
      }
    },
    [
      el("div", {
        className: "bento-card",
        style: {
          width: "100%",
          maxWidth: "740px",
          maxHeight: "88vh",
          overflowY: "auto",
          background: "var(--surface-solid)",
          border: "2px solid var(--accent-gold)",
          padding: "var(--space-5)"
        }
      }, [
        el("div", {
          style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-3)", marginBottom: "var(--space-3)" }
        }, [
          el("h2", {
            className: "section-title",
            style: { margin: "0", color: "var(--accent-gold-light)" },
            textContent: "Buku Panduan Web PWA Nabila Cosmetic (PRD v3.1)"
          }),
          el("button", {
            type: "button",
            className: "btn-ghost",
            icon: "x",
            iconSize: 16,
            textContent: "Tutup",
            onClick: close
          })
        ]),
        el("div", {
          style: { display: "flex", flexWrap: "wrap", gap: "var(--space-2)", marginBottom: "var(--space-4)" }
        }, [
          el("button", {
            type: "button",
            className: "btn-primary-gold",
            style: { width: "auto" },
            icon: "file-text",
            textContent: "Unduh File HTML (Siap Cetak PDF)",
            onClick: () => {
              const html = buildGuidePrintableHtml(settings);
              downloadTextFile("Panduan-Lengkap-Nabila-Cosmetic.html", html, "text/html;charset=utf-8;");
              showToast("File Panduan HTML (Siap Cetak PDF) berhasil diunduh.");
            }
          }),
          el("button", {
            type: "button",
            className: "btn-secondary",
            style: { width: "auto" },
            icon: "download",
            textContent: "Unduh File Markdown (.md)",
            onClick: () => {
              downloadTextFile("PANDUAN-LENGKAP-NABILA-COSMETIC.md", GUIDE_MARKDOWN_CONTENT, "text/markdown;charset=utf-8;");
              showToast("File Panduan Markdown (.md) berhasil diunduh.");
            }
          })
        ]),
        el("div", { style: { display: "flex", flexDirection: "column", gap: "var(--space-3)" } },
          sections.map((sec) =>
            el("div", {
              className: "bento-card",
              style: { padding: "var(--space-4) var(--space-4)", background: "var(--bg-elevated)" }
            }, [
              el("div", {
                style: { fontWeight: "var(--fw-bold)", color: "var(--accent-gold-light)", marginBottom: "var(--space-2)", fontSize: "var(--fs-md)" },
                textContent: sec.title
              }),
              el("ul", { style: { margin: "0", paddingLeft: "var(--space-5)", fontSize: "var(--fs-sm)", color: "var(--text-primary)" } },
                sec.points.map((pt) => el("li", { style: { marginBottom: "var(--space-1)" }, textContent: pt }))
              )
            ])
          )
        )
      ])
    ]
  );

  modalRoot.appendChild(backdrop);
}
