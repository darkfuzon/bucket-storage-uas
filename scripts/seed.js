/**
 * Mengisi data awal UAS: 5 bucket, struktur folder, min. 3 file per bucket.
 * Jalankan: npm run seed
 */
const fs = require("fs");
const path = require("path");

const STORAGE_ROOT = path.join(__dirname, "..", "storage");

const STRUCTURE = {
  "bucket-akademik": {
    folders: ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
    files: [
      { folder: "Data_Mahasiswa", name: "daftar_mahasiswa_2025.xlsx", type: "xlsx" },
      { folder: "Data_Nilai", name: "rekap_nilai_utss.pdf", type: "pdf" },
      { folder: "Kartu_Rencana_Studi", name: "krs_contoh.docx", type: "docx" },
      { folder: "Transkrip_Nilai", name: "foto_ijasah_sample.jpg", type: "jpg" },
    ],
  },
  "bucket-dosen": {
    folders: ["Data_Dosen", "RPS", "Materi_Pengajaran"],
    files: [
      { folder: "Data_Dosen", name: "profil_dosen.xlsx", type: "xlsx" },
      { folder: "RPS", name: "rps_cloud_computing.pdf", type: "pdf" },
      { folder: "Materi_Pengajaran", name: "slide_pekan_1.docx", type: "docx" },
    ],
  },
  "bucket-materi": {
    folders: ["Modul_Perkuliahan", "Tugas", "Referensi"],
    files: [
      { folder: "Modul_Perkuliahan", name: "modul_bucket_storage.pdf", type: "pdf" },
      { folder: "Tugas", name: "tugas_kelompok_1.docx", type: "docx" },
      { folder: "Referensi", name: "diagram_arsitektur.jpg", type: "jpg" },
    ],
  },
  "bucket-administrasi": {
    folders: ["Surat_Menyurat", "Keuangan", "SDM"],
    files: [
      { folder: "Surat_Menyurat", name: "surat_edaran_akademik.pdf", type: "pdf" },
      { folder: "Keuangan", name: "anggaran_semester.xlsx", type: "xlsx" },
      { folder: "SDM", name: "kontrak_honor.docx", type: "docx" },
    ],
  },
  "bucket-arsip": {
    folders: ["Arsip_Mahasiswa_Lulus", "Arsip_Kurikulum", "Arsip_Lama"],
    files: [
      { folder: "Arsip_Mahasiswa_Lulus", name: "transkrip_arsip_2020.pdf", type: "pdf" },
      { folder: "Arsip_Kurikulum", name: "kurikulum_2019.docx", type: "docx" },
      { folder: "Arsip_Lama", name: "foto_kegiatan_kampus.jpg", type: "jpg" },
    ],
  },
};

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function minimalPdf(title) {
  const text = `(%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R>>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1>>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R>>>>>>endobj\n4 0 obj<< /Length 44>>stream\nBT /F1 18 Tf 72 720 Td (${title}) Tj ET\nendstream endobj\n5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica>>endobj\nxref\n0 6\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000264 00000 n \n0000000379 00000 n \ntrailer<< /Size 6 /Root 1 0 R>>\nstartxref\n456\n%%EOF`;
  return Buffer.from(text);
}

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function zipLocalFile(name, data) {
  const nameBuf = Buffer.from(name, "utf8");
  const crc = crc32(data);
  const local = Buffer.alloc(30 + nameBuf.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0, 6);
  local.writeUInt16LE(0, 8);
  local.writeUInt16LE(0, 10);
  local.writeUInt16LE(0, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);
  nameBuf.copy(local, 30);

  const central = Buffer.alloc(46 + nameBuf.length);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0, 8);
  central.writeUInt16LE(0, 10);
  central.writeUInt16LE(0, 12);
  central.writeUInt16LE(0, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(nameBuf.length, 28);
  central.writeUInt16LE(0, 30);
  central.writeUInt16LE(0, 32);
  central.writeUInt16LE(0, 34);
  central.writeUInt16LE(0, 36);
  central.writeUInt32LE(0, 38);
  central.writeUInt32LE(0, 42);
  nameBuf.copy(central, 46);

  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(46 + nameBuf.length, 12);
  end.writeUInt32LE(30 + nameBuf.length + data.length, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([local, data, central, end]);
}

function minimalDocx(title) {
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body><w:p><w:r><w:t>${title}</w:t></w:r></w:p></w:body>
</w:document>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
  const parts = [
    ["[Content_Types].xml", Buffer.from(contentTypes)],
    ["_rels/.rels", Buffer.from(rels)],
    ["word/document.xml", Buffer.from(xml)],
  ];
  return buildZip(parts);
}

function minimalXlsx(title) {
  const sheet = `<?xml version="1.0" encoding="UTF-8"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>${title}</t></is></c></row></sheetData>
</worksheet>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheets><sheet name="Data" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;
  const rels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;
  const wbRels = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`;
  const parts = [
    ["[Content_Types].xml", Buffer.from(contentTypes)],
    ["_rels/.rels", Buffer.from(rels)],
    ["xl/workbook.xml", Buffer.from(workbook)],
    ["xl/_rels/workbook.xml.rels", Buffer.from(wbRels)],
    ["xl/worksheets/sheet1.xml", Buffer.from(sheet)],
  ];
  return buildZip(parts);
}

function buildZip(parts) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const [name, data] of parts) {
    const nameBuf = Buffer.from(name, "utf8");
    const crc = crc32(data);
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);
    chunks.push(local, data);

    const cen = Buffer.alloc(46 + nameBuf.length);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0, 8);
    cen.writeUInt16LE(0, 10);
    cen.writeUInt16LE(0, 12);
    cen.writeUInt16LE(0, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(data.length, 20);
    cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28);
    cen.writeUInt16LE(0, 30);
    cen.writeUInt16LE(0, 32);
    cen.writeUInt16LE(0, 34);
    cen.writeUInt16LE(0, 36);
    cen.writeUInt32LE(offset, 38);
    cen.writeUInt32LE(0, 42);
    nameBuf.copy(cen, 46);
    central.push(cen);
    offset += local.length + data.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(parts.length, 8);
  end.writeUInt16LE(parts.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...chunks, centralBuf, end]);
}

function minimalJpeg() {
  // JPEG 1x1 pixel putih
  return Buffer.from(
    "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcfHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==",
    "base64"
  );
}

function fileBuffer(type, title) {
  switch (type) {
    case "pdf":
      return minimalPdf(title);
    case "docx":
      return minimalDocx(title);
    case "xlsx":
      return minimalXlsx(title);
    case "jpg":
      return minimalJpeg();
    default:
      return Buffer.from(title);
  }
}

function seed() {
  console.log("Menyiapkan storage di:", STORAGE_ROOT);
  if (fs.existsSync(STORAGE_ROOT)) {
    fs.rmSync(STORAGE_ROOT, { recursive: true, force: true });
  }
  ensureDir(STORAGE_ROOT);

  for (const [bucket, spec] of Object.entries(STRUCTURE)) {
    const bucketDir = path.join(STORAGE_ROOT, bucket);
    ensureDir(bucketDir);
    for (const folder of spec.folders) {
      ensureDir(path.join(bucketDir, folder));
    }
    for (const file of spec.files) {
      const title = file.name.replace(/\.[^.]+$/, "");
      const buf = fileBuffer(file.type, title);
      const dest = path.join(bucketDir, file.folder, file.name);
      fs.writeFileSync(dest, buf);
    }
    console.log(`✓ ${bucket} (${spec.files.length} file)`);
  }
  console.log("\nSelesai. Jalankan: npm start");
}

seed();
