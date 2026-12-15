const state = {
  buckets: [],
  activeBucket: null,
  currentPath: "",
  searchTimeout: null,
};

const $ = (id) => document.getElementById(id);

const icons = {
  bucket: `<svg class="bucket-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M4 7h16v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z"/><path d="M4 7l2-4h12l2 4"/></svg>`,
  folder: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M3 7v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2Z"/></svg>`,
  file: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/></svg>`,
};

async function api(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Permintaan gagal");
  return data;
}

function toast(message, isError = false) {
  const el = document.createElement("div");
  el.className = `toast${isError ? " error" : ""}`;
  el.textContent = message;
  $("toastContainer").appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function escapeHtml(text) {
  const d = document.createElement("div");
  d.textContent = text;
  return d.innerHTML;
}

function fileExt(name) {
  const m = name.match(/\.([^.]+)$/);
  return m ? m[1].toUpperCase() : "";
}

async function refreshSummary() {
  const summary = await api("/api/summary");
  $("summaryFooter").textContent = `Total terpakai: ${summary.totalSizeLabel}`;
  const short = $("summaryFooterShort");
  if (short) {
    short.textContent = `${summary.bucketCount} bucket`;
  }
  const bar = $("storageBarFill");
  if (bar) {
    const pct = Math.min(100, 12 + summary.bucketCount * 14 + summary.totalSize / 50000);
    bar.style.width = `${pct}%`;
  }
}

function renderBucketList() {
  const list = $("bucketList");
  list.innerHTML = "";
  for (const b of state.buckets) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `bucket-item${state.activeBucket === b.name ? " active" : ""}`;
    btn.innerHTML = `
      <span class="bucket-item-label">${icons.bucket}<span>${escapeHtml(b.name)}</span></span>
      <span class="bucket-count">${b.fileCount}</span>`;
    btn.addEventListener("click", () => selectBucket(b.name));
    li.appendChild(btn);
    list.appendChild(li);
  }
}

async function loadBuckets() {
  const data = await api("/api/buckets");
  state.buckets = data.buckets;
  renderBucketList();
  await refreshSummary();
}

function updateDropzoneLabel() {
  const base = state.activeBucket ? `${state.activeBucket}/` : "";
  const sub = state.currentPath ? `${state.currentPath}/` : "";
  $("dropzonePath").textContent = base + sub;
}

function renderBreadcrumbs() {
  const nav = $("breadcrumbs");
  nav.innerHTML = "";
  const parts = state.currentPath ? state.currentPath.split("/").filter(Boolean) : [];

  const rootBtn = document.createElement("button");
  rootBtn.type = "button";
  rootBtn.className = "breadcrumb-link";
  rootBtn.textContent = "Akar bucket";
  rootBtn.addEventListener("click", () => {
    state.currentPath = "";
    loadContents();
  });
  nav.appendChild(rootBtn);

  let built = "";
  for (const part of parts) {
    const sep = document.createElement("span");
    sep.className = "breadcrumb-sep";
    sep.textContent = "/";
    nav.appendChild(sep);

    built = built ? `${built}/${part}` : part;
    const pathSnapshot = built;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "breadcrumb-link";
    btn.textContent = part;
    btn.addEventListener("click", () => {
      state.currentPath = pathSnapshot;
      loadContents();
    });
    nav.appendChild(btn);
  }
}

async function loadContents() {
  if (!state.activeBucket) return;
  $("searchResults").classList.add("hidden");
  $("searchResults").innerHTML = "";
  $("searchInput").value = "";

  updateDropzoneLabel();
  renderBreadcrumbs();

  const q = new URLSearchParams({ path: state.currentPath });
  const data = await api(`/api/buckets/${encodeURIComponent(state.activeBucket)}/contents?${q}`);

  const empty = $("fileEmpty");
  const wrap = $("fileTableWrap");
  const countEl = $("fileCount");
  const body = $("fileTableBody");
  body.innerHTML = "";

  if (!data.items.length) {
    empty.classList.remove("hidden");
    wrap.classList.add("hidden");
    countEl.classList.add("hidden");
    return;
  }

  empty.classList.add("hidden");
  wrap.classList.remove("hidden");
  countEl.textContent = `${data.items.length} item`;
  countEl.classList.remove("hidden");

  for (const item of data.items) {
    const tr = document.createElement("tr");
    tr.className = `file-row ${item.type}`;

    const nameTd = document.createElement("td");
    const cell = document.createElement("div");
    cell.className = "file-name-cell";
    const iconWrap = document.createElement("span");
    iconWrap.className = "file-type-icon";
    iconWrap.innerHTML = item.type === "folder" ? icons.folder : icons.file;
    cell.appendChild(iconWrap);

    if (item.type === "folder") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "file-name-btn";
      btn.textContent = item.name;
      btn.addEventListener("click", () => {
        state.currentPath = state.currentPath
          ? `${state.currentPath}/${item.name}`
          : item.name;
        loadContents();
      });
      cell.appendChild(btn);
    } else {
      const link = document.createElement("a");
      link.href = `/api/buckets/${encodeURIComponent(state.activeBucket)}/download?path=${encodeURIComponent(
        state.currentPath ? `${state.currentPath}/${item.name}` : item.name
      )}`;
      link.textContent = item.name;
      const ext = fileExt(item.name);
      if (ext) {
        const badge = document.createElement("span");
        badge.className = "file-ext";
        badge.textContent = ext;
        link.appendChild(document.createTextNode(" "));
        link.appendChild(badge);
      }
      cell.appendChild(link);
    }
    nameTd.appendChild(cell);

    const sizeTd = document.createElement("td");
    sizeTd.textContent = item.type === "file" ? item.sizeLabel : "—";

    const modTd = document.createElement("td");
    modTd.textContent = formatDate(item.modified);

    const actTd = document.createElement("td");
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn-ghost";
    del.textContent = "Hapus";
    del.addEventListener("click", async () => {
      const rel = state.currentPath ? `${state.currentPath}/${item.name}` : item.name;
      if (!confirm(`Hapus "${item.name}"?`)) return;
      try {
        await api(
          `/api/buckets/${encodeURIComponent(state.activeBucket)}/items?path=${encodeURIComponent(rel)}`,
          { method: "DELETE" }
        );
        toast("Item dihapus");
        await loadBuckets();
        await loadContents();
      } catch (e) {
        toast(e.message, true);
      }
    });
    actTd.appendChild(del);

    tr.appendChild(nameTd);
    tr.appendChild(sizeTd);
    tr.appendChild(modTd);
    tr.appendChild(actTd);
    body.appendChild(tr);
  }
}

function selectBucket(name) {
  state.activeBucket = name;
  state.currentPath = "";
  $("emptyApp").classList.add("hidden");
  $("bucketView").classList.remove("hidden");
  $("activeBucketName").textContent = name;
  renderBucketList();
  loadContents();
}

async function runSearch(query) {
  if (!query.trim()) {
    $("searchResults").classList.add("hidden");
    $("fileArea").classList.remove("hidden");
    return;
  }
  const data = await api(`/api/search?q=${encodeURIComponent(query)}`);
  const box = $("searchResults");
  box.classList.remove("hidden");
  $("fileArea").classList.add("hidden");

  if (!data.results.length) {
    box.innerHTML = `<h3>Tidak ada hasil untuk "${escapeHtml(query)}"</h3><p class="search-hit-meta">Coba kata kunci lain atau periksa ejaan nama file.</p>`;
    return;
  }

  box.innerHTML = `<h3>${data.results.length} file ditemukan</h3>`;
  for (const hit of data.results) {
    const row = document.createElement("div");
    row.className = "search-hit";
    const dl = `/api/buckets/${encodeURIComponent(hit.bucket)}/download?path=${encodeURIComponent(hit.path)}`;
    row.innerHTML = `
      <div>
        <strong>${escapeHtml(hit.name)}</strong>
        <div class="search-hit-meta">${escapeHtml(hit.bucket)} / ${escapeHtml(hit.path)} · ${escapeHtml(hit.sizeLabel)}</div>
      </div>
      <a class="btn btn-secondary" href="${dl}">Unduh</a>
    `;
    box.appendChild(row);
  }
}

async function uploadFiles(files) {
  if (!state.activeBucket || !files.length) return;
  const pathQ = state.currentPath ? `?path=${encodeURIComponent(state.currentPath)}` : "";
  let ok = 0;
  for (const file of files) {
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch(
        `/api/buckets/${encodeURIComponent(state.activeBucket)}/upload${pathQ}`,
        { method: "POST", body: fd }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      ok++;
    } catch (e) {
      toast(`${file.name}: ${e.message}`, true);
    }
  }
  if (ok) {
    toast(`${ok} file berhasil diunggah`);
    await loadBuckets();
    await loadContents();
  }
}

function setupDropzone() {
  const zone = $("dropzone");
  zone.addEventListener("click", (e) => {
    if (e.target.closest("a")) return;
    $("fileInput").click();
  });
  zone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      $("fileInput").click();
    }
  });
  ["dragenter", "dragover"].forEach((ev) => {
    zone.addEventListener(ev, (e) => {
      e.preventDefault();
      zone.classList.add("drag-over");
    });
  });
  ["dragleave", "drop"].forEach((ev) => {
    zone.addEventListener(ev, (e) => {
      e.preventDefault();
      zone.classList.remove("drag-over");
    });
  });
  zone.addEventListener("drop", (e) => {
    const files = [...e.dataTransfer.files];
    uploadFiles(files);
  });
}

async function createBucketPrompt(defaultName = "bucket-baru") {
  const name = prompt("Nama bucket baru:", defaultName);
  if (!name) return;
  try {
    await api("/api/buckets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    toast("Bucket dibuat");
    await loadBuckets();
    selectBucket(name.trim());
  } catch (e) {
    toast(e.message, true);
  }
}

$("btnCreateBucket").addEventListener("click", () => createBucketPrompt());
const emptyBtn = $("btnCreateBucketEmpty");
if (emptyBtn) emptyBtn.addEventListener("click", () => createBucketPrompt("bucket-akademik"));

$("btnDeleteBucket").addEventListener("click", async () => {
  if (!state.activeBucket) return;
  if (!confirm(`Hapus bucket "${state.activeBucket}" beserta seluruh isinya?`)) return;
  try {
    await api(`/api/buckets/${encodeURIComponent(state.activeBucket)}`, { method: "DELETE" });
    toast("Bucket dihapus");
    state.activeBucket = null;
    $("bucketView").classList.add("hidden");
    $("emptyApp").classList.remove("hidden");
    await loadBuckets();
  } catch (e) {
    toast(e.message, true);
  }
});

$("btnNewFolder").addEventListener("click", async () => {
  const name = prompt("Nama folder baru:");
  if (!name) return;
  try {
    await api(`/api/buckets/${encodeURIComponent(state.activeBucket)}/folders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), path: state.currentPath }),
    });
    toast("Folder dibuat");
    await loadContents();
  } catch (e) {
    toast(e.message, true);
  }
});

$("btnUpload").addEventListener("click", () => $("fileInput").click());
$("fileInput").addEventListener("change", (e) => {
  uploadFiles([...e.target.files]);
  e.target.value = "";
});

$("searchInput").addEventListener("input", (e) => {
  clearTimeout(state.searchTimeout);
  const q = e.target.value;
  state.searchTimeout = setTimeout(() => runSearch(q), 300);
});

async function init() {
  setupDropzone();
  try {
    await loadBuckets();
    if (state.buckets.length) {
      selectBucket(state.buckets[0].name);
    }
  } catch (e) {
    toast(e.message, true);
  }
}

init();
