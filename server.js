const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");

const app = express();
const PORT = process.env.PORT || 3000;
const STORAGE_ROOT = path.join(__dirname, "storage");

const ALLOWED_EXT = new Set([".pdf", ".docx", ".xlsx", ".jpg", ".jpeg", ".png"]);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function safeSegment(name) {
  if (!name || typeof name !== "string") return null;
  const trimmed = name.trim();
  if (!trimmed || trimmed.includes("..") || /[\\/]/.test(trimmed)) return null;
  return trimmed;
}

function resolveBucketPath(bucket, relPath = "") {
  const b = safeSegment(bucket);
  if (!b) return null;
  const base = path.join(STORAGE_ROOT, b);
  const normalized = path.normalize(relPath).replace(/^(\\|\\.\\)+/, "");
  const full = path.join(base, normalized);
  if (!full.startsWith(base)) return null;
  return full;
}

function walkDir(dir, baseDir, list = []) {
  if (!fs.existsSync(dir)) return list;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(baseDir, full).split(path.sep).join("/");
    if (entry.isDirectory()) {
      walkDir(full, baseDir, list);
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      list.push({ path: rel, name: entry.name, size: stat.size });
    }
  }
  return list;
}

function bucketStats(bucketName) {
  const dir = path.join(STORAGE_ROOT, bucketName);
  if (!fs.existsSync(dir)) return { fileCount: 0, totalSize: 0 };
  const files = walkDir(dir, dir);
  const totalSize = files.reduce((s, f) => s + f.size, 0);
  return { fileCount: files.length, totalSize };
}

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1))} ${sizes[i]}`;
}

ensureDir(STORAGE_ROOT);

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const target = resolveBucketPath(req.params.bucket, req.query.path || "");
    if (!target) return cb(new Error("Path tidak valid"));
    ensureDir(target);
    cb(null, target);
  },
  filename(req, file, cb) {
    const original = Buffer.from(file.originalname, "latin1").toString("utf8");
    const base = path.basename(original);
    const ext = path.extname(base).toLowerCase();
    if (!ALLOWED_EXT.has(ext)) {
      return cb(new Error("Format file harus PDF, DOCX, XLSX, atau JPG"));
    }
    cb(null, base);
  },
});

const upload = multer({ storage, limits: { fileSize: 25 * 1024 * 1024 } });

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/summary", (_req, res) => {
  if (!fs.existsSync(STORAGE_ROOT)) {
    return res.json({ bucketCount: 0, totalSize: 0, totalSizeLabel: "0 B" });
  }
  const buckets = fs.readdirSync(STORAGE_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  let totalSize = 0;
  for (const b of buckets) {
    totalSize += bucketStats(b).totalSize;
  }
  res.json({
    bucketCount: buckets.length,
    totalSize,
    totalSizeLabel: formatBytes(totalSize),
  });
});

app.get("/api/buckets", (_req, res) => {
  ensureDir(STORAGE_ROOT);
  const names = fs.readdirSync(STORAGE_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));
  const buckets = names.map((name) => {
    const { fileCount, totalSize } = bucketStats(name);
    return { name, fileCount, totalSize, totalSizeLabel: formatBytes(totalSize) };
  });
  res.json({ buckets });
});

app.post("/api/buckets", (req, res) => {
  const name = safeSegment(req.body?.name);
  if (!name) return res.status(400).json({ error: "Nama bucket tidak valid" });
  const dir = path.join(STORAGE_ROOT, name);
  if (fs.existsSync(dir)) return res.status(409).json({ error: "Bucket sudah ada" });
  ensureDir(dir);
  res.status(201).json({ name });
});

app.delete("/api/buckets/:bucket", (req, res) => {
  const dir = resolveBucketPath(req.params.bucket, "");
  if (!dir || !fs.existsSync(dir)) return res.status(404).json({ error: "Bucket tidak ditemukan" });
  fs.rmSync(dir, { recursive: true, force: true });
  res.json({ ok: true });
});

app.get("/api/buckets/:bucket/contents", (req, res) => {
  const rel = (req.query.path || "").replace(/\\/g, "/");
  const dir = resolveBucketPath(req.params.bucket, rel);
  if (!dir || !fs.existsSync(dir)) return res.status(404).json({ error: "Folder tidak ditemukan" });
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const items = entries.map((e) => {
    const full = path.join(dir, e.name);
    const stat = fs.statSync(full);
    return {
      name: e.name,
      type: e.isDirectory() ? "folder" : "file",
      size: e.isFile() ? stat.size : 0,
      sizeLabel: e.isFile() ? formatBytes(stat.size) : "",
      modified: stat.mtime.toISOString(),
    };
  });
  items.sort((a, b) => {
    if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  res.json({ path: rel, items });
});

app.post("/api/buckets/:bucket/folders", (req, res) => {
  const parent = (req.body?.path || "").replace(/\\/g, "/");
  const folderName = safeSegment(req.body?.name);
  if (!folderName) return res.status(400).json({ error: "Nama folder tidak valid" });
  const dir = resolveBucketPath(req.params.bucket, path.join(parent, folderName).split(path.sep).join("/"));
  if (!dir) return res.status(400).json({ error: "Path tidak valid" });
  if (fs.existsSync(dir)) return res.status(409).json({ error: "Folder sudah ada" });
  ensureDir(dir);
  res.status(201).json({ name: folderName });
});

app.post("/api/buckets/:bucket/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Tidak ada file" });
  res.status(201).json({
    name: req.file.filename,
    size: req.file.size,
    sizeLabel: formatBytes(req.file.size),
  });
});

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Terjadi kesalahan" });
});

app.get("/api/buckets/:bucket/download", (req, res) => {
  const rel = (req.query.path || "").replace(/\\/g, "/");
  const filePath = resolveBucketPath(req.params.bucket, rel);
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return res.status(404).json({ error: "File tidak ditemukan" });
  }
  res.download(filePath);
});

app.delete("/api/buckets/:bucket/items", (req, res) => {
  const rel = (req.query.path || "").replace(/\\/g, "/");
  const target = resolveBucketPath(req.params.bucket, rel);
  if (!target || !fs.existsSync(target)) return res.status(404).json({ error: "Item tidak ditemukan" });
  const stat = fs.statSync(target);
  if (stat.isDirectory()) fs.rmSync(target, { recursive: true, force: true });
  else fs.unlinkSync(target);
  res.json({ ok: true });
});

app.get("/api/search", (req, res) => {
  const q = (req.query.q || "").trim().toLowerCase();
  if (!q) return res.json({ results: [] });
  ensureDir(STORAGE_ROOT);
  const results = [];
  const buckets = fs.readdirSync(STORAGE_ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory());
  for (const b of buckets) {
    const base = path.join(STORAGE_ROOT, b.name);
    const files = walkDir(base, base);
    for (const f of files) {
      if (f.name.toLowerCase().includes(q)) {
        results.push({
          bucket: b.name,
          path: f.path,
          name: f.name,
          size: f.size,
          sizeLabel: formatBytes(f.size),
        });
      }
    }
  }
  results.sort((a, b) => a.name.localeCompare(b.name));
  res.json({ query: q, results });
});

if (require.main === module) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Bucket Storage berjalan di port ${PORT}`);
  });
}

module.exports = app;
