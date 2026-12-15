# UAS Cloud Computing — Bucket Storage

Aplikasi web simulasi **bucket storage** untuk institusi pendidikan: mengelola bucket, folder, unggah file, pencarian, dan penghapusan bucket. Antarmuka mengikuti mockup soal UAS.

## Persyaratan soal yang dicakup

| Kriteria | Implementasi |
|----------|----------------|
| 5 bucket bernama khusus | `npm run seed` membuat `bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip` |
| Struktur folder | Folder per bucket sesuai contoh soal (lihat `scripts/seed.js`) |
| Upload file (min. 3/bucket, PDF/DOCX/XLSX/JPG) | File contoh dibuat saat seed; UI mendukung tombol **Unggah file** dan drag-and-drop |
| Pencarian nama file | Kolom **Cari nama...** (API `/api/search`) |
| Deploy publik | Lihat bagian Deploy di bawah |

## Menjalankan di komputer lokal

```bash
cd bucket-storage
npm install
npm run seed
npm start
```

Buka browser: **http://localhost:3000**

## Struktur proyek

```
bucket-storage/
├── server.js          # API + layanan file statis
├── public/            # UI (HTML, CSS, JS)
├── scripts/seed.js    # Data awal UAS
└── storage/           # Isi bucket (dibuat setelah seed)
```

## API ringkas

- `GET /api/buckets` — daftar bucket
- `POST /api/buckets` — buat bucket
- `DELETE /api/buckets/:nama`
- `GET /api/buckets/:nama/contents?path=` — isi folder
- `POST /api/buckets/:nama/folders` — folder baru
- `POST /api/buckets/:nama/upload` — unggah file (multipart)
- `GET /api/search?q=` — cari file di semua bucket

## Deploy (publik)

### Opsi A — Railway / Render (disarankan untuk Node.js)

1. Unggah folder proyek ke GitHub (tanpa `node_modules`; `storage/` bisa diisi ulang di server).
2. Buat layanan Web baru, pilih repo ini.
3. **Build command:** `npm install && npm run seed`
4. **Start command:** `npm start`
5. Set variabel `PORT` sesuai platform (biasanya otomatis).
6. Buka URL publik yang diberikan.

> Catatan: penyimpanan file di disk server bisa hilang jika instance di-reset. Untuk demo UAS, jalankan `seed` saat build/deploy; untuk produksi gunakan volume persisten atau object storage (S3, dll.).

### Opsi B — VPS (Google Compute, Alibaba ECS, dll.)

1. Salin proyek ke server (`/var/www/bucket-storage`).
2. Pasang Node.js 18+.
3. `npm install && npm run seed`
4. Jalankan dengan PM2: `pm2 start server.js --name bucket-storage`
5. Atur Nginx reverse proxy ke port 3000 dan aktifkan firewall/HTTPS.

### Opsi C — Vercel

Proyek ini memakai penyimpanan file di server; Vercel serverless **tidak cocok** untuk upload persisten kecuali Anda ubah backend ke layanan eksternal. Gunakan Railway/Render/VPS untuk demo lengkap.

## Demonstrasi untuk dosen

1. Tampilkan 5 bucket di sidebar dan total terpakai.
2. Buka `bucket-akademik` → masuk folder → tunjukkan file.
3. Unggah satu file PDF baru (drag atau tombol).
4. Cari kata kunci (mis. `nilai`, `rps`) di **Cari nama...**.
5. Tunjukkan URL deploy yang dapat diakses publik.

## Lisensi

Proyek akademik — bebas digunakan untuk keperluan UAS.
