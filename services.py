"""Kueri dashboard membaca DW. Formulir dan daftar reservasi membaca sumber."""

from db import connect, SRC, DW
from etl import run_etl
from portal import reserve, COUNTRIES


def measures(conn, table):
    return conn.execute(f"""SELECT count(*) AS n, count(distinct id_tamu) AS guests,
      coalesce(sum(total_bayar),0)::bigint AS revenue,
      coalesce(sum(jumlah_malam),0)::bigint AS nights FROM {table}""").fetchone()


def stats():
    with connect(DW) as dw, connect(SRC) as src:
        dw.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        log = dw.execute(
            """SELECT to_char(waktu AT TIME ZONE 'Asia/Makassar','DD/MM/YYYY HH24:MI:SS') AS stamp,
             sumber,baru,dilewati,gagal,status FROM log_etl ORDER BY id DESC LIMIT 50"""
        ).fetchall()
        last = dw.execute(
            "SELECT tahun,bulan,kabupaten,kelas_bintang FROM analisis ORDER BY id_reservasi DESC LIMIT 1"
        ).fetchone()
        years = [
            r["y"]
            for r in src.execute(
                "SELECT DISTINCT extract(year from tanggal_checkin)::int as y FROM reservasi ORDER BY 1"
            )
        ]
        return dict(
            last=last,
            years=years,
            src=measures(src, "reservasi"),
            dw=measures(dw, "fact_reservasi"),
            log=log,
        )


def analyze(p):

    year = int(p.get("year", 2025))
    start = int(p.get("start", 1))
    end = int(p.get("end", 12))

    if not (1 <= start <= end <= 12):
        raise ValueError("Periode tidak valid.")

    with connect(DW) as dw:

        dw.execute(
            "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ"
        )

        conditions = []
        values = []

        # Tahun 0 berarti Semua Periode
        if year != 0:

            conditions.append("tahun = %s")
            values.append(year)

            conditions.append(
                "bulan BETWEEN %s AND %s"
            )

            values.extend([start, end])

        # Filter tambahan
        for key, column in [
            ("region", "kabupaten"),
            ("hotel", "id_akomodasi"),
            ("star", "kelas_bintang"),
            ("country", "negara_asal"),
        ]:

            if p.get(key):
                conditions.append(column + " = %s")
                values.append(p[key])

        # Membentuk query berdasarkan filter
        query = """
            CREATE TEMP TABLE terpilih
            ON COMMIT DROP AS
            SELECT *
            FROM analisis
        """

        if conditions:
            query += " WHERE " + " AND ".join(conditions)

        dw.execute(query, values)

        # Fungsi agregasi
        def grouped(columns):

            return dw.execute(
                f"""
                SELECT
                    {columns},
                    COUNT(*) AS n,
                    SUM(total_bayar)::bigint AS revenue
                FROM terpilih
                GROUP BY {columns}
                ORDER BY revenue DESC, 1
                """
            ).fetchall()

        # Pendapatan berdasarkan bulan dan tahun
        monthly = dw.execute("""
            SELECT
                tahun,
                bulan,
                COUNT(*) AS n,
                SUM(total_bayar)::bigint AS revenue
            FROM terpilih
            GROUP BY tahun, bulan
            ORDER BY tahun, bulan
        """).fetchall()

        # Pendapatan per wilayah
        regions = dw.execute("""
            SELECT
                kabupaten,
                COUNT(*) AS n,
                SUM(total_bayar)::bigint AS revenue,
                MAX(tahun) AS latest_year
            FROM terpilih
            GROUP BY kabupaten
            ORDER BY revenue DESC, kabupaten
        """).fetchall()

        return dict(

            totals=measures(dw, "terpilih"),

            months=monthly,

            regions=regions,

            matrix=grouped(
                "tahun, bulan, kabupaten"
            ),

            hotels=grouped(
                "nama, kabupaten, kelas_bintang"
            ),

            pivot=grouped(
                "negara_asal, tahun, bulan"
            ),

        )


def create_booking(p):
    if p.get("mode") not in ("existing", "new"):
        raise ValueError("Pilih tamu lama atau tamu baru.")
    try:
        return reserve(p, admin=True)
    except (KeyError, TypeError, AttributeError) as exc:
        raise ValueError("Data reservasi belum lengkap.") from exc


def reservations(p):
    with connect(DW) as dw, connect(SRC) as src:
        loaded = [
            r["id_reservasi"]
            for r in dw.execute("SELECT id_reservasi FROM fact_reservasi")
        ]
        term = p.get("q", "").strip()[:100].lower()
        stmt = """WITH list AS (
           SELECT id_reservasi AS id, id_tamu AS guest_id, nama_tamu AS guest,
             negara_asal AS country, nama AS hotel,
             tanggal_checkin::text AS dt,total_bayar AS amount,
             id_reservasi=ANY(%s::int[]) AS loaded
           FROM reservasi JOIN tamu USING(id_tamu) JOIN akomodasi USING(id_akomodasi)
           WHERE strpos(lower(concat('R',id_reservasi,' T',lpad(id_tamu::text,greatest(2,length(id_tamu::text)),'0'),' ',nama_tamu,' ',nama,' ',negara_asal)),%s)>0
        ) SELECT * FROM list"""
        if p.get("state") == "pending":
            stmt += " WHERE NOT loaded"
        if p.get("state") == "done":
            stmt += " WHERE loaded"
        # Satu query. Hanya enam baris dikirim ke browser.
        items = src.execute(stmt + " ORDER BY id DESC", (loaded, term)).fetchall()
        page = max(1, min(int(p.get("page", 1)), (len(items) + 5) // 6))
        return dict(total=len(items), page=page, items=items[(page - 1) * 6 : page * 6])


def request(p):
    action = p["action"]
    if action == "guest_contact":
        with connect(SRC) as src:
            return src.execute(
                "SELECT email FROM kontak_web WHERE id_tamu=%s",
                (int(p["guest_id"]),)
            ).fetchone() or {"email": None}
    if action == "add":
        return create_booking(p)
    if action == "etl":
        return dict(result=run_etl(), stats=stats())
    if action == "book":
        data = reservations(p)
        if p.get("guests"):
            data["countries"] = COUNTRIES
            with connect(SRC) as src:
                data["guests"] = [
                    [x["id_tamu"], x["nama_tamu"], x["negara_asal"]]
                    for x in src.execute("SELECT * FROM tamu ORDER BY id_tamu")
                ]
        return data
    if action == "stats":
        return stats()
    if action == "analysis":
        return analyze(p)
    if action == "init":
        with connect(SRC) as src:
            hotels = src.execute(
                "SELECT * FROM akomodasi ORDER BY id_akomodasi"
            ).fetchall()
            years = [
                r["y"]
                for r in src.execute(
                    "SELECT DISTINCT extract(year from tanggal_checkin)::int as y FROM reservasi ORDER BY 1"
                )
            ]
        return dict(hotels=hotels, years=years, stats=stats())
    raise ValueError("Permintaan tidak dikenali.")
