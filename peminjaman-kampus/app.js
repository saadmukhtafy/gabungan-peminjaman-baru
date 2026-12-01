const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const icons = {
  Dashboard: "▦",
  "Data Barang": "▣",
  "Daftar Barang": "▣",
  "Kategori Barang": "◇",
  "Data Pengguna": "♙",
  "Data Peminjaman": "▤",
  "Pengajuan Peminjaman": "＋",
  "Persetujuan Peminjaman": "✓",
  Peminjaman: "＋",
  "Status Peminjaman": "◷",
  "Pengembalian Barang": "↩",
  "Riwayat Peminjaman": "◴",
  Laporan: "▥",
  "Profil Saya": "♙",
};
let db = { items: [], requests: [], returns: [], users: [] };
let currentUser = null, currentPage = "Dashboard";

async function api(action, body = null, method = "POST") {
  let options = { method, credentials: "same-origin" };
  let url = "api.php?action=" + encodeURIComponent(action);
  if (body instanceof FormData) options.body = body;
  else if (body && method !== "GET") {
    options.body = new FormData();
    Object.entries(body).forEach(([k, v]) => options.body.append(k, v ?? ""));
  }
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok || result.success === false) throw new Error(result.message || "Permintaan gagal.");
  return result;
}
async function refreshData() {
  const result = await api("state", null, "GET");
  currentUser = result.user;
  db = result.db;
  return result;
}
function save() { return true; }
function esc(v) {
  return String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
const isMine = (r) => (r.owner || r.user) === currentUser.name;
const todayISO = () => new Date().toLocaleDateString("en-CA");

/* ===== GAMBAR (placeholder + tempat memanggil foto) =====
   Taruh foto di folder images/ lalu isi path-nya di bawah.
   Jika file belum ada, otomatis tampil placeholder abu-abu. */
const PLACEHOLDER_IMG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250"><rect width="400" height="250" fill="#e5f1ec"/><g fill="none" stroke="#8fb5a8" stroke-width="8" stroke-linejoin="round"><rect x="150" y="80" width="100" height="80" rx="8"/><circle cx="178" cy="105" r="8"/><path d="M155 150l30-25 20 15 18-12 27 22"/></g><text x="200" y="195" font-family="sans-serif" font-size="16" fill="#7aa396" text-anchor="middle">Foto belum tersedia</text></svg>',
  );

const categoryImages = {
  Elektronik: "images/kategori/elektronik.jpg",
  Peralatan: "images/kategori/peralatan.jpg",
  Audio: "images/kategori/audio.jpg",
};
function categoryImage(name) {
  return (
    categoryImages[name] ||
    `images/kategori/${String(name).toLowerCase().replace(/\s+/g, "-")}.jpg`
  );
}

function itemImage(i) {
  const images = {
    "ELK-001": "images/barang/proyektor-epson.jpg",
    "ELK-002": "images/barang/hdmi.jpg",
    "ELK-003": "images/barang/speaker.jpg",
  };

  return images[String(i.code).trim().toUpperCase()] || PLACEHOLDER_IMG;
}

// function itemImage(i) {
//   return i.image || `images/barang/${String(i.code).toLowerCase()}.jpg`;
// }
function imgTag(src, alt) {
  return `<img class="visual-img" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" onerror="this.onerror=null;this.src=PLACEHOLDER_IMG">`;
}

/* ===== UTILITAS FILE PREVIEW (upload final dilakukan ke PHP) ===== */
const MAX_DOC_BYTES = 1.5 * 1024 * 1024;
function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error("Gagal membaca file."));
    r.readAsDataURL(file);
  });
}
function compressImage(file, max = 1200, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("File gambar tidak dapat dibaca."));
    };
    img.src = url;
  });
}
async function processUpload(file) {
  if (!file || !file.size) return null;
  if (file.type.startsWith("image/")) {
    return {
      name: file.name,
      type: "image/jpeg",
      data: await compressImage(file),
    };
  }
  if (file.size > MAX_DOC_BYTES)
    throw new Error(`"${file.name}" terlalu besar (maks 1,5 MB).`);
  return {
    name: file.name,
    type: file.type || "application/octet-stream",
    data: await readAsDataURL(file),
  };
}
function attachmentBlock(label, file, reqId, key) {
  if (!file || !file.data) return `<div class="form-field full"><label>${label}</label><div class="muted">Tidak ada file dilampirkan</div></div>`;
  const isImg = (file.type || "").startsWith("image/");
  return `<div class="form-field full"><label>${label}</label><div class="attachment">${isImg ? `<img class="attachment-img" src="${esc(file.data)}" alt="${esc(file.name)}">` : `<div class="attachment-icon">FILE</div>`}<div class="attachment-meta"><strong>${esc(file.name)}</strong><div><a class="text-link" href="${esc(file.data)}" target="_blank" rel="noopener">Buka / Unduh</a></div></div></div></div>`;
}
async function openAttachment(ref) {
  const [id, key] = ref.split(":");
  const file = db.requests.find((x) => x.id === Number(id))?.[key];
  if (file?.data) window.open(file.data, "_blank", "noopener");
}
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}
function fmtDate(v) {
  if (!v) return "-";
  return new Date(v + "T00:00:00").toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
function badge(status) {
  let c = "";
  if (["Disetujui", "Selesai", "Diterima"].includes(status)) c = "success";
  else if (["Menunggu Persetujuan", "Menunggu Pemeriksaan"].includes(status))
    c = "warning";
  else if (["Ditolak", "Perlu Tindak Lanjut"].includes(status)) c = "danger";
  else c = "info";
  return `<span class="badge ${c}">${status}</span>`;
}
function isAdmin() {
  return currentUser?.role === "admin";
}
async function login(user, pass) {
  try {
    const f = new FormData(); f.append("username", user); f.append("password", pass);
    const result = await api("login", f);
    await refreshData();
    $("#loginView").classList.add("hidden");
    $("#appView").classList.remove("hidden");
    setupShell(); navigate("Dashboard");
    return true;
  } catch (err) {
    $("#loginError").textContent = err.message || "Username atau password tidak sesuai.";
    return false;
  }
}
function setupShell() {
  let role = isAdmin() ? "Administrator" : "Pengguna";
  let initials = currentUser.name
    .split(" ")
    .map((x) => x[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  $("#sideName").textContent = currentUser.name;
  $("#sideRole").textContent = role;
  $("#sideAvatar").textContent = initials;
  $("#topName").textContent = currentUser.name;
  $("#topRole").textContent = role;
  $("#topAvatar").textContent = initials;
  $("#todayLabel").textContent = new Date().toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  let menus = isAdmin()
    ? [
        "Dashboard",
        "Data Barang",
        "Kategori Barang",
        "Data Pengguna",
        "Data Peminjaman",
        "Pengajuan Peminjaman",
        "Persetujuan Peminjaman",
        "Pengembalian Barang",
        "Riwayat Peminjaman",
        "Laporan",
        "Profil Saya",
      ]
    : [
        "Dashboard",
        "Daftar Barang",
        "Kategori Barang",
        "Peminjaman",
        "Pengajuan Peminjaman",
        "Status Peminjaman",
        "Pengembalian Barang",
        "Riwayat Peminjaman",
        "Profil Saya",
      ];
  $("#navigation").innerHTML = menus
    .map(
      (m) =>
        `<button class="nav-link ${m === currentPage ? "active" : ""}" data-page="${m}"><span class="nav-icon">${icons[m] || "•"}</span>${m}</button>`,
    )
    .join("");
}
function navigate(page) {
  if (page === "logout") {
    logout();
    return;
  }
  currentPage = page;
  $("#currentSection").textContent = page;
  setupShell();
  renderPage();
  $("#sidebar").classList.remove("open");
  $("#sidebarScrim").classList.remove("show");
}
async function logout() {
  try { await api("logout"); } catch (err) {}
  currentUser = null;
  $("#appView").classList.add("hidden");
  $("#loginView").classList.remove("hidden");
  $("#loginForm").reset();
  $("#loginError").textContent = "";
  toast("Anda telah keluar dari sistem.");
}
function pageHead(title, sub, actions = "") {
  return `<div class="page-heading"><div><div class="eyebrow dark">SISTEM INVENTARIS · ${isAdmin() ? "ADMIN" : "PENGGUNA"}</div><h1>${title}</h1><p>${sub}</p></div><div class="heading-actions">${actions}</div></div>`;
}
function stat(label, value, note, icon) {
  return `<div class="stat-card"><div class="stat-top"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-value">${value}</div><div class="stat-note">${note}</div></div>`;
}
function table(headers, rows) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows || `<tr><td colspan="${headers.length}" class="empty-state">Belum ada data.</td></tr>`}</tbody></table></div>`;
}
function requestRows(list, admin = false) {
  return list
    .map(
      (r) =>
        `<tr><td>#${r.id}</td><td><div class="item-cell"><span class="item-thumb">▣</span><div><strong>${esc(r.item)}</strong><small>${esc(r.user)}</small></div></div></td><td>${fmtDate(r.start)}</td><td>${fmtDate(r.end)}</td><td>${badge(r.status)}</td><td>${admin ? `<button class="text-link" data-view-request="${r.id}">Detail</button>` : `<button class="text-link" data-view-request="${r.id}">Lihat</button>`}</td></tr>`,
    )
    .join("");
}
function renderPage() {
  let p = $("#pageContent");
  switch (currentPage) {
    case "Dashboard":
      p.innerHTML = dashboard();
      break;
    case "Data Barang":
    case "Daftar Barang":
      p.innerHTML = itemsPage();
      break;
    case "Kategori Barang":
      p.innerHTML = categoriesPage();
      break;
    case "Data Pengguna":
      p.innerHTML = usersPage();
      break;
    case "Data Peminjaman":
    case "Riwayat Peminjaman":
      p.innerHTML = historyPage();
      break;
    case "Pengajuan Peminjaman":
    case "Persetujuan Peminjaman":
      p.innerHTML = approvalsPage();
      break;
    case "Peminjaman":
      p.innerHTML = borrowPage();
      break;
    case "Status Peminjaman":
      p.innerHTML = statusPage();
      break;
    case "Pengembalian Barang":
      p.innerHTML = returnPage();
      break;
    case "Laporan":
      p.innerHTML = reportsPage();
      break;
    case "Profil Saya":
      p.innerHTML = profilePage();
      break;
    default:
      p.innerHTML = dashboard();
  }
  bindDynamic();
}
function dashboard() {
  let mine = db.requests.filter((r) => isMine(r));
  let req = isAdmin() ? db.requests : mine;
  let active = req.filter((r) =>
    ["Disetujui", "Sedang Dipinjam", "Menunggu Pemeriksaan"].includes(r.status),
  ).length;
  let waiting = db.requests.filter(
    (r) => r.status === "Menunggu Persetujuan",
  ).length;
  let stats = isAdmin()
    ? [
        stat("Total Barang", db.items.length, "Jenis barang terdata", "▣"),
        stat("Total Pengguna", db.users.length, "Akun terdaftar", "♙"),
        stat("Pengajuan Menunggu", waiting, "Perlu ditinjau admin", "◷"),
        stat(
          "Sedang Dipinjam",
          db.requests.filter(
            (r) => r.status === "Sedang Dipinjam" || r.status === "Disetujui",
          ).length,
          "Transaksi aktif",
          "↗",
        ),
      ]
    : [
        stat("Total Pengajuan", mine.length, "Seluruh pengajuan Anda", "▤"),
        stat(
          "Menunggu Persetujuan",
          mine.filter((r) => r.status === "Menunggu Persetujuan").length,
          "Sedang ditinjau",
          "◷",
        ),
        stat("Sedang Dipinjam", active, "Barang dalam penggunaan", "▣"),
        stat(
          "Selesai",
          mine.filter((r) => r.status === "Selesai").length,
          "Pengembalian selesai",
          "✓",
        ),
      ];
  let rows = requestRows(req.slice().reverse().slice(0, 5), isAdmin());
  return `${pageHead(`Selamat datang, ${esc(currentUser.name.split(" ")[0])}!`, "Berikut ringkasan aktivitas sistem inventaris hari ini.")}<div class="stats-grid">${stats.join("")}</div><div class="content-grid"><section class="panel"><div class="panel-head"><div><h3>${isAdmin() ? "Aktivitas Peminjaman Terbaru" : "Peminjaman Saya"}</h3><p>${isAdmin() ? "Pantau permintaan peminjaman yang masuk" : "Pantau perkembangan pengajuan Anda"}</p></div><button class="text-link" data-page="${isAdmin() ? "Data Peminjaman" : "Riwayat Peminjaman"}">Lihat semua →</button></div>${table(["ID", "BARANG / PEMINJAM", "MULAI", "KEMBALI", "STATUS", "AKSI"], rows)}</section><section class="panel"><div class="panel-head"><div><h3>Akses Cepat</h3><p>${isAdmin() ? "Kelola data inventaris" : "Mulai aktivitas peminjaman"}</p></div></div><div class="quick-grid">${(isAdmin()
    ? [
        ["▣", "Data Barang", "Kelola inventaris"],
        ["✓", "Persetujuan", "Tinjau pengajuan"],
        ["▥", "Laporan", "Ringkasan transaksi"],
      ]
    : [
        ["▣", "Daftar Barang", "Cari barang"],
        ["＋", "Peminjaman", "Ajukan peminjaman"],
        ["↩", "Pengembalian", "Kembalikan barang"],
      ]
  )
    .map(
      (x) =>
        `<button class="quick-action" data-page="${x[1] === "Persetujuan" ? "Persetujuan Peminjaman" : x[1]}"><span>${x[0]}</span><strong>${x[1]}</strong><small>${x[2]}</small></button>`,
    )
    .join(
      "",
    )}</div><div class="panel-head" style="margin-top:24px"><div><h3>Informasi</h3><p>Pengingat penggunaan sistem</p></div></div><div class="activity-list"><div class="activity"><i class="activity-dot"></i><div><strong>Periksa status pengajuan secara berkala</strong><small>Persetujuan dilakukan oleh admin.</small></div></div><div class="activity"><i class="activity-dot"></i><div><strong>Kembalikan barang sesuai jadwal</strong><small>Unggah foto bukti pengembalian.</small></div></div></div></section></div>`;
}
function itemsPage() {
  let admin = isAdmin();
  return `${pageHead(admin ? "Data Barang" : "Daftar Barang", admin ? "Kelola data dan ketersediaan inventaris kampus." : "Temukan barang yang tersedia untuk dipinjam.", admin ? '<button class="btn btn-dark" data-action="add-item">＋ Tambah Barang</button>' : "")}<div class="toolbar"><input class="search-input" id="itemSearch" placeholder="Cari nama atau kode barang..."><select class="filter-select" id="itemCategory"><option value="">Semua kategori</option>${[...new Set(db.items.map((x) => x.category))].map((c) => `<option>${c}</option>`).join("")}</select><span class="spacer"></span><span class="muted">${db.items.length} barang</span></div><div class="item-grid" id="itemGrid">${itemCards(db.items, admin)}</div>`;
}
function itemCards(items, admin) {
  return (
    items
      .map(
        (i) =>
          `<article class="item-card"><div class="item-visual">${imgTag(itemImage(i), i.name)}<small>${i.available > 0 ? i.available + " tersedia" : "Stok habis"}</small></div><div class="item-info"><h3>${esc(i.name)}</h3><p>${esc(i.code)} · ${esc(i.category)}</p><div class="item-info-foot"><strong>${i.available} / ${i.stock} tersedia</strong>${admin ? `<button class="text-link" data-edit-item="${i.id}">Kelola</button>` : `<button class="btn btn-soft btn-sm" data-borrow-item="${i.id}" ${i.available === 0 ? "disabled" : ""}>Detail / Pinjam</button>`}</div></div></article>`,
      )
      .join("") || '<div class="empty-state">Barang tidak ditemukan.</div>'
  );
}
function categoriesPage() {
  let cats = [...new Set(db.items.map((i) => i.category))];
  return `${pageHead("Kategori Barang", "Jelajahi inventaris berdasarkan kelompok barang.")}<div class="item-grid">${cats.map((c) => `<button class="item-card category-card" data-category-pick="${c}" style="text-align:left;border:1px solid var(--line)"><div class="item-visual">${imgTag(categoryImage(c), "Kategori " + c)}</div><div class="item-info"><h3>${esc(c)}</h3><p>${db.items.filter((i) => i.category === c).length} jenis barang</p><div class="item-info-foot"><strong>Lihat barang</strong><span>→</span></div></div></button>`).join("")}</div>`;
}
function usersPage() {
  return `${pageHead("Data Pengguna", "Daftar akun yang menggunakan sistem inventaris.")}<section class="panel">${table(
    ["NAMA PENGGUNA", "USERNAME", "ROLE", "STATUS"],
    db.users.map((u) => [esc(u.name), esc(u.username), esc(u.role), badge("Aktif")])
      .map((x) => `<tr>${x.map((v) => `<td>${v}</td>`).join("")}</tr>`)
      .join(""),
  )}</section>`;
}
function approvalsPage() {
  let list = db.requests.filter((r) => (isAdmin() ? true : isMine(r)));
  if (currentPage === "Persetujuan Peminjaman")
    list = db.requests.filter((r) => r.status === "Menunggu Persetujuan");
  return `${pageHead(isAdmin() ? "Pengajuan Peminjaman" : "Pengajuan Peminjaman", "Periksa rincian permohonan peminjaman barang.")}<section class="panel"><div class="toolbar"><input class="search-input" id="requestSearch" placeholder="Cari nama atau barang..."><select class="filter-select" id="requestStatus"><option value="">Semua status</option>${["Menunggu Persetujuan", "Disetujui", "Ditolak", "Sedang Dipinjam", "Selesai"].map((s) => `<option>${s}</option>`).join("")}</select></div><div id="requestTable">${table(["ID", "BARANG / PEMINJAM", "MULAI", "BATAS KEMBALI", "STATUS", "AKSI"], requestRows(list, isAdmin()))}</div></section>`;
}
function borrowPage() {
  let available = db.items.filter((i) => i.available > 0);
  return `${pageHead("Peminjaman Barang", "Pilih barang dan lengkapi permohonan peminjaman.")}<section class="panel"><div class="panel-head"><div><h3>Pilih barang yang akan dipinjam</h3><p>Barang yang tersedia dapat diajukan melalui tombol di bawah.</p></div></div><div class="item-grid">${itemCards(available, false)}</div></section>`;
}
function statusPage() {
  let mine = db.requests.filter((r) => isMine(r));
  return `${pageHead("Status Peminjaman", "Pantau status permohonan dan barang yang sedang Anda pinjam.")}<section class="panel">${table(["ID", "BARANG", "TANGGAL MULAI", "BATAS KEMBALI", "STATUS", "DETAIL"], requestRows(mine, true))}</section>`;
}
function historyPage() {
  let list = isAdmin() ? db.requests : db.requests.filter((r) => isMine(r));
  return `${pageHead("Riwayat Peminjaman", "Catatan seluruh transaksi peminjaman barang.")}<section class="panel">${table(["ID", "BARANG / PEMINJAM", "MULAI", "BATAS KEMBALI", "STATUS", "AKSI"], requestRows(list, true))}</section>`;
}
function returnPage() {
  let list = db.requests.filter((r) =>
    isAdmin()
      ? [
          "Disetujui",
          "Sedang Dipinjam",
          "Menunggu Pemeriksaan",
          "Perlu Tindak Lanjut",
        ].includes(r.status)
      : isMine(r) &&
        [
          "Disetujui",
          "Sedang Dipinjam",
          "Menunggu Pemeriksaan",
          "Perlu Tindak Lanjut",
        ].includes(r.status),
  );
  return `${pageHead("Pengembalian Barang", isAdmin() ? "Periksa bukti dan kondisi barang yang dikembalikan." : "Ajukan pengembalian untuk barang yang telah selesai digunakan.")}<section class="panel">${table(["ID", "BARANG / PEMINJAM", "BATAS KEMBALI", "STATUS", "AKSI"], list.map((r) => `<tr><td>#${r.id}</td><td><strong>${r.item}</strong><br><small>${esc(r.user)}</small></td><td>${fmtDate(r.end)}</td><td>${badge(r.status)}</td><td>${isAdmin() ? r.status === "Menunggu Pemeriksaan" ? `<button class="text-link" data-check-return="${r.id}">Periksa</button>` : `<span class="muted">-</span>` : r.status === "Menunggu Pemeriksaan" ? `<span class="muted">Menunggu pemeriksaan</span>` : `<button class="text-link" data-return-request="${r.id}">Ajukan / Perbarui Pengembalian</button>`}</td></tr>`).join(""))}</section>${db.returns.length ? `<section class="panel"><div class="panel-head"><h3>Bukti Pengembalian</h3></div>${table(["ID", "PEMINJAM", "KONDISI", "CATATAN", "STATUS"], db.returns.map((r) => `<tr><td>#${r.requestId}</td><td>${esc(r.user)}</td><td>${r.condition}</td><td>${r.note || "-"}</td><td>${badge(r.status)}</td></tr>`).join(""))}</section>` : ""}`;
}
function reportsPage() {
  let done = db.requests.filter((r) => r.status === "Selesai").length;
  return `${pageHead("Laporan Peminjaman", "Ringkasan data transaksi inventaris kampus.", '<button class="btn btn-dark" data-action="print-report">Cetak Laporan</button>')}<div class="stats-grid">${stat("Total Transaksi", db.requests.length, "Seluruh pengajuan", "▤")}${stat("Disetujui", db.requests.filter((r) => ["Disetujui", "Sedang Dipinjam", "Selesai"].includes(r.status)).length, "Pengajuan diterima", "✓")}${stat("Ditolak", db.requests.filter((r) => r.status === "Ditolak").length, "Pengajuan ditolak", "×")}${stat("Selesai", done, "Pengembalian tuntas", "↩")}</div><section class="panel"><div class="panel-head"><h3>Rekap transaksi</h3></div>${table(["ID", "PEMINJAM", "BARANG", "TANGGAL", "STATUS"], db.requests.map((r) => `<tr><td>#${r.id}</td><td>${esc(r.user)}</td><td>${r.item}</td><td>${fmtDate(r.start)}</td><td>${badge(r.status)}</td></tr>`).join(""))}</section>`;
}
function profilePage() {
  return `${pageHead("Profil Saya", "Informasi akun yang sedang digunakan.")}<section class="panel"><div class="profile-card"><div class="avatar">${currentUser.name
    .split(" ")
    .map((x) => x[0])
    .join("")
    .slice(
      0,
      2,
    )}</div><div><h3>${esc(currentUser.name)}</h3><p>${currentUser.role === "admin" ? "Administrator" : "Pengguna"} · @${esc(currentUser.username)}</p></div></div><div class="form-grid"><div class="form-field"><label>Nama</label><input class="form-control" value="${esc(currentUser.name)}" disabled></div><div class="form-field"><label>Username</label><input class="form-control" value="${esc(currentUser.username)}" disabled></div><div class="form-field"><label>Hak Akses</label><input class="form-control" value="${currentUser.role === "admin" ? "Admin" : "Pengguna"}" disabled></div><div class="form-field"><label>Status Akun</label><input class="form-control" value="Aktif" disabled></div></div></section>`;
}
function modal(title, body) {
  $("#modalRoot").innerHTML =
    `<div class="modal-backdrop" data-close-modal><section class="modal"><div class="modal-head"><h2>${title}</h2><button class="modal-close" data-close-modal>×</button></div>${body}</section></div>`;
}
function addItemForm(item = null) {
  let edit = !!item;
  modal(
    edit ? "Edit Data Barang" : "Tambah Barang",
    `<form id="itemForm" class="form-grid"><input type="hidden" name="id" value="${item?.id || ""}"><div class="form-field full"><label>Nama Barang *</label><input class="form-control" name="name" required value="${item?.name || ""}" placeholder="Contoh: Proyektor Epson"></div><div class="form-field"><label>Kode Barang *</label><input class="form-control" name="code" required value="${item?.code || ""}" placeholder="ELK-004"></div><div class="form-field"><label>Kategori *</label><input class="form-control" name="category" required value="${item?.category || ""}" placeholder="Elektronik"></div><div class="form-field"><label>Jumlah Stok *</label><input class="form-control" name="stock" type="number" min="0" required value="${item?.stock ?? 1}"></div><div class="form-field"><label>Stok Tersedia *</label><input class="form-control" name="available" type="number" min="0" required value="${item?.available ?? 1}"></div><div class="form-field full"><label>Deskripsi</label><textarea class="form-control" name="description">${item?.description || ""}</textarea></div><div class="form-actions form-field full"><button type="button" class="btn btn-outline" data-close-modal>Batal</button><button class="btn btn-dark">Simpan</button></div></form>`,
  );
}
function borrowForm(itemId) {
  let options = db.items.filter((i) => i.available > 0);
  if (!options.length) {
    toast("Belum ada barang yang tersedia.");
    return;
  }
  let selected = options.find((i) => i.id === Number(itemId)) || options[0];
  modal(
    "Form Pengajuan Peminjaman",
    `<form id="borrowForm" class="form-grid">
      <div class="form-field full"><label for="bfName">Nama Peminjam *</label><input class="form-control" id="bfName" name="borrower" required value="${esc(currentUser.name)}" placeholder="Nama lengkap peminjam"></div>
      <div class="form-field full"><label for="bfItem">Barang *</label><select class="form-control" id="bfItem" name="itemId" required>${options
        .map(
          (i) =>
            `<option value="${i.id}" ${i.id === selected.id ? "selected" : ""}>${esc(i.name)} (${i.available} tersedia)</option>`,
        )
        .join("")}</select></div>
      <div class="form-field"><label for="bfStart">Tanggal Peminjaman *</label><input class="form-control" id="bfStart" name="start" type="date" required min="${todayISO()}" value="${todayISO()}"></div>
      <div class="form-field"><label for="bfEnd">Tanggal Pengembalian *</label><input class="form-control" id="bfEnd" name="end" type="date" required min="${todayISO()}"></div>
      <div class="form-field full"><label for="bfPurpose">Keperluan Peminjaman *</label><textarea class="form-control" id="bfPurpose" name="purpose" required placeholder="Jelaskan keperluan peminjaman..."></textarea></div>
      <div class="form-field"><label for="bfDoc">Surat Peminjaman</label><input class="form-control" id="bfDoc" type="file" name="doc" accept=".pdf,.doc,.docx,image/*" data-preview="docPreview"><div class="file-preview" id="docPreview"></div><div class="form-hint">PDF / gambar / Word, maks 1,5 MB. Dapat dilihat admin.</div></div>
      <div class="form-field"><label for="bfPhoto">Gambar Pendukung</label><input class="form-control" id="bfPhoto" type="file" name="photo" accept="image/*" data-preview="photoPreview"><div class="file-preview" id="photoPreview"></div><div class="form-hint">Foto bukti pendukung. Dapat dilihat admin.</div></div>
      <div class="form-actions form-field full"><button type="button" class="btn btn-outline" data-close-modal>Batal</button><button class="btn btn-dark" id="bfSubmit">Kirim Pengajuan</button></div>
    </form>`,
  );
}
function requestDetail(id) {
  let r = db.requests.find((x) => x.id === Number(id));
  if (!r) return;
  let admin = isAdmin();
  modal(
    "Detail Pengajuan",
    `<div class="profile-card"><div class="item-thumb">▣</div><div><h3>${r.item}</h3><p>Pengajuan #${r.id} · ${esc(r.user)}</p></div></div><div class="form-grid"><div class="form-field"><label>Tanggal Peminjaman</label><div>${fmtDate(r.start)}</div></div><div class="form-field"><label>Tanggal Pengembalian</label><div>${fmtDate(r.end)}</div></div><div class="form-field full"><label>Keperluan</label><div>${esc(r.purpose)}</div></div>${attachmentBlock("Surat Peminjaman", r.docFile, r.id, "docFile")}${attachmentBlock("Gambar Pendukung", r.photoFile, r.id, "photoFile")}<div class="form-field full"><label>Status</label>${badge(r.status)}</div></div>${admin && r.status === "Menunggu Persetujuan" ? `<div class="form-actions"><button class="btn btn-danger" data-reject="${r.id}">Tolak</button><button class="btn btn-dark" data-approve="${r.id}">Setujui Pengajuan</button></div>` : admin && r.status === "Disetujui" ? `<div class="form-actions"><button class="btn btn-dark" data-take="${r.id}">Barang sudah diambil</button></div>` : ""}`,
  );
}
function returnForm(id) {
  let r = db.requests.find((x) => x.id === Number(id));
  modal(
    "Form Pengembalian Barang",
    `<form id="returnForm" class="form-grid"><input type="hidden" name="requestId" value="${r.id}"><div class="form-field full"><label>Barang</label><input class="form-control" value="${r.item}" disabled></div><div class="form-field"><label>Kondisi Barang *</label><select class="form-control" name="condition" required><option value="">Pilih kondisi</option><option>Baik</option><option>Rusak ringan</option><option>Rusak berat</option></select></div><div class="form-field"><label>Foto Bukti Pengembalian</label><input class="form-control" type="file" name="photo" accept="image/*" required></div><div class="form-field full"><label>Lokasi Pengembalian *</label><input class="form-control" name="location" required placeholder="Contoh: Ruang Tata Usaha"></div><div class="form-field full"><label>Keterangan</label><textarea class="form-control" name="note" placeholder="Tambahkan keterangan..."></textarea></div><div class="form-actions form-field full"><button type="button" class="btn btn-outline" data-close-modal>Batal</button><button class="btn btn-dark">Kirim Bukti</button></div></form>`,
  );
}
function checkReturn(id) {
  let r = db.requests.find((x) => x.id === Number(id));
  let ret = db.returns.find((x) => x.requestId === r.id);
  if (!ret) {
    toast("Bukti pengembalian belum dikirim pengguna.");
    return;
  }
  modal(
    "Pemeriksaan Pengembalian",
    `<p><strong>${r.item}</strong> · ${esc(r.user)}</p><p>Kondisi dilaporkan: ${ret.condition}</p><p>Lokasi: ${ret.location}</p><p>Catatan: ${ret.note || "-"}</p>${ret.photo ? `<p><a class="text-link" href="${esc(ret.photo)}" target="_blank" rel="noopener">Lihat foto bukti</a></p>` : ""}<p>Status: ${badge(ret.status)}</p><div class="form-actions"><button class="btn btn-danger" data-return-reject="${r.id}">Perlu Tindak Lanjut</button><button class="btn btn-dark" data-return-accept="${r.id}">Konfirmasi Selesai</button></div>`,
  );
}
function bindDynamic() {
  let search = $("#itemSearch"),
    cat = $("#itemCategory");
  if (search) search.addEventListener("input", filterItems);
  if (cat) cat.addEventListener("change", filterItems);
  let rs = $("#requestSearch"),
    st = $("#requestStatus");
  if (rs) rs.addEventListener("input", filterRequests);
  if (st) st.addEventListener("change", filterRequests);
}
function filterItems() {
  let q = $("#itemSearch").value.toLowerCase(),
    c = $("#itemCategory").value;
  let list = db.items.filter(
    (i) =>
      (i.name + i.code).toLowerCase().includes(q) && (!c || i.category === c),
  );
  $("#itemGrid").innerHTML = itemCards(list, isAdmin());
}
function filterRequests() {
  let q = $("#requestSearch").value.toLowerCase(),
    s = $("#requestStatus").value;
  let list = db.requests.filter(
    (r) =>
      (isAdmin() || isMine(r)) &&
      (r.item + r.user).toLowerCase().includes(q) &&
      (!s || r.status === s),
  );
  $("#requestTable").innerHTML = table(
    ["ID", "BARANG / PEMINJAM", "MULAI", "BATAS KEMBALI", "STATUS", "AKSI"],
    requestRows(list, isAdmin()),
  );
}
async function submitBorrow(form) {
  const f = new FormData(form);
  if (f.get("end") < f.get("start")) return toast("Tanggal kembali harus setelah tanggal pinjam.");
  const btn = $("#bfSubmit"); btn.disabled = true; btn.textContent = "Mengirim...";
  try {
    await api("borrow", f);
    await refreshData();
    $("#modalRoot").innerHTML = ""; navigate("Status Peminjaman");
    toast("Pengajuan berhasil dikirim ke admin.");
  } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = "Kirim Pengajuan"; }
}
document.addEventListener("click", async (e) => {
  // Tampilkan form pendaftaran saat tombol "Daftar sekarang" diklik.
  if (e.target.closest("#openRegister")) {
    $("#modalRoot").innerHTML = `
      <div class="modal-backdrop" data-close-modal>
        <section class="modal" role="dialog" aria-modal="true" aria-labelledby="registerTitle">
          <div class="modal-head">
            <h2 id="registerTitle">Daftar Akun Mahasiswa</h2>
            <button type="button" class="modal-close" data-close-modal aria-label="Tutup">×</button>
          </div>
          <form id="registerForm" class="form-grid">
            <div class="form-field full">
              <label for="registerName">Nama Lengkap</label>
              <input class="form-control" id="registerName" name="name" type="text" placeholder="Masukkan nama lengkap" required maxlength="100">
            </div>
            <div class="form-field full">
              <label for="registerUsername">Username</label>
              <input class="form-control" id="registerUsername" name="username" type="text" placeholder="Buat username" required maxlength="50" autocomplete="username">
            </div>
            <div class="form-field full">
              <label for="registerPassword">Password</label>
              <input class="form-control" id="registerPassword" name="password" type="password" placeholder="Minimal 6 karakter" required minlength="6" autocomplete="new-password">
              <small class="form-hint">Password minimal 6 karakter.</small>
            </div>
            <div class="form-actions full">
              <button type="button" class="btn btn-outline" data-close-modal>Batal</button>
              <button type="submit" class="btn btn-primary" id="registerSubmit">Buat Akun</button>
            </div>
          </form>
        </section>
      </div>`;
    return;
  }
  let page = e.target.closest("[data-page]");
  if (page) {
    navigate(page.dataset.page);
    return;
  }
  let demo = e.target.closest("[data-demo]");
  if (demo) { toast("Silakan login dengan akun yang sudah dibuat di database."); return; }
  let act = e.target.closest("[data-action]");
  if (act?.dataset.action === "add-item") {
    addItemForm();
    return;
  }
  if (act?.dataset.action === "print-report") {
    window.print();
    return;
  }
  let edit = e.target.closest("[data-edit-item]");
  if (edit) {
    addItemForm(db.items.find((i) => i.id === Number(edit.dataset.editItem)));
    return;
  }
  let borrow = e.target.closest("[data-borrow-item]");
  if (borrow) {
    borrowForm(borrow.dataset.borrowItem);
    return;
  }
  let detail = e.target.closest("[data-view-request]");
  if (detail) {
    requestDetail(detail.dataset.viewRequest);
    return;
  }
  let approve = e.target.closest("[data-approve]");
  if (approve) {
    try { await api("request_action", {id: approve.dataset.approve, do: "approve"}); await refreshData(); $("#modalRoot").innerHTML = ""; renderPage(); toast("Pengajuan berhasil disetujui."); }
    catch(err) { toast(err.message); }
    return;
  }
  let take = e.target.closest("[data-take]");
  if (take) {
    try { await api("request_action", {id: take.dataset.take, do: "take"}); await refreshData(); $("#modalRoot").innerHTML = ""; renderPage(); toast("Barang dicatat sudah diambil."); }
    catch(err) { toast(err.message); }
    return;
  }
  let reject = e.target.closest("[data-reject]");
  if (reject) {
    try { await api("request_action", {id: reject.dataset.reject, do: "reject"}); await refreshData(); $("#modalRoot").innerHTML = ""; renderPage(); toast("Pengajuan ditolak."); }
    catch(err) { toast(err.message); }
    return;
  }
  let ret = e.target.closest("[data-return-request]");
  if (ret) {
    returnForm(ret.dataset.returnRequest);
    return;
  }
  let check = e.target.closest("[data-check-return]");
  if (check) {
    checkReturn(check.dataset.checkReturn);
    return;
  }
  let accept = e.target.closest("[data-return-accept]");
  if (accept) {
    try { await api("return_action", {id: accept.dataset.returnAccept, do: "accept"}); await refreshData(); $("#modalRoot").innerHTML = ""; renderPage(); toast("Pengembalian dikonfirmasi."); }
    catch(err) { toast(err.message); }
    return;
  }
  let rrej = e.target.closest("[data-return-reject]");
  if (rrej) {
    try { await api("return_action", {id: rrej.dataset.returnReject, do: "followup"}); await refreshData(); $("#modalRoot").innerHTML = ""; renderPage(); toast("Pengembalian perlu ditindaklanjuti."); }
    catch(err) { toast(err.message); }
    return;
  }
  let cp = e.target.closest("[data-category-pick]");
  if (cp) {
    navigate(isAdmin() ? "Data Barang" : "Daftar Barang");
    setTimeout(() => {
      if ($("#itemCategory")) {
        $("#itemCategory").value = cp.dataset.categoryPick;
        filterItems();
      }
    }, 0);
    return;
  }
  let opener = e.target.closest("[data-open-file]");
  if (opener) {
    openAttachment(opener.dataset.openFile);
    return;
  }
  // Tutup modal hanya saat tombol tutup atau area gelap (backdrop) diklik,
  // bukan saat klik di dalam kotak form.
  let closer = e.target.closest("[data-close-modal]");
  if (
    closer &&
    (!closer.classList.contains("modal-backdrop") || e.target === closer)
  ) {
    $("#modalRoot").innerHTML = "";
  }
});
document.addEventListener("change", (e) => {
  if (e.target.name === "start" && e.target.form?.id === "borrowForm") {
    const end = e.target.form.elements.end;
    end.min = e.target.value || todayISO();
    if (end.value && end.value < end.min) end.value = end.min;
  }
  if (e.target.type === "file" && e.target.dataset.preview) {
    const box = $("#" + e.target.dataset.preview);
    const f = e.target.files[0];
    box.innerHTML = "";
    if (f && f.type.startsWith("image/")) {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(f);
      box.appendChild(img);
    }
  }
});
document.addEventListener("submit", async (e) => {
  if (e.target.id === "loginForm") {
    e.preventDefault();
    await login($("#username").value.trim(), $("#password").value);
    return;
  }
  if (e.target.id === "itemForm") {
    e.preventDefault();
    const f = new FormData(e.target);
    try { await api("item_save", f); await refreshData(); $("#modalRoot").innerHTML = ""; renderPage(); toast("Data barang berhasil disimpan."); }
    catch(err) { toast(err.message); }
    return;
  }
  if (e.target.id === "borrowForm") { e.preventDefault(); await submitBorrow(e.target); return; }
  if (e.target.id === "returnForm") {
    e.preventDefault(); const f = new FormData(e.target);
    try { await api("return_submit", f); await refreshData(); $("#modalRoot").innerHTML = ""; navigate("Pengembalian Barang"); toast("Bukti pengembalian dikirim ke admin."); }
    catch(err) { toast(err.message); }
    return;
  }
  if (e.target.id === "registerForm") {
    e.preventDefault(); const form = e.target; const f = new FormData(form);
    const button = $("#registerSubmit");
    if (String(f.get("password") || "").length < 6) { toast("Password minimal 6 karakter."); return; }
    button.disabled = true; button.textContent = "Menyimpan...";
    try {
      await api("register", f);
      const username = f.get("username");
      $("#modalRoot").innerHTML = "";
      $("#username").value = username; $("#password").value = "";
      toast("Registrasi berhasil. Silakan login.");
    } catch(err) {
      toast(err.message); button.disabled = false; button.textContent = "Buat Akun";
    }
    return;
  }
});
$("#togglePassword").addEventListener("click", () => {
  $("#password").type =
    $("#password").type === "password" ? "text" : "password";
  $("#togglePassword").textContent =
    $("#password").type === "password" ? "Lihat" : "Tutup";
});
$("#menuToggle").addEventListener("click", () => {
  $("#sidebar").classList.add("open");
  $("#sidebarScrim").classList.add("show");
});
$("#closeSidebar").addEventListener("click", () => {
  $("#sidebar").classList.remove("open");
  $("#sidebarScrim").classList.remove("show");
});
$("#sidebarScrim").addEventListener("click", () => {
  $("#sidebar").classList.remove("open");
  $("#sidebarScrim").classList.remove("show");
});
(async function initApp() {
  try {
    await refreshData();
    $("#loginView").classList.add("hidden");
    $("#appView").classList.remove("hidden");
    setupShell(); navigate("Dashboard");
  } catch (err) {
    currentUser = null;
  }
})();
