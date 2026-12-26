// Komponen publik. Semua operasi database dan pemeriksaan peran ada di Python.
const $ = (s) => document.querySelector(s),
  main = $("main");
const send = (type, data = {}) =>
  parent.postMessage(
    { isStreamlitMessage: true, type: "streamlit:" + type, ...data },
    "*",
  );
let waiting,
  started = false;
function api(action, params = {}) {
  const uid = Date.now() + "-" + Math.random();
  return new Promise((resolve, reject) => {
    waiting = { uid, resolve, reject };
    send("setComponentValue", {
      value: { action, uid, ...params },
      dataType: "json",
    });
  });
}
window.addEventListener("message", (e) => {
  if (e.source !== parent || e.data.type !== "streamlit:render") return;
  const r = e.data.args.reply;
  if (waiting && waiting.uid === r.uid) {
    const w = waiting;
    waiting = null;
    if (r.error) w.reject(Error(r.error));
    else w.resolve(r.data);
  }
  if (!started) {
    started = true;
    run(async () => {
      await refresh();
      home();
    });
  }
});
new ResizeObserver(() =>
  send("setFrameHeight", {
    height: Math.ceil(document.body.getBoundingClientRect().height) + 24,
  }),
).observe(document.body);
send("componentReady", { apiVersion: 1 });
let locked = false;
let pendingClick;
async function run(fn) {
  if (locked) return;
  locked = true;
  const id = setTimeout(() => ($("#busy").hidden = false), 300);
  try {
    if ($(".alert")) $(".alert").textContent = "";
    await fn();
  } catch (e) {
    if ($(".alert")) $(".alert").textContent = e.message;
    else
      main.innerHTML =
        '<div class="wrap empty"><p>' +
        esc(e.message) +
        '</p><button class="btn space" data-do="retry">Coba lagi</button></div>';
  } finally {
    locked = false;
    clearTimeout(id);
    $("#busy").hidden = true;
    const queued = pendingClick;
    pendingClick = null;
    if (queued?.isConnected) queueMicrotask(() => queued.click());
  }
}
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const rp = (n) => "Rp" + n.toLocaleString("id-ID");
const uuid = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
Object.assign(paths, {
  user: "M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21v-2q0-6 8-6t8 6v2Z",
  search: "M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0M16 16l6 6",
  heart: "M12 21 3 12C-2 5 7 0 12 6 17 0 26 5 21 12Z",
  back: "M21 12H3m7-7-7 7 7 7",
});
const icon = (n, z = 21) =>
  `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
$(".login").innerHTML = icon("user", 23) + "Login";
const date = (d) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(d + "T00:00:00Z"));
const plus = (s, n) =>
  new Date(Date.parse(s) + 86400000 * n).toISOString().slice(0, 10);
const options = (list, v) =>
  list
    .map(
      ([k, t]) =>
        `<option value="${esc(k)}" ${v == k ? "selected" : ""}>${esc(t)}</option>`,
    )
    .join("");
const row = (key, value) =>
  `<div class="row sep"><span class="muted">${esc(key)}</span><b>${esc(value)}</b></div>`;
let hotels,
  regions,
  countries,
  active,
  hotel,
  receipt,
  today,
  token,
  lastPage = "home",
  star = "",
  order = "",
  term = "",
  favOnly = false;
let count = 12,
  jenis = "";
const search = { region: "", rooms: 1 };
const nights = () =>
  Math.round(
    (Date.parse(search.departure) - Date.parse(search.arrival)) / 86400000,
  );
const unit = (h) => ["Vila", "Resor"].includes(h.jenis);
const quantity = (h) => (unit(h) ? 1 : search.rooms);
const total = () => hotel.tarif * nights() * quantity(hotel);
const capacity = (h = { jenis }) =>
  unit(h) ? "1 unit" : search.rooms + " kamar";
let visitor = uuid();
try {
  const key = "balistay-visitor-id";
  const prev = localStorage.getItem(key);
  if (prev && /^[0-9a-f]{32}$/i.test(prev.replaceAll("-", ""))) visitor = prev;
  else localStorage.setItem(key, visitor);
} catch {
  /* Browser tanpa penyimpanan memakai identitas sesi. */
}
let favorites = new Set();
try {
  favorites = new Set(JSON.parse(localStorage.getItem("bali-fav") || "[]"));
} catch {}
async function refresh() {
  // Jika kedua tanggal diubah berurutan, gunakan hasil untuk rentang terakhir.
  let res;
  do {
    res = await api("catalog", { ...search, visitor });
  } while (
    search.arrival &&
    (res.arrival !== search.arrival || res.departure !== search.departure)
  );
  hotels = res.hotels;
  regions = [...new Set(hotels.map((x) => x.kabupaten))];
  countries = res.countries;
  today = res.today;
  search.arrival = res.arrival;
  search.departure = res.departure;
}
function page(key, html) {
  active = key;
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.toggle("active", b.dataset.do === key));
  main.innerHTML = html;
  try {
    window.frameElement?.scrollIntoView({ block: "start" });
  } catch {}
}
const photo = (i) => {
  const y = [0.448, 0.716, 0.989][Math.floor(i / 3)],
    x = [0.004, 0.5, 0.998][i % 3];
  return `<span class="photo"><i style="background-position:${100 * x}% ${100 * y}%"></i></span>`;
};
const photoID = (h) =>
  ({ 1: 0, 7: 1, 3: 2, 2: 3, 4: 8, 5: 4, 6: 6 })[h.id] ?? (h.id * 5 + 4) % 9;
const rating = (h) => Number(h.rating).toFixed(1).replace(".", ",");
let chosenRating = 0;
function voting(h) {
  chosenRating = h.my_vote || 0;
  return `<section class="vote" aria-label="Penilaian penginapan">
    <div class="row"><h3>Nilai penginapan ini</h3><span>Opsional</span></div>
    <p>Sudah pernah menginap di sini? Bagikan penilaianmu.</p>
    <div class="vote-line"><div class="vote-stars" role="group" aria-label="Pilih bintang">
    ${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-do="star:${n}" aria-label="${n} bintang" aria-pressed="${n === chosenRating}" class="${n <= chosenRating ? "filled" : ""}">★</button>`).join("")}
    </div><button class="btn" id="vote-send" data-do="vote" disabled>${h.my_vote ? "Perbarui rating" : "Kirim rating"}</button></div>
    <small id="note" role="status">${h.my_vote ? "Penilaianmu tersimpan · " + h.my_vote + " dari 5" : "Pilih 1–5 bintang"}</small>
    <div class="alert" role="alert"></div></section>`;
}
const locationText = (h) =>
  `<span class="place">${icon("map", 19)}${esc(h.kabupaten)}</span>`;
const price = (h) =>
  `<span class="price">${rp(h.tarif)}</span> <small>/ malam</small>`;
function roomStatus(h) {
  if (unit(h))
    return `<span class="room-status ${h.available ? "" : "empty-stock"}">${icon("hotel", 18)}${h.available ? "1 unit tersedia" : "Unit tidak tersedia"}</span>`;
  const left = h.available;
  const state = left === 0 ? "empty-stock" : left <= 5 ? "limited" : "";
  const text =
    left === 0
      ? "Kamar habis"
      : "Tersisa " + left + " dari " + h.jumlah_kamar + " kamar";
  return `<span class="room-status ${state}" title="Ketersediaan terendah selama tanggal menginap">${icon("bed", 19)}${text}</span>`;
}
function typeFilter() {
  const types = [...new Set(hotels.map((h) => h.jenis))];
  const priority = ["Hotel", "Vila", "Wisma", "Pondok", "Resor"];
  types.sort((a, b) => priority.indexOf(a) - priority.indexOf(b));
  return `<div class="kinds" role="group" aria-label="Jenis penginapan">
    ${["", ...types].map((t, i) => `<button type="button" data-do="kind" data-kind="${esc(t)}" aria-pressed="${jenis === t}">${i ? "" : icon("overview", 16)}${esc(t || "Semua jenis")}</button>`).join("")}
  </div>`;
}
function showFeatured() {
  const list = hotels.filter(
    (h) =>
      (!jenis || h.jenis === jenis) &&
      (search.rooms === 1 || h.available >= search.rooms) &&
      (!search.region || h.kabupaten === search.region),
  );
  const picks = [1, 7, 3]
    .map((id) => list.find((h) => h.id === id))
    .filter(Boolean);
  const selected = [...new Set([...picks, ...list])].slice(0, 3);
  $("#featured").innerHTML = selected.length
    ? selected.map(card).join("")
    : '<p class="muted no-match">Jenis penginapan ini belum ada di wilayah pilihanmu. Coba ubah lokasi atau jenis penginapan.</p>';
}
function card(h) {
  const saved = favorites.has(h.id);
  return `<article class="card"><button class="open" data-do="detail:${h.id}">${photo(photoID(h))}
 <span class="caption"><span class="row"><span class="name">${esc(h.nama)}</span><span class="stars">${icon("star", 19)}${rating(h)}</span></span>
 <span class="card-meta">${locationText(h)}<span>·</span>${esc(h.jenis)} · Bintang ${h.star}</span>
 <span class="card-rate">${price(h)}</span>${roomStatus(h)}</span></button>
 <button class="save ${saved ? "liked" : ""}" aria-label="Favorit ${esc(h.nama)}" aria-pressed="${saved}" data-do="fav:${h.id}">${icon("heart", 23)}</button></article>`;
}
function dates(key, label) {
  return `<div class="field date">${icon("calendar")}<label><span>${label}</span><strong id="${key}Text">${date(search[key])}</strong>
 <input id="${key}" type="date" aria-label="${label}" min="2025-01-01" max="2100-12-31" required value="${search[key]}"></label></div>`;
}
function roomOptions() {
  return unit({ jenis })
    ? '<option value="1">1 unit</option>'
    : options(
        [1, 2, 3, 4, 5].map((n) => [n, n + " kamar"]),
        search.rooms,
      );
}
function finder(home = false) {
  return `<form class="find ${home ? "over" : ""}" id="find">
 <div class="field">${icon("map")}<label><span>Lokasi</span><select id="region">${options([["", "Semua wilayah"], ...regions.map((n) => [n, n])], search.region)}</select></label></div>
 ${dates("arrival", "Check-in")}${dates("departure", "Check-out")}
 <div class="field">${icon("bed")}<label><span id="qty-title">${unit({ jenis }) ? "Jumlah unit" : "Jumlah kamar"}</span><select id="rooms" ${unit({ jenis }) ? "disabled" : ""}>${roomOptions()}</select></label></div>
 <button class="btn" type="submit">${icon("search", 26)}Cari</button></form><div class="alert" role="alert"></div>`;
}
function home() {
  lastPage = "home";
  search.region = "";
  jenis = term = star = order = "";
  favOnly = false;
  page(
    "home",
    `<section class="hero"><div class="wall"></div><div class="wrap"><h1>Temukan tempat<br>menginap di <em>Bali</em></h1><p>Cari penginapan sesuai lokasi, tanggal, dan jumlah kamar.</p></div></section>
 <div class="wrap">${finder(true)}<section class="section"><div class="row"><h2>Penginapan pilihan</h2><button class="link" data-do="search">Lihat semua ${icon("arrow")}</button></div>
 ${typeFilter()}<div class="cards" id="featured" aria-live="polite"></div></section></div>`,
  );
  showFeatured();
}
function dest() {
  page(
    "regions",
    `<section class="wrap subpage"><h1>Destinasi di Bali</h1><p class="muted">Pilih kabupaten atau kota untuk melihat penginapan.</p>
 <div class="cards space">${regions
   .map((r, i) => {
     const list = hotels.filter((h) => h.kabupaten === r);
     return `<div class="card"><button class="open" data-do="region:${i}">${photo(i % 9)}<span class="caption"><span class="row name">${esc(r)}${icon("arrow")}</span><span class="muted">${list.length} penginapan · Mulai ${rp(Math.min(...list.map((h) => h.tarif)))}</span></span></button></div>`;
   })
   .join("")}</div></section>`,
  );
}
async function results() {
  await refresh();
  lastPage = "search";
  count = 12;
  page(
    "search",
    `<section class="wrap subpage"><h1>Cari penginapan</h1>${finder()}${typeFilter()}
 <div class="controls"><input id="term" placeholder="Cari nama penginapan" aria-label="Nama penginapan" value="${esc(term)}">
 <select id="star" aria-label="Kelas bintang">${options([["", "Semua kelas bintang"], ...[1, 2, 3, 4, 5].map((n) => [n, "Bintang " + n])], star)}</select>
 <select id="order" aria-label="Urutkan">${options(
   [
     ["", "Rekomendasi"],
     ["low", "Harga terendah"],
     ["high", "Harga tertinggi"],
     ["best", "Rating tertinggi"],
   ],
   order,
 )}</select>
 <button class="btn light ${favOnly ? "liked" : ""}" data-do="saved">${icon("heart")}Favorit</button><button class="link" data-do="clear">Atur ulang</button></div>
 <div id="results"></div></section>`,
  );
  updateList();
}
function updateList() {
  const list = hotels.filter(
    (h) =>
      (!search.region || h.kabupaten === search.region) &&
      (!jenis || jenis === h.jenis) &&
      (!star || star == h.star) &&
      h.nama.toLowerCase().includes(term.trim().toLowerCase()) &&
      (!favOnly || favorites.has(h.id)) &&
      (search.rooms === 1 || h.available >= search.rooms),
  );
  if (order)
    list.sort((a, b) =>
      order === "low"
        ? a.tarif - b.tarif
        : order === "high"
          ? b.tarif - a.tarif
          : b.rating - a.rating,
    );
  list.sort((a, b) => Number(b.available > 0) - Number(a.available > 0));
  $("#results").innerHTML =
    `<p class="muted">${list.length} penginapan ditemukan · ${nights()} malam · ${capacity()}</p><div class="cards space">${list.slice(0, count).map(card).join("")}</div>` +
    (list.length > count
      ? '<button class="space btn light" data-do="more">Tampilkan lebih banyak</button>'
      : "") +
    (!list.length
      ? '<div class="empty">Coba pilih tanggal, lokasi, atau filter lain.</div>'
      : "");
}
function detail(id) {
  hotel = hotels.find((x) => x.id === +id);
  const h = hotel;
  page(
    "search",
    `<section class="wrap subpage"><button class="link" data-do="${lastPage}">${icon("back")}Kembali</button>
 <div class="pair"><div>${photo(photoID(h)).replace('class="photo"', 'class="photo largepic"')}<h1>${esc(h.nama)}</h1>
 <div class="flex">${locationText(h)}<span class="stars" id="average">${icon("star", 18)}${rating(h)}</span> · Bintang ${h.star}</div>
 <div class="flex strip">${["Wi-Fi", "AC", "Kamar mandi pribadi", ...(h.star >= 4 ? ["Kolam renang", "Sarapan"] : ["Parkir"])].map((s) => '<span class="tag">' + s + "</span>").join("")}</div>
 <p class="muted">Check-in mulai pukul 14.00 WITA. Check-out sebelum pukul 12.00 WITA.</p>${voting(h)}</div>
 <div class="panel"><h2>Rincian menginap</h2>${price(h)}${roomStatus(h)}
 ${row("Jenis penginapan", h.jenis)}
 ${row("Check-in", date(search.arrival))}${row("Check-out", date(search.departure))}${row(unit(h) ? "Jumlah unit" : "Jumlah kamar", capacity(h))}
 ${row(capacity(h) + " × " + nights() + " malam", rp(total()))}
 <div class="row total">Total bayar <span>${rp(total())}</span></div>
 <button class="btn wide" data-do="checkout" ${h.available < quantity(h) ? "disabled" : ""}>${h.available < quantity(h) ? "Tidak tersedia" : "Pesan sekarang"}</button>
 <button class="link space" data-do="search">Ubah pilihan menginap</button></div></div></section>`,
  );
}
function checkout() {
  token = uuid();
  page(
    "search",
    `<section class="wrap subpage"><button class="link" data-do="detail:${hotel.id}">${icon("back")}Kembali ke penginapan</button><h1>Konfirmasi reservasi</h1>
 <div class="pair"><form class="panel stack" id="reserve"><h2>Data pemesan</h2>
 <div class="notice">Pemesanan simulasi. Gunakan identitas dan email contoh. Tidak ada tagihan atau email yang dikirim.</div>
 <label>Nama lengkap<input name="guest" autocomplete="off" placeholder="Contoh: Prema Gangga" minlength="2" maxlength="80" required></label>
 <label>Email<input name="email" type="email" placeholder="prema@example.com" maxlength="160" autocomplete="off" required></label>
 <label>
  Negara asal

  <input
    type="text"
    name="country"
    id="publicCountry"
    list="publicCountryList"
    placeholder="Ketik atau pilih negara asal"
    autocomplete="off"
    maxlength="80"
    required
  >

  <datalist id="publicCountryList">
    ${countries.map(
      c => `<option value="${esc(c)}"></option>`
    ).join("")}
  </datalist>

</label>
 <small>Pemesanan masuk ke database sumber setelah dikonfirmasi.</small>
 <div class="alert" role="alert"></div><button class="btn">Konfirmasi pesanan · ${rp(total())}</button></form>
 <div class="panel"><h2>${esc(hotel.nama)}</h2>${locationText(hotel)}${roomStatus(hotel)}${row("Check-in", date(search.arrival))}${row("Check-out", date(search.departure))}${row(unit(hotel) ? "Jumlah unit" : "Jumlah kamar", capacity(hotel))}${row(unit(hotel) ? "Tarif per unit per malam" : "Tarif per kamar per malam", rp(hotel.tarif))}${row("Lama inap", nights() + " malam")}<div class="row total">Total <span>${rp(total())}</span></div></div></div></section>`,
  );
}
function ticket() {
  const r = receipt;
  page(
    "orders",
    `<section class="ticket wrap"><div class="badge">${icon("check", 32)}</div><h1>Reservasi berhasil</h1>
 <p class="muted space">Simpan kode pribadi ini bersama email pemesan untuk membuka bukti pesanan.</p>
 <div class="panel"><div class="code">${esc(r.code)}</div>
 ${row("ID reservasi", "R" + r.id)}${row("Pemesan", r.guest)}${row("Penginapan", r.hotel + " · " + r.region)}
 ${row("Check-in", date(r.arrival))}${row("Check-out", date(r.departure))}${row("Jumlah", r.rooms + (unit(r) ? " unit" : " kamar"))}${row("Total simulasi", rp(r.total))}
 <div class="stack space"><button class="btn" data-do="download">${icon("download")}Unduh bukti pesanan</button>
 <button class="link" data-do="home">Kembali ke beranda</button></div></div></section>`,
  );
}
function auth(login) {
  page(
    login ? "login" : "orders",
    `<section class="wrap"><div class="panel auth"><div class="wall"></div><div class="inside">
 <h1>${login ? "Login admin" : "Pesanan Saya"}</h1><p class="muted">${login ? "Masuk untuk mengelola reservasi, menjalankan ETL dan membuka laporan." : "Masukkan kode pribadi pada bukti reservasi dan email pemesan."}</p>
 <form class="stack" id="${login ? "login" : "lookup"}">${
   login
     ? '<label>Nama pengguna<input name="user" required autocomplete="username"></label><label>Kata sandi<input type="password" name="password" required autocomplete="current-password"></label>'
     : '<label>Kode pesanan<input name="code" required placeholder="BS-XXXXXXXXXXXXXXXX"></label><label>Email pemesan<input name="email" required type="email" placeholder="nama@example.com"></label>'
 }
 <div class="alert" role="alert"></div><button class="btn">${login ? "Masuk ke dashboard" : "Lihat pesanan"}</button></form>
 <button class="link space" data-do="home">Kembali ke beranda</button></div></div></section>`,
  );
}
function download() {
  const r = receipt;
  const txt = [
    "BaliStay  |  Bukti reservasi simulasi",
    r.code,
    "ID reservasi R" + r.id,
    "Pemesan " + r.guest,
    "Penginapan " + r.hotel + " / " + r.region,
    "Check-in " + date(r.arrival),
    "Check-out " + date(r.departure),
    r.rooms + (unit(r) ? " unit, " : " kamar, ") + r.nights + " malam",
    "Total " + rp(r.total),
    "Email pemesan dan kode di atas diperlukan untuk melihat pesanan. Tidak ada pembayaran nyata.",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([txt], { type: "text/plain;charset=utf-8" }),
  );
  a.download = "BaliStay-R" + r.id + ".txt";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  if (locked && f.id === "find") {
    pendingClick = f.querySelector('[type="submit"]');
    return;
  }
  const p = Object.fromEntries(new FormData(f));
  run(async () => {
    if (f.id === "find") return results();
    if (f.id === "login") return api("login", p);
    if (f.id === "reserve")
      receipt = await api("reserve", {
        ...p,
        ...search,
        token,
        rooms: quantity(hotel),
        quote: total(),
        hotel: hotel.id,
      });
    else receipt = await api("lookup", p);
    ticket();
  });
});
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-do]");
  if (!el) return;
  if (locked && $("#find")) {
    pendingClick = el;
    return;
  }
  const [key, x] = el.dataset.do.split(":");
  run(async () => {
    switch (key) {
      case "retry":
        await refresh();
        return home();
      case "home":
        await refresh();
        return home();
      case "login":
        return auth(true);
      case "orders":
        return auth(false);
      case "regions":
        return dest();
      case "region":
        search.region = regions[+x];
        jenis = star = term = "";
        favOnly = false;
        return results();
      case "search":
        return results();
      case "kind":
        jenis = el.dataset.kind;
        const whole = unit({ jenis });
        if (whole) search.rooms = 1;
        $("#rooms").disabled = whole;
        $("#rooms").innerHTML = roomOptions();
        $("#qty-title").textContent = whole ? "Jumlah unit" : "Jumlah kamar";
        count = 12;
        document
          .querySelectorAll("[data-kind]")
          .forEach((b) =>
            b.setAttribute("aria-pressed", b.dataset.kind === jenis),
          );
        return $("#featured") ? showFeatured() : updateList();
      case "star":
        chosenRating = Number(x);
        document.querySelectorAll(".vote-stars button").forEach((b, i) => {
          b.classList.toggle("filled", i < chosenRating);
          b.setAttribute("aria-pressed", i + 1 === chosenRating);
        });
        $("#vote-send").disabled = chosenRating === hotel.my_vote;
        $("#note").textContent =
          chosenRating === hotel.my_vote
            ? "Penilaian ini sudah tersimpan"
            : chosenRating + " dari 5 · Belum dikirim";
        break;
      case "vote": {
        const result = await api("vote", {
          hotel: hotel.id,
          visitor,
          rating: chosenRating,
        });
        Object.assign(hotel, result);
        $("#average").innerHTML = icon("star", 18) + rating(hotel);
        $("#note").textContent =
          "Terima kasih! Penilaianmu tersimpan · " + chosenRating + " dari 5";
        $("#vote-send").disabled = true;
        $("#vote-send").textContent = "Perbarui rating";
        break;
      }
      case "clear":
        search.region = jenis = star = term = order = "";
        favOnly = false;
        return results();
      case "more":
        count += 12;
        return updateList();
      case "fav":
        if (favorites.has(+x)) favorites.delete(+x);
        else favorites.add(+x);
        try {
          localStorage.setItem("bali-fav", JSON.stringify([...favorites]));
        } catch {}
        el.classList.toggle("liked", favorites.has(+x));
        el.setAttribute("aria-pressed", favorites.has(+x));
        if (favOnly) updateList();
        break;
      case "saved":
        favOnly = !favOnly;
        el.classList.toggle("liked", favOnly);
        updateList();
        break;
      case "detail":
        await refresh();
        return detail(x);
      case "checkout":
        return checkout();
      case "download":
        return download();
    }
  });
});
document.addEventListener("input", (e) => {
  if (e.target.id === "term") {
    term = e.target.value;
    updateList();
  }
});
document.addEventListener("change", (e) => {
  const { id, value } = e.target;
  if (id === "rooms") {
    search.rooms = Number(value);
    if ($("#results")) updateList();
    if ($("#featured")) showFeatured();
  }
  if (id === "star") {
    star = value;
    updateList();
  }
  if (id === "order") {
    order = value;
    updateList();
  }
  if (id === "region") {
    search.region = value;
    if ($("#results")) updateList();
    if ($("#featured")) showFeatured();
  }
  if ((id === "arrival" || id === "departure") && value) {
    search[id] = value;
    if (nights() < 1 || nights() > 30) {
      search.departure = plus(
        search.arrival,
        Math.min(30, Math.max(1, nights())),
      );
      $("#departure").value = search.departure;
    }
    for (const k of ["arrival", "departure"])
      $("#" + k + "Text").textContent = date(search[k]);
    run(async () => {
      await refresh();
      if ($("#results")) updateList();
      if ($("#featured")) showFeatured();
    });
  }
});

// ==========================================
// VALIDASI NEGARA ASAL PELANGGAN
// ==========================================

document.addEventListener("input", (event) => {

  const input = event.target;

  if (input.id !== "publicCountry") return;

  const value = input.value.trim().toLowerCase();

  const valid = countries.some(
    country => country.toLowerCase() === value
  );

  input.setCustomValidity(
    valid || !value
      ? ""
      : "Silakan pilih negara yang tersedia dalam daftar."
  );

});

document.addEventListener("change", (event) => {

  const input = event.target;

  if (input.id !== "publicCountry") return;

  const match = countries.find(
    country =>
      country.toLowerCase() ===
      input.value.trim().toLowerCase()
  );

  if (match) {

    input.value = match;

    input.setCustomValidity("");

  }

});
