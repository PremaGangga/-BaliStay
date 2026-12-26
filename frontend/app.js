// Protokol komponen Streamlit. Setiap permintaan memakai ID unik, tanpa server API kedua.
const $ = (s) => document.querySelector(s),
  main = $("#main"),
  load = $("#loading");
const send = (type, data = {}) =>
  parent.postMessage(
    { isStreamlitMessage: true, type: "streamlit:" + type, ...data },
    "*",
  );
let waiting = null,
  started = false,
  busy = false;
function api(action, params = {}) {
  const uid = Date.now() + "-" + Math.random();
  return new Promise((resolve, reject) => {
    waiting = { uid, resolve, reject };
    send("setComponentValue", {
      value: { ...params, action, uid },
      dataType: "json",
    });
  });
}
window.addEventListener("message", (e) => {
  if (e.source !== parent || e.data.type !== "streamlit:render") return;
  const r = e.data.args.reply;
  if (waiting && r.uid === waiting.uid) {
    const w = waiting;
    waiting = null;
    if (r.error) w.reject(Error(r.error));
    else w.resolve(r.data);
  }
  if (!started) {
    started = true;
    run(init);
  }
});
new ResizeObserver(() =>
  send("setFrameHeight", {
    height: Math.ceil(document.body.getBoundingClientRect().height) + 12,
  }),
).observe(document.body);
send("componentReady", { apiVersion: 1 });
paths.plus = "M12 4v16M4 12h16";
paths.search = "M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15l6 6";
paths.play = "M6 3l14 9-14 9Z";
paths.left = "M15 5l-7 7 7 7";
paths.filter = "M3 6h6m4 0h8M3 17h12m4 0h2M9 4h4v4H9zM15 15h4v4h-4z";
paths.grid = "M3 4h18v16H3zM3 10h18m-18 5h18M10 4v16";
paths.down = "M4 5v9h15m-6-6 6 6-6 6";
paths.up = "M4 19v-9h15m-6 6 6-6-6-6";
const I = (n, z = 20) =>
  `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
const E = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const num = (x, n = 0) =>
  Number(x).toLocaleString("id-ID", {
    minimumFractionDigits: n,
    maximumFractionDigits: n,
  });
const rp = (x) => "Rp" + num(x),
  money = (x) =>
    x >= 1e9
      ? "Rp" + num(x / 1e9, 2) + " miliar"
      : x >= 1e6
        ? "Rp" + num(x / 1e6, 2) + " juta"
        : rp(x);
const months = "Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des".split(" ");
const full =
  "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember".split(
    " ",
  );
const dateFmt = (d) =>
  d
    .split("-")
    .reverse()
    .map((a, i) => (i === 1 ? months[+a - 1] : a))
    .join(" ");
const pill = (s, w = false) =>
  `<span class="pill ${w ? "amber" : ""}">${E(s)}</span>`;
const btn = (a, t, i, primary = false) =>
  `<button type="button" class="btn ${primary ? "primary" : ""}" data-a="${a}">${I(i, 18)}${E(t)}</button>`;
const headline = (title, desc, side = "") =>
  `<div class="between headline"><div><h1>${E(title)}</h1><p>${E(desc)}</p></div><div class="flex">${pill("Data simulasi", true)}${side}</div></div>`;
const sel = (id, icon, items, value, label) =>
  `<div class="select">${I(icon, 18)}<select id="${id}" aria-label="${E(label)}">${items
    .map((x) => {
      const [v, t] = Array.isArray(x) ? x : [x, x];
      return `<option value="${E(v)}" ${String(value) === String(v) ? "selected" : ""}>${E(t)}</option>`;
    })
    .join("")}</select></div>`;
const metrics = (rows) =>
  `<div class="grid cols${rows.length} metrics">${rows.map(([icon, title, value, detail]) => `<div class="panel metric"><div class="label"><span class="boxicon">${I(icon, 21)}</span>${E(title)}</div><div class="value ${String(value).length >= 15 ? "long" : ""}">${E(value)}</div>${detail ? `<p class="sub">${E(detail)}</p>` : ""}</div>`).join("")}</div>`;
const items = [
  ["overview", "Ringkasan"],
  ["bar", "Analisis OLAP"],
  ["bed", "Data reservasi"],
  ["db", "Manajemen ETL"],
];
const modes = [
  ["up", "Roll-up", "Ringkas per wilayah"],
  ["down", "Drill-down", "Rincian akomodasi"],
  ["filter", "Slice", "Filter kelas bintang"],
  ["grid", "Pivot", "Bulan × negara asal"],
];
const defaults = () => ({
  year: 2025,
  period: 0,
  region: "",
  hotel: "",
  star: "",
  country: "",
});
let lastYear = 2025;
let filters = defaults(),
  page = 0,
  mode = 1,
  data,
  stats,
  hotels,
  years,
  bookingCountries = [],
  guests,
  regions,
  table,
  q = "",
  state = "",
  pg = 1,
  chosen = 0,
  receipt = null,
  result = null,
  exportRows = [],
  expanded = false;
let nextPage = null;
async function run(task) {
  if (busy) return;
  busy = true;
  main.inert = true;
  const id = setTimeout(() => (load.hidden = false), 280);
  try {
    await task();
    $("#net").textContent = "Terhubung";
  } catch (err) {
    console.error(err);
    $("#net").textContent = "Cek koneksi";
    main.innerHTML = `<div class="panel empty mt"><h2>Permintaan belum berhasil</h2><p>${E(err.message)}</p>${btn("retry", "Coba lagi", "reset")}</div>`;
  } finally {
    busy = false;
    main.inert = false;
    if (nextPage !== null) {
      const index = nextPage;
      nextPage = null;
      queueMicrotask(() => run(() => go(index)));
    }
    clearTimeout(id);
    load.hidden = true;
  }
}
async function init() {
  ({ hotels, years, stats } = await api("init"));
  regions = [...new Set(hotels.map((x) => x.kabupaten))];
  await go(0);
}
async function go(index) {
  page = index;
  $("nav").innerHTML = items
    .map(
      ([icon, label], i) =>
        `<button class="${page === i ? "active" : ""}" data-a="nav:${i}">${I(icon)}${label}</button>`,
    )
    .join("");
  if (page < 2) {
    stats = await api("stats");
    years = stats.years;
    lastYear = stats.last?.tahun || 2025;
    if (!stats.dw.n) {
      main.innerHTML =
        headline(items[page][1], "Data warehouse reservasi hotel di Bali") +
        `<div class="panel empty"><img src="temple.svg" alt=""><h2>${num(stats.src.n)} reservasi siap dimuat</h2><p>Database sumber sudah terisi. Jalankan ETL pertama untuk menampilkan grafik dan laporan.</p>${btn("nav:3", "Buka Manajemen ETL", "db", true)}</div>`;
      return;
    }
    if (page === 1) {
      filters.year = lastYear;
      setupMode(1);
       } else {

      filters = defaults();

      // Default Ringkasan Semua Periode
      filters.year = 0;
      filters.period = 0;

    }
    return analyze();
  }
  if (page === 2) {
    pg = 1;
    return bookings();
  }
  stats = await api("stats");
  result = null;
  etlPage();
}
function setupMode(idx) {
  mode = idx;
  const latest =
    filters.year !== 2025 && filters.year === lastYear ? stats.last : null;
  const period = filters.year === 2025 ? 7 : latest?.bulan || 0;
  filters = {
    ...defaults(),
    year: filters.year,
    period: idx === 3 ? 0 : period,
  };
  if (idx === 1)
    filters.region =
      latest?.kabupaten || (regions.includes("Badung") ? "Badung" : regions[0]);
  if (idx === 2) filters.star = latest?.kelas_bintang || 4;
}
async function analyze() {
  chosen = 0;
  expanded = false;
  data = await api("analysis", {
    ...filters,
    start: filters.period || 1,
    end: filters.period || 12,
  });
  renderAnalysis();
}
function controls() {
  const f = filters,
    drill = page === 1 && mode === 1,
    slice = page === 1 && mode === 2;
    const periods = [

    // Hanya muncul pada halaman Ringkasan
    ...(page === 0
      ? [["0-0", "Semua Periode"]]
      : []),

    ...years.flatMap((y) => [

      [
        y + "-0",
        "Jan – Des " + y
      ],

      ...full.map((m, j) => [
        y + "-" + (j + 1),
        m + " " + y
      ])

    ])

  ];
  return (
    `<div class="filters">` +
    sel("period", "calendar", periods, f.year + "-" + f.period, "Periode") +
    sel(
      "region",
      "map",
      [...(drill ? [] : [["", "Semua kabupaten/kota"]]), ...regions],
      f.region,
      "Kabupaten atau kota",
    ) +
    (page === 0
      ? sel(
          "hotel",
          "hotel",
          [
            ["", "Semua akomodasi"],
            ...hotels
              .filter(
                (h) =>
                  (!f.region || f.region === h.kabupaten) &&
                  (!f.star || f.star == h.kelas_bintang),
              )
              .map((h) => [h.id_akomodasi, h.nama]),
          ],
          f.hotel,
          "Akomodasi",
        )
      : "") +
    sel(
      "star",
      "star",
      [
        ...(slice ? [] : [["", "Semua kelas bintang"]]),
        ...[1, 2, 3, 4, 5].map((n) => [n, "Bintang " + n]),
      ],
      f.star,
      "Kelas bintang",
    ) +
    '<button class="text" data-a="reset">' +
    I("reset", 17) +
    "Atur ulang</button></div>"
  );
}
function renderAnalysis() {
  const u = data.totals,
    stamp = stats.log.find((r) => r.status === "Berhasil")?.stamp;
  const header =
    page === 0
      ? headline(
          "Ringkasan reservasi",
          "Performa akomodasi di Bali berdasarkan tanggal check-in",
          `<div class="flex sub">${I("clock", 17)} ETL terakhir · ${E(stamp)} WITA</div>`,
        )
      : headline(
          "Analisis OLAP",
          "Telusuri pendapatan dan pola reservasi dari berbagai sudut.",
        ) +
        '<div class="grid cols4 tabs">' +
        modes
          .map(
            ([icon, title, info], i) =>
              `<button data-a="mode:${i}" class="panel ${i === mode ? "active" : ""}">${I(icon, 24)}<span><b>${title}</b><span class="sub">${info}</span></span></button>`,
          )
          .join("") +
        "</div>";
  let html = header + controls();
  if (!u.n) {
    main.innerHTML =
      html +
      '<div class="panel empty">Tidak ada reservasi dengan filter tersebut.</div>';
    return;
  }
  if (page === 0) {
    html += metrics([
      [
        "money",
        "Total pendapatan",
        u.revenue % 10000000 ? rp(u.revenue) : money(u.revenue),
      ],
      ["calendar", "Total reservasi", num(u.n)],
      ["people", "Tamu unik", num(u.guests)],
      ["moon", "Rata-rata lama inap", num(u.nights / u.n, 2) + " malam"],
    ]);
    html += `<div class="grid graphs"><section class="panel"><div class="between"><h2>Tren pendapatan bulanan</h2><span class="sub">${revenueUnit() === 1e9 ? "Miliar" : "Juta"} rupiah</span></div><div id="plot"></div></section>
    <section class="panel"><div class="between"><h2>Pendapatan per wilayah</h2><span class="sub">${revenueUnit() === 1e9 ? "Miliar" : "Juta"} rupiah</span></div><p class="sub">Pilih wilayah untuk melihat rincian akomodasi.</p>${bars(data.regions, true)}</section></div>${pivot()}`;
  } else html += olap();
  main.innerHTML = html;
  if (page === 0) plot();
}
function revenueUnit() {
  return data.totals.revenue >= 1e9 ? 1e9 : 1e6;
}
// Menyusun daftar bulan secara kronologis

function reportPeriods() {

  // Semua periode
  if (filters.year === 0) {

    if (!data.months.length) return [];

    const indexes = data.months.map(
      r => r.tahun * 12 + r.bulan - 1
    );

    const first = Math.min(...indexes);
    const last = Math.max(...indexes);

    return Array.from(
      { length: last - first + 1 },
      (_, i) => {

        const index = first + i;

        const year = Math.floor(index / 12);

        const month = index % 12 + 1;

        return {
          year,
          month,
          label: months[month - 1] + " " + year
        };

      }
    );

  }

  // Periode satu tahun atau satu bulan

  const selectedMonths = filters.period
    ? [filters.period]
    : months.map((_, i) => i + 1);

  return selectedMonths.map(m => ({

    year: filters.year,

    month: m,

    label: months[m - 1]

  }));

}


// Grafik pendapatan bulanan

function plot() {

  if (!window.Plotly) {

    setTimeout(() => {
      if ($("#plot")) plot();
    }, 120);

    return;
  }

  const periods = reportPeriods();

  if (!periods.length) return;

  const x = periods.map(p => p.label);

  const v = periods.map(p => {

    const item = data.months.find(

      r =>
        r.tahun === p.year &&
        r.bulan === p.month

    );

    return item?.revenue || 0;

  });

  const y = v.map(
    n => n / revenueUnit()
  );

  const high = Math.max(...y);

  const i = y.indexOf(high);

  const trace = {

    type: y.length === 1
      ? "bar"
      : "scatter",

    x,

    y,

    mode: "lines+markers",

    fill: "tozeroy",

    fillcolor: "#e0f4ef",

    line: {
      color: "#058578",
      width: 3
    },

    marker: {

      size: 8,

      color: y.length === 1
        ? "#08796d"
        : "white",

      line: {
        width: 2,
        color: "#058578"
      }

    },

    text: v.map(rp),

    hovertemplate:
      "%{x} · %{text}<extra></extra>"

  };

  Plotly.newPlot(

    "plot",

    [trace],

    {

      separators: ",.",

      margin: {
        t: 45,
        b: filters.year === 0 ? 80 : 32,
        l: 45,
        r: 20
      },

      font: {
        family: "Inter, Arial",
        color: "#57717a",
        size: 13
      },

      xaxis: {

        type: "category",

        range: x.length > 1
          ? [-0.15, x.length - 0.85]
          : [-0.65, 0.65],

        showgrid: false,

        fixedrange: true,

        tickangle: filters.year === 0
          ? -40
          : 0,

        tickmode: "array",

        tickvals: x.filter(
          (_, index) =>
            index % Math.ceil(x.length / 12) === 0 ||
            index === x.length - 1
        ),

        automargin: true

      },

      yaxis: {

        range: [0, high > 0 ? high * 1.17 : 1],

        gridcolor: "#dce6e8",

        griddash: "dot",

        zeroline: false,

        fixedrange: true

      },

      annotations: [

        {

          x: x[i],

          y: high,

          text: x[i] + " · " + money(v[i]),

          showarrow: false,

          bgcolor: "#104e49",

          font: {
            color: "white"
          },

          borderpad: 6,

          yshift: 23,

          xanchor:
            i > x.length * 0.65
              ? "right"
              : i === 0
                ? "left"
                : "center"

        }

      ]

    },

    {
      displayModeBar: false,
      responsive: true
    }

  );

}
function barAmount(value, home) {
  const unit = home ? revenueUnit() : 1e6;
  const amount = value / unit;
  if (amount < 0.001) return "&lt;0,001";
  return num(amount, home && amount >= 0.01 ? 2 : 3).replace(/,000$/, "");
}
function bars(source, home = false) {
  const list =
    home && !expanded && source.length > 6
      ? [
          ...source.slice(0, 5),
          {
            more: true,
            kabupaten: source.length - 5 + " wilayah lain",
            revenue: source.slice(5).reduce((a, b) => a + b.revenue, 0),
          },
        ]
      : source;
  const top = Math.max(...list.map((x) => x.revenue));
  return (
    '<div class="bars">' +
    list
      .map(
        (
          r,
          i,
        ) => `<button class="bar ${!home && chosen === i ? "chosen" : ""}" data-a="${r.more ? "expand" : (home ? "drill:" : "choose:") + i}" title="${rp(r.revenue)}">
    <span>${E(r.nama || r.kabupaten)}</span><span class="track"><i style="width:${(100 * r.revenue) / top}%"></i></span><b>${barAmount(r.revenue, home)}</b>${I("next", 16)}</button>`,
      )
      .join("") +
    "</div>"
  );
}
function grid(rows, heat = false) {
  const colors = [
    "#ecf7f5",
    "#cdece6",
    "#96d8ca",
    "#54b4a5",
    "#147f76",
    "#0b5955",
  ];
  const max = Math.max(1, ...rows.slice(1, -1).flatMap((r) => r.slice(1, -1)));
  return (
    '<div class="scroll"><table class="heat">' +
    rows
      .map(
        (r, i) =>
          "<tr>" +
          r
            .map((v, j) => {
              const tag = i ? "td" : "th",
                color =
                  heat &&
                  i > 0 &&
                  i < rows.length - 1 &&
                  j > 0 &&
                  j < r.length - 1;
              const idx = Math.min(5, Math.floor((6 * v) / max));
              return `<${tag} ${color ? 'style="background:' + colors[idx] + ";color:" + (idx >= 4 ? "white" : "#123a3a") + '"' : ""}>${typeof v === "number" ? num(v) : E(v)}</${tag}>`;
            })
            .join("") +
          "</tr>",
      )
      .join("") +
    "</table></div>"
  );
}
function matrix(key, source, unit, name) {

  const names = [
    ...new Set(source.map(r => r[key]))
  ];

  const periods = reportPeriods();

  const rows = names.map(n => {

    const vals = periods.map(p => {

      const item = source.find(

        r =>
          r.tahun === p.year &&
          r.bulan === p.month &&
          r[key] === n

      );

      return item?.[unit] || 0;

    });

    const total = vals.reduce(
      (a, b) => a + b,
      0
    );

    return [n, ...vals, total];

  }).sort(

    (a, b) => b.at(-1) - a.at(-1)

  );

  return [

    [
      name,
      ...periods.map(p => p.label),
      "Total"
    ],

    ...rows,

    [
      "Total",

      ...Array.from(

        { length: periods.length + 1 },

        (_, j) => rows.reduce(

          (sum, row) => sum + row[j + 1],

          0

        )

      )

    ]

  ];

}

function pivot() {
  exportRows = matrix("negara_asal", data.pivot, "n", "Negara asal");
  return `<section class="panel"><div class="between"><div><h2>Reservasi menurut negara asal tamu</h2><p class="sub">Jumlah pesanan per bulan, termasuk pesanan berulang dari tamu yang sama.</p></div><div class="flex"><div class="legend">Sedikit ${["#ecf7f5", "#cdece6", "#96d8ca", "#54b4a5", "#147f76", "#0b5955"].map((c) => '<i style="background:' + c + '"></i>').join("")} Banyak</div>${btn("csv", "Unduh CSV", "download")}</div></div>${grid(exportRows, true)}</section>`;
}
function olap() {
  const d = data,
    u = d.totals;
  if (mode === 3) {
    const table = pivot(),
      r = exportRows[1],
      m = d.months.reduce((a, b) => (a.n > b.n ? a : b));
    return (
      metrics([
        ["calendar", "Total reservasi", num(u.n), "Sesuai pilihan filter"],
        ["people", "Negara teratas", r[0], num(r.at(-1)) + " reservasi"],
        ["bar", "Bulan tersibuk", full[m.bulan - 1], num(m.n) + " reservasi"],
      ]) + table
    );
  }
  const drill = mode === 1,
    slice = mode === 2,
    list = drill ? d.hotels : d.regions,
    r = list[chosen];
  const label = drill
    ? filters.region
    : slice
      ? "bintang " + filters.star
      : filters.region || "Bali";
  const title = drill
    ? "Pendapatan per akomodasi"
    : slice
      ? "Pendapatan akomodasi " + label
      : "Pendapatan per kabupaten dan kota";
  const ms =
    (filters.period ? full[filters.period - 1] : "Jan – Des") +
    " " +
    filters.year;
  exportRows = [
    [drill ? "Akomodasi" : "Wilayah", "Reservasi", "Pendapatan (Rp)"],
    ...list.map((r) => [r.nama || r.kabupaten, r.n, r.revenue]),
  ];
  let h = metrics([
    ["money", "Pendapatan " + label, money(u.revenue), ms],
    ["calendar", "Total reservasi", num(u.n), "Berdasarkan tanggal check-in"],
    [
      "hotel",
      "Akomodasi",
      num(d.hotels.length),
      num(d.regions.length) + " kabupaten/kota",
    ],
  ]);
  h += `<div class="grid detailGrid mb"><section class="panel"><div class="between"><h2>${E(title)}</h2>${btn("csv", "Unduh CSV", "download")}</div><p class="sub">${E(ms)} · Juta rupiah</p>${bars(list)}</section>
  <section class="panel detail"><h2>Rincian pilihan</h2><h3>${E(r.nama || r.kabupaten)}</h3><p>${drill ? E(r.kabupaten) + " · Bintang " + r.kelas_bintang : ms}</p><h3>${money(r.revenue)}</h3><p>${num(r.n)} reservasi</p><div class="note"><b>${num((r.revenue / u.revenue) * 100, 1)}%</b> dari pendapatan terpilih</div>
  ${drill ? btn("back", "Kembali ke seluruh wilayah", "left") : btn("drill:" + chosen, "Lihat akomodasi di " + r.kabupaten, "arrow", true)}${slice ? '<div class="mt">' + btn("back", "Hapus filter bintang", "reset") + "</div>" : ""}</section></div>`;
  if (mode === 0) {
    const rows = matrix("kabupaten", d.matrix, "revenue", "Wilayah");
    h +=
      '<section class="panel"><div class="between"><h2>Pendapatan per bulan per wilayah (Rp)</h2>' +
      btn("matrix", "Unduh CSV", "download") +
      "</div>" +
      grid(rows) +
      "</section>";
  }
  return h;
}
async function bookings(keep = false) {
  table = await api("book", { q, state, page: pg, guests: !keep || !guests });
  if (table.countries) bookingCountries = table.countries;
  if (table.guests) guests = table.guests;
  pg = table.page;
  const pages = Math.max(1, Math.ceil(table.total / 6));
  const step = (n, label) =>
    `<button class="btn ${pg === n ? "primary" : ""}" data-a="page:${n}" ${n < 1 || n > pages ? "disabled" : ""}>${label}</button>`;
  const start = Math.max(1, Math.min(pg - 1, pages - 2));
  const list = `<div class="between"><h2>Daftar reservasi</h2>${pill(num(table.total) + " baris")}</div>
    <form id="search" class="filters"><div class="select">${I("search", 17)}<input id="query" placeholder="ID, tamu, hotel, atau negara" aria-label="Cari reservasi" value="${E(q)}" maxlength="100"></div>
    ${sel(
      "state",
      "filter",
      [
        ["", "Semua status ETL"],
        ["done", "Sudah dimuat"],
        ["pending", "Menunggu"],
      ],
      state,
      "Status ETL",
    )}<button class="btn">Cari</button></form>
    <div class="scroll"><table><thead><tr><th>ID</th><th>Tamu / Akomodasi</th><th>Negara asal</th><th>Check-in</th><th>Total bayar</th><th>Status ETL</th></tr></thead>
    <tbody>${table.items.map((r) => `<tr><td>R${r.id}</td><td><b>${E(r.guest)} <small>(T${String(r.guest_id).padStart(2,"0")})</small></b><small>${E(r.hotel)}</small></td><td>${E(r.country)}</td><td>${dateFmt(r.dt)}</td><td>${rp(r.amount)}</td><td>${pill(r.loaded ? "Sudah dimuat" : "Menunggu", !r.loaded)}</td></tr>`).join("")}</tbody></table></div>
    <div class="between paging"><span class="sub">${table.total ? pg * 6 - 5 + "–" + Math.min(pg * 6, table.total) + " dari " + num(table.total) + " reservasi" : "Tidak ada hasil"}</span>
    <div class="flex">${step(pg - 1, "‹")}${Array.from({ length: Math.min(3, pages) }, (_, i) => step(start + i, start + i)).join("")}${step(pg + 1, "›")}</div></div>`;
  if (keep && $("#list")) {
    $("#list").innerHTML = list;
    return;
  }
  main.innerHTML =
    headline(
      "Data reservasi",
      "Kelola transaksi di database sumber sebelum dimuat ke data warehouse.",
    ) +
    '<div class="grid bookgrid"><section id="list" class="panel">' +
    list +
    '</section><section class="panel">' +
    (receipt ? confirmation() : form()) +
    "</section></div>";
  if (!receipt) {
    guestList("");
    cost();
  }
}
function guestName(g) {
  return g[1] + " · T" + String(g[0]).padStart(2, "0") + " · " + g[2];
}
function guestList(term) {
  const match = guests
    .filter((g) => guestName(g).toLowerCase().includes(term.toLowerCase()))
    .slice(0, 45);
  $("#names").innerHTML = match
    .map((g) => '<option value="' + E(guestName(g)) + '"></option>')
    .join("");
}
function form() {
  return `<div class="flex">${I("plus")}<h2>Tambah reservasi</h2></div>
  <form id="booking">
    <div class="guestModes">
      <label><input type="radio" name="kind" value="existing" checked>Tamu lama</label>
      <label><input type="radio" name="kind" value="new">Tamu baru</label>
    </div>
    <fieldset id="known">
      <label>Cari tamu<input list="names" id="guest" placeholder="Ketik nama atau ID tamu" autocomplete="off" required></label>
      <datalist id="names"></datalist>
      <small class="sub" id="contact">Pilih tamu dari daftar untuk melihat kontaknya.</small>
    </fieldset>
    <fieldset id="fresh" hidden disabled>
      <label>Nama lengkap<input id="fullName" minlength="2" maxlength="80" required></label>
      <label>Email<input id="mail" type="email" maxlength="160" required></label>
      <label>
  Negara asal

  <input
    type="text"
    id="country"
    list="adminCountryList"
    placeholder="Ketik atau pilih negara asal"
    autocomplete="off"
    maxlength="80"
    required
  >

  <datalist id="adminCountryList">

    ${bookingCountries.map(
      c => `<option value="${E(c)}"></option>`
    ).join("")}

  </datalist>

</label>
      <small class="sub">Jika nama, email, dan negara cocok dengan kontak yang tersimpan, ID lama akan digunakan.</small>
    </fieldset>
    <label>Akomodasi${sel("lodging","hotel",hotels.map(h=>[h.id_akomodasi,h.nama+" · "+h.kabupaten]),hotels[0].id_akomodasi,"Pilih akomodasi")}</label>
    <div class="two">
      <label>Check-in<input id="arrival" type="date" min="2025-01-01" max="2100-12-30" value="2025-07-15" required></label>
      <label>Check-out<input id="departure" type="date" min="2025-01-02" max="2100-12-31" value="2025-07-17" required></label>
    </div>
    <label><span id="roomLabel">Jumlah kamar</span>
      <select id="rooms">${[1,2,3,4,5].map(n=>`<option>${n}</option>`).join("")}</select>
    </label>
    <div class="note" id="cost"></div>
    <p>Setelah disimpan, jalankan ETL agar pesanan muncul di dashboard.</p>
    <p id="bookingError" role="alert"></p>
    <button class="btn primary" type="submit">${I("check")}Simpan reservasi</button>
  </form>`;
}
function selectedGuest() {
  const value = $("#guest").value.trim();
  return guests.find(g => guestName(g) === value);
}
function cost() {
  const h = hotels.find(h => h.id_akomodasi == $("#lodging").value);
  const unit = ["Vila","Resor"].includes(h.jenis_akomodasi);
  const rooms = $("#rooms");
  rooms.disabled = unit;
  if (unit) rooms.value = "1";
  $("#roomLabel").textContent = unit ? "Satu unit utuh" : "Jumlah kamar";
  const n = ($("#departure").valueAsNumber - $("#arrival").valueAsNumber) / 86400000;
  const valid = n >= 1 && n <= 30;
  const msg = "Pilih tanggal menginap selama 1–30 malam.";
  $("#departure").setCustomValidity(valid ? "" : msg);
  const quote = n * Number(rooms.value) * h.tarif;
  $("#cost").innerHTML = valid
    ? `${rooms.value} ${unit ? "unit" : "kamar"} × ${n} malam × ${rp(h.tarif)}
       <div class="between mt"><b>Total bayar</b><h2>${rp(quote)}</h2></div>`
    : msg;
  return quote;
}
async function submitBooking() {
  const f = $("#booking");
  const mode = f.elements.kind.value;
  const g = selectedGuest();
  const error = $("#bookingError");
  error.textContent = "";
  if (mode === "existing" && !g) {
    error.textContent = "Pilih nama dari daftar tamu lama.";
    return;
  }
  const p = {
    mode, hotel: Number($("#lodging").value), arrival: $("#arrival").value,
    departure: $("#departure").value, quote: cost(), rooms: Number($("#rooms").value),
    ...(mode === "existing" ? {guest_id:g[0]} : {
      guest:$("#fullName").value.trim(), email:$("#mail").value.trim(), country:$("#country").value
    })
  };
  if (!f.checkValidity()) return;
  // Gunakan kembali token jika permintaan identik perlu dikirim ulang.
  const signature = JSON.stringify(p);
  if (f.lastRequest !== signature) {
    f.lastRequest = signature;
    f.token = Array.from(crypto.getRandomValues(new Uint8Array(16)), b=>b.toString(16).padStart(2,"0")).join("");
  }
  try {
    receipt = await api("add", {...p,token:f.token});
  } catch (err) {
    error.textContent = err.message;
    return;
  }
  lastYear = Number(receipt.arrival.slice(0,4));
  if (!years.includes(lastYear)) years.push(lastYear);
  q = state = "";
  pg = 1;
  result = null;
  guests = null;
  await bookings();
}
function confirmation() {
  const p = receipt;
  return `<div class="receipt"><span class="boxicon">${I("check")}</span><h2 class="mt">Reservasi tersimpan</h2><p>R${p.id_reservasi} sudah tercatat di database sumber.</p>
    ${[
      ["Tamu", p.person+" · T"+String(p.id_tamu).padStart(2,"0")],
      ["Negara asal",p.country],
      ["Akomodasi",p.hotel],
      ["Check-in",dateFmt(p.arrival)],
      ["Check-out",dateFmt(p.departure)],
      ["Lama inap", p.nights + " malam"],
      ["Kamar / unit",p.rooms],
      ["Total bayar",rp(p.total)],
    ]
      .map(
        ([a, b]) =>
          `<div class="between"><span class="sub">${a}</span><b>${E(b)}</b></div>`,
      )
      .join("")}
    <div class="note">Jalankan ETL untuk memuat pesanan baru ke dashboard.</div>
    <div class="grid">${btn("nav:3", "Buka Manajemen ETL", "arrow", true)}${btn("new", "Kembali ke formulir", "left")}</div></div>`;
}
function etlPage() {
  const { src, dw, log } = stats,
    pending = src.n - dw.n;
  const title = pending
    ? num(pending) + " reservasi baru siap dimuat"
    : result
      ? result.baru
        ? num(result.baru) + " reservasi berhasil dimuat"
        : "ETL ulang selesai tanpa duplikasi"
      : "Semua reservasi sudah dimuat";
  const desc = pending
    ? "Selisih total bayar antara sumber dan DW sebesar " +
      rp(src.revenue - dw.revenue) +
      "."
    : "Jumlah di sumber dan DW sama. Total bayar di DW " + rp(dw.revenue) + ".";
  const stages = [
    ["db", "Extract", "Ambil transaksi dari sumber"],
    ["filter", "Transform", "Periksa tanggal, nilai, dan ID"],
    ["down", "Load", "Muat dimensi dan fakta"],
  ];
  main.innerHTML =
    headline(
      "Manajemen ETL",
      "Pindahkan data reservasi dari database sumber ke data warehouse.",
    ) +
    `<section class="banner between"><div><h2>${title}</h2><p>${desc}</p></div>${btn("etl", pending ? "Jalankan ETL" : "Jalankan ulang", pending ? "play" : "reset")}</section>` +
    metrics([
      ["db", "Database sumber", num(src.n), "Baris reservasi"],
      ["bed", "Data warehouse", num(dw.n), "Baris fakta"],
      ["clock", "Menunggu ETL", num(pending), "Reservasi baru"],
      [
        "money",
        "Pendapatan di DW",
        rp(dw.revenue),
        "Total bayar seluruh reservasi",
      ],
    ]) +
    `<section class="panel mb"><h2>Tahapan ETL</h2><div class="grid cols3 mt">${stages.map(([i, a, b]) => `<div class="stage"><div class="boxicon">${I(result && !pending ? "check" : i)}</div><div><b>${a}</b><p>${b}</p></div></div>`).join("")}</div></section>
    <section class="panel"><div class="between"><h2>Riwayat pemuatan</h2>${btn("nav:0", "Lihat ringkasan", "arrow")}</div>
    <div class="scroll"><table><thead><tr><th>Waktu (WITA)</th><th>Sumber</th><th>Baris baru</th><th>Dilewati</th><th>Gagal</th><th>Status</th></tr></thead>
    <tbody>${log.map((r) => `<tr><td>${r.stamp}</td><td>${num(r.sumber)}</td><td><b>${num(r.baru)}</b></td><td>${num(r.dilewati)}</td><td>${num(r.gagal)}</td><td>${pill(r.status, r.status !== "Berhasil")}</td></tr>`).join("")}</tbody></table></div>${log.length ? "" : '<p class="mt">Belum ada proses ETL.</p>'}</section>`;
}
function csv(rows) {
  const text = rows
    .map((row) =>
      row.map((val) => '"' + String(val).replaceAll('"', '""') + '"').join(";"),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8;" }),
  );
  a.download =
    "BaliStay-" +
    (page === 0 ? "Pivot" : modes[mode][1]) +
    "-" +
        (filters.year === 0
      ? "Semua-Periode"
      : filters.year + "-" + (filters.period || "semua")) +
    ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
document.addEventListener("click", (event) => {
  const el = event.target.closest("[data-a]");
  if (!el) return;
  if (busy) {
    if (el.dataset.a.startsWith("nav:"))
      nextPage = Number(el.dataset.a.split(":")[1]);
    return;
  }
  const [a, v] = el.dataset.a.split(":");
  const i = +v;
  run(async () => {
    switch (a) {
      case "logout":
        return api("logout");
      case "retry":
        return init();
      case "nav":
        return go(i);
      case "mode":
        setupMode(i);
        return analyze();
            case "reset":

        if (page === 1) {

          setupMode(mode);

        } else {

          filters = {
            ...defaults(),
            year: 0,
            period: 0
          };

        }

        return analyze();
      case "csv":
        return csv(exportRows);
      case "matrix":
        return csv(matrix("kabupaten", data.matrix, "revenue", "Wilayah"));
      case "choose":
        chosen = i;
        return renderAnalysis();
      case "expand":
        expanded = true;
        return renderAnalysis();
            case "drill":

        page = 1;
        mode = 1;

        if (filters.year === 0) {

          filters.year =
            data.regions[i].latest_year ||
            lastYear ||
            2025;

          filters.period = 0;

        }

        filters.region =
          data.regions[i].kabupaten;

        filters.hotel = "";

        $("nav .active")
          ?.classList.remove("active");

        $("nav button:nth-child(2)")
          .classList.add("active");

        return analyze();
      case "back":
        mode = 0;
        filters.region = "";
        filters.star = "";
        return analyze();
      case "page":
        pg = i;
        return bookings(true);
      case "new":
        receipt = null;
        return bookings();
      case "etl": {
        const reply = await api("etl");
        stats = reply.stats;
        result = reply.result;
        receipt = null;
        return etlPage();
      }
    }
  });
});
document.addEventListener("change", (event) => {
  const { id, value } = event.target;
  if (id === "state") {
    state = value;
    q = $("#query").value;
    pg = 1;
    return run(() => bookings(true));
  }
  if (event.target.name === "kind") {
    const fresh = value === "new";
    $("#known").disabled = $("#known").hidden = fresh;
    $("#fresh").disabled = $("#fresh").hidden = !fresh;
    $("#bookingError").textContent = "";
    return;
  }
  if (["lodging","arrival","departure","rooms"].includes(id)) return cost();
  if (!["period", "region", "star", "hotel"].includes(id) || busy) return;
  if (id === "period")
    [filters.year, filters.period] = value.split("-").map(Number);
  else {
    filters[id] = value;
    if (id !== "hotel") filters.hotel = "";
  }
  run(analyze);
});
document.addEventListener("input", (event) => {
  const el = event.target;
  if (el.id === "guest") {
    el.setCustomValidity("");
    guestList(el.value);
    const g = selectedGuest(), info = $("#contact");
    info.textContent = "Pilih tamu dari daftar.";
    if (g) run(async () => {
      try {
        const contact = await api("guest_contact",{guest_id:g[0]});
        info.textContent = g[2] + " · " + (contact.email || "Email belum tercatat");
      } catch (err) { info.textContent = err.message; }
    });
  }
  if (["arrival","departure","rooms","lodging"].includes(el.id)) cost();
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "search") {
    q = $("#query").value;
    pg = 1;
    run(() => bookings(true));
  }
  if (e.target.id === "booking") run(submitBooking);
});

// ==========================================
// VALIDASI NEGARA ASAL ADMIN
// ==========================================

document.addEventListener("input", (event) => {

  const input = event.target;

  if (input.id !== "country") return;

  const value = input.value.trim().toLowerCase();

  const valid = bookingCountries.some(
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

  if (input.id !== "country") return;

  const match = bookingCountries.find(
    country =>
      country.toLowerCase() ===
      input.value.trim().toLowerCase()
  );

  if (match) {

    input.value = match;

    input.setCustomValidity("");

  }

});
