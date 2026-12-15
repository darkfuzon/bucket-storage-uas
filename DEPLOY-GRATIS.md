# Deploy gratis (Render) — UAS Bucket Storage

Platform yang disarankan: **Render** (paket **Free**, tanpa kartu kredit untuk web service Node.js). URL publik bentuknya `https://nama-app.onrender.com` — ini yang Anda kirim ke dosen.

**Catatan penting:** di paket gratis, layanan **tidur** jika 15 menit tidak ada pengunjung (bangun lagi ~1 menit). File upload **hilang** saat redeploy/restart; oleh karena itu build command memanggil `npm run seed` agar 5 bucket + file contoh selalu ada setelah deploy.

---

## A. Siapkan GitHub (sekali saja)

1. Buat akun di https://github.com jika belum punya.
2. Buat repository baru (misalnya `bucket-storage-uas`), **kosong** atau tanpa README.
3. Di folder proyek (`bucket-storage`), jalankan di terminal:

```bash
git init
git add .
git commit -m "UAS Cloud Computing: Bucket Storage"
git branch -M main
git remote add origin https://github.com/USERNAME/REPO.git
git push -u origin main
```

Ganti `USERNAME` dan `REPO` dengan milik Anda. Jangan push folder `node_modules` (sudah ada di `.gitignore`). Folder `storage/` boleh tidak di-push — akan dibuat lagi saat `npm run seed` di server.

---

## B. Deploy di Render

1. Daftar / login: https://dashboard.render.com
2. **Account Settings** → hubungkan akun **GitHub** (Git Deployment Credentials).
3. Klik **New +** → **Web Service**.
4. Pilih repository `bucket-storage-uas` → **Connect**.
5. Isi form:

| Field | Nilai |
|-------|--------|
| **Name** | `bucket-storage-uas` (bebas) |
| **Region** | Singapore (terdekat ke Indonesia) |
| **Branch** | `main` |
| **Root Directory** | kosong (jika repo hanya berisi app ini) |
| **Runtime** | Node |
| **Build Command** | `npm install && npm run seed` |
| **Start Command** | `npm start` |
| **Instance Type** | **Free** |

6. Klik **Create Web Service**. Tunggu build hijau (beberapa menit).
7. Buka URL di bagian atas dashboard (mis. `https://bucket-storage-uas.onrender.com`).

**Opsi cepat:** jika Render menawarkan **Blueprint** dari `render.yaml` di repo, Anda bisa **New +** → **Blueprint** dan pilih repo yang sama.

---

## C. Cek sebelum kirim ke dosen

1. Buka URL dari HP atau laptop lain (bukan hanya localhost).
2. Pastikan **5 bucket** muncul di sidebar.
3. Masuk satu folder, lihat file contoh.
4. **Unggah** satu file PDF baru.
5. **Cari** kata kunci (mis. `nilai` atau `rps`).

Endpoint kesehatan: `https://URL-ANDA.onrender.com/api/health` harus mengembalikan `{"ok":true}`.

---

## D. Alternatif gratis lain

| Platform | Cocok? | Catatan |
|----------|--------|---------|
| **Render** | Ya | Paling mudah untuk Node + upload file sementara |
| **Railway** | Sebagian | Kuota gratis terbatas per bulan |
| **Fly.io** | Ya | Perlu CLI; sedikit lebih teknis |
| **Vercel** | Kurang | Serverless; penyimpanan file persisten sulit |
| **Netlify** | Kurang | Sama seperti Vercel untuk upload |

Untuk UAS dengan upload file, tetap gunakan **Render** atau VPS.

---

## E. Troubleshooting

- **Halaman loading lama:** layanan free sedang "bangun" — tunggu ~1 menit, refresh.
- **Bucket kosong setelah deploy:** pastikan Build Command ada `&& npm run seed`.
- **Build gagal:** pastikan `package.json` ada script `start` dan `seed`.
- **Upload hilang setelah beberapa hari:** normal di free tier setelah restart; seed ulang dengan **Manual Deploy** → **Clear build cache & deploy** (akan menjalankan build + seed lagi).
