"""Layanan pelanggan. Seluruh akses dibatasi pada database sumber."""

import re
import secrets
from datetime import date, timedelta, datetime, timezone
from uuid import UUID
from db import connect, SRC

WITA = timezone(timedelta(hours=8))
# ==========================================
# DAFTAR NEGARA
# ==========================================

COUNTRIES = [
    "Indonesia",

    # A
    "Afganistan",
    "Afrika Selatan",
    "Albania",
    "Aljazair",
    "Amerika Serikat",
    "Andorra",
    "Angola",
    "Antigua dan Barbuda",
    "Arab Saudi",
    "Argentina",
    "Armenia",
    "Australia",
    "Austria",
    "Azerbaijan",

    # B
    "Bahama",
    "Bahrain",
    "Bangladesh",
    "Barbados",
    "Belanda",
    "Belarus",
    "Belgia",
    "Belize",
    "Benin",
    "Bhutan",
    "Bolivia",
    "Bosnia dan Herzegovina",
    "Botswana",
    "Brasil",
    "Brunei Darussalam",
    "Bulgaria",
    "Burkina Faso",
    "Burundi",

    # C
    "Cabo Verde",
    "Ceko",
    "Chad",
    "Chili",

    # D
    "Denmark",
    "Djibouti",
    "Dominika",

    # E
    "Ekuador",
    "El Salvador",
    "Eritrea",
    "Estonia",
    "Eswatini",
    "Etiopia",

    # F
    "Fiji",
    "Filipina",
    "Finlandia",

    # G
    "Gabon",
    "Gambia",
    "Georgia",
    "Ghana",
    "Grenada",
    "Guatemala",
    "Guinea",
    "Guinea-Bissau",
    "Guinea Khatulistiwa",
    "Guyana",

    # H
    "Haiti",
    "Honduras",
    "Hongaria",

    # I
    "India",
    "Inggris",
    "Irak",
    "Iran",
    "Irlandia",
    "Islandia",
    "Israel",
    "Italia",

    # J
    "Jamaika",
    "Jepang",
    "Jerman",

    # K
    "Kamboja",
    "Kamerun",
    "Kanada",
    "Kazakhstan",
    "Kenya",
    "Kepulauan Marshall",
    "Kepulauan Solomon",
    "Kirgizstan",
    "Kiribati",
    "Kolombia",
    "Komoro",
    "Korea Selatan",
    "Korea Utara",
    "Kosta Rika",
    "Kroasia",
    "Kuba",
    "Kuwait",

    # L
    "Laos",
    "Latvia",
    "Lebanon",
    "Lesotho",
    "Liberia",
    "Libya",
    "Liechtenstein",
    "Lituania",
    "Luksemburg",

    # M
    "Madagaskar",
    "Makedonia Utara",
    "Maladewa",
    "Malawi",
    "Malaysia",
    "Mali",
    "Malta",
    "Maroko",
    "Mauritania",
    "Mauritius",
    "Meksiko",
    "Mesir",
    "Mikronesia",
    "Moldova",
    "Monako",
    "Mongolia",
    "Montenegro",
    "Mozambik",
    "Myanmar",

    # N
    "Namibia",
    "Nauru",
    "Nepal",
    "Niger",
    "Nigeria",
    "Nikaragua",
    "Norwegia",

    # O
    "Oman",

    # P
    "Pakistan",
    "Palau",
    "Palestina",
    "Panama",
    "Pantai Gading",
    "Papua Nugini",
    "Paraguay",
    "Peru",
    "Polandia",
    "Portugal",
    "Prancis",

    # Q
    "Qatar",

    # R
    "Republik Afrika Tengah",
    "Republik Demokratik Kongo",
    "Republik Dominika",
    "Republik Kongo",
    "Rumania",
    "Rusia",
    "Rwanda",

    # S
    "Saint Kitts dan Nevis",
    "Saint Lucia",
    "Saint Vincent dan Grenadine",
    "Samoa",
    "San Marino",
    "Sao Tome dan Principe",
    "Selandia Baru",
    "Senegal",
    "Serbia",
    "Seychelles",
    "Sierra Leone",
    "Singapura",
    "Siprus",
    "Slovakia",
    "Slovenia",
    "Somalia",
    "Spanyol",
    "Sri Lanka",
    "Sudan",
    "Sudan Selatan",
    "Suriah",
    "Suriname",
    "Swedia",
    "Swiss",

    # T
    "Tajikistan",
    "Tanzania",
    "Thailand",
    "Timor Leste",
    "Tiongkok",
    "Togo",
    "Tonga",
    "Trinidad dan Tobago",
    "Tunisia",
    "Turki",
    "Turkmenistan",
    "Tuvalu",

    # U
    "Uganda",
    "Ukraina",
    "Uni Emirat Arab",
    "Uruguay",
    "Uzbekistan",

    # V
    "Vanuatu",
    "Vatikan",
    "Venezuela",
    "Vietnam",

    # Y
    "Yaman",
    "Yordania",
    "Yunani",

    # Z
    "Zambia",
    "Zimbabwe",

    # Pilihan tambahan
    "Taiwan",
    "Kosovo",
    "Hong Kong",
    "Makau",
    "Lainnya"
]


def period(p):
    a = date.fromisoformat(p["arrival"])
    b = date.fromisoformat(p["departure"])
    rooms = int(p["rooms"])
    if not (date(2025, 1, 1) <= a < b <= date(2100, 12, 31) and (b - a).days <= 30):
        raise ValueError("Pilih 1–30 malam dengan tanggal check-out setelah check-in.")
    if not 1 <= rooms <= 5:
        raise ValueError("Pilih 1–5 kamar.")
    return a, b, rooms


def availability(c, a, b, hotel=None):
    # Tanggal keluar tidak dihitung sebagai malam inap. Pemesanan lama = satu kamar.
    return {
        r["id_akomodasi"]: r["used"]
        for r in c.execute(
            """
    SELECT id_akomodasi, max(terisi) AS used FROM (
      SELECT r.id_akomodasi, r.tanggal_checkin+d.hari AS malam, sum(coalesce(w.kamar,1)) AS terisi
      FROM reservasi r LEFT JOIN pesanan_web w USING(id_reservasi)
      CROSS JOIN LATERAL generate_series(
          greatest(0, %s::date-r.tanggal_checkin),
          least(r.jumlah_malam, %s::date-r.tanggal_checkin)-1
      ) d(hari)
      WHERE r.tanggal_checkin < %s::date
        AND r.tanggal_checkin+r.jumlah_malam > %s::date
        AND (%s::int IS NULL OR r.id_akomodasi = %s::int)
      GROUP BY r.id_akomodasi,malam
    ) daily GROUP BY id_akomodasi
    """,
            (a, b, b, a, hotel, hotel),
        )
    }


def catalog(p):
    today = datetime.now(WITA).date()
    if not p.get("arrival"):
        a = date(2025, 7, 15)
        b = a + timedelta(days=2)
    else:
        a, b, _ = period(p)
    with connect(SRC) as c:
        used = availability(c, a, b)
        visitor = UUID(p["visitor"]) if p.get("visitor") else None
        hotels = c.execute(
            """SELECT a.id_akomodasi AS id, nama, kabupaten, kelas_bintang AS star,
                      tarif, jenis_akomodasi AS jenis, jumlah_kamar,
                      s.skor::float8 AS rating, v.rating AS my_vote
               FROM akomodasi a JOIN skor_penginapan s USING(id_akomodasi)
               LEFT JOIN rating_akomodasi v ON v.id_akomodasi=a.id_akomodasi
                  AND v.visitor_id=%s
               WHERE jenis_akomodasi IN ('Hotel','Vila','Wisma','Pondok','Resor')
               ORDER BY a.id_akomodasi""", (visitor,)
        ).fetchall()
        for h in hotels:
            h["available"] = max(0, h["jumlah_kamar"] - used.get(h["id"], 0))
        return dict(
            hotels=hotels,
            arrival=a.isoformat(),
            departure=b.isoformat(),
            countries=COUNTRIES,
            today=today.isoformat(),
        )


def receipt(c, code, email):
    data = c.execute(
        """
      SELECT w.kode AS code,r.id_reservasi AS id,t.nama_tamu AS guest,a.nama AS hotel,
        a.kabupaten AS region,r.tanggal_checkin::text AS arrival,
        (r.tanggal_checkin+r.jumlah_malam)::text AS departure,r.jumlah_malam AS nights,
        w.kamar AS rooms,a.jenis_akomodasi AS jenis,r.total_bayar AS total
      FROM pesanan_web w JOIN reservasi r USING(id_reservasi)
      JOIN kontak_web k USING(id_tamu) JOIN tamu t USING(id_tamu)
      JOIN akomodasi a USING(id_akomodasi)
      WHERE w.kode=%s AND k.email=%s
    """,
        (code, email),
    ).fetchone()
    if not data:
        raise ValueError("Pesanan tidak ditemukan. Periksa kode dan email.")
    return data


def admin_receipt(c, rid):
    return c.execute("""
        SELECT id_reservasi, id_tamu, nama_tamu AS person, negara_asal AS country,
               nama AS hotel, tanggal_checkin::text AS arrival,
               (tanggal_checkin + jumlah_malam)::text AS departure,
               jumlah_malam AS nights, kamar AS rooms, total_bayar AS total
        FROM reservasi JOIN pesanan_web USING(id_reservasi)
        JOIN tamu USING(id_tamu) JOIN akomodasi USING(id_akomodasi)
        WHERE id_reservasi=%s
    """, (rid,)).fetchone()


def reserve(p, *, admin=False):
    # Hanya services.py dapat memilih ID tamu lama. Portal publik selalu memakai identitas.
    a, b, rooms = period(p)
    existing = admin and p.get("mode") == "existing"
    if existing:
        gid = int(p["guest_id"])
    else:
        name = " ".join(p["guest"].split())
        email = p["email"].strip().lower()
        country_input = p["country"].strip()

        country = next(
            (
                negara
                for negara in COUNTRIES
                if negara.casefold() == country_input.casefold()
            ),
            None
        )

        if country is None:
            raise ValueError(
                "Silakan pilih negara asal yang tersedia."
            )
        if not (
            2 <= len(name) <= 80 and any(x.isalpha() for x in name) and country in COUNTRIES
        ):
            raise ValueError("Periksa nama dan negara asal.")
        if len(email) > 160 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise ValueError("Masukkan alamat email yang valid.")
        identity = "\x1f".join([email, name.casefold(), country])
    hotel, token = int(p["hotel"]), UUID(p["token"])
    with connect(SRC) as c:
        # Kunci kapasitas per penginapan hingga transaksi selesai.
        row = c.execute(
            "SELECT tarif, jumlah_kamar, jenis_akomodasi FROM akomodasi WHERE id_akomodasi=%s FOR UPDATE", (hotel,)
        ).fetchone()
        if not row:
            raise ValueError("Penginapan tidak tersedia.")
        old = c.execute(
            "SELECT kode, id_reservasi FROM pesanan_web JOIN reservasi USING(id_reservasi) WHERE token_input=%s",
            (token,),
        ).fetchone()
        if old:
            if admin:
                return admin_receipt(c, old["id_reservasi"])
            return receipt(c, old["kode"], email)
        if row["jenis_akomodasi"] in ("Vila", "Resor") and rooms != 1:
            raise ValueError("Vila dan resor disewa sebagai satu unit.")
        if availability(c, a, b, hotel).get(hotel, 0) + rooms > row["jumlah_kamar"]:
            raise ValueError(
                "Penginapan sudah terisi. Silakan cari ulang untuk tanggal lain."
            )
        # Abaikan nominal dari browser. Gunakan tarif terkini dari PostgreSQL.
        nights = (b - a).days
        amount = row["tarif"] * nights * rooms
        if amount != int(p["quote"]):
            raise ValueError(
                "Tarif berubah. Muat ulang halaman untuk melihat harga terbaru."
            )
        if existing:
            if not c.execute("SELECT 1 FROM tamu WHERE id_tamu=%s", (gid,)).fetchone():
                raise ValueError("Tamu tidak ditemukan. Muat ulang daftar tamu.")
        else:
            c.execute("SELECT pg_advisory_xact_lock(50052)")
            person = c.execute(
                "SELECT id_tamu FROM kontak_web WHERE identitas=%s", (identity,)
            ).fetchone()
            if person:
                gid = person["id_tamu"]
            else:
                gid = c.execute(
                    "INSERT INTO tamu VALUES(nextval('tamu_web_seq'),%s,%s) RETURNING id_tamu",
                    (name, country),
                ).fetchone()["id_tamu"]
                c.execute(
                    "INSERT INTO kontak_web VALUES (%s,%s,%s)", (gid, email, identity)
                )
        rid = c.execute(
            """INSERT INTO reservasi (id_tamu,id_akomodasi,tanggal_checkin,jumlah_malam,total_bayar,token_input)
            VALUES(%s,%s,%s,%s,%s,%s) RETURNING id_reservasi""",
            (gid, hotel, a, nights, amount, token),
        ).fetchone()["id_reservasi"]
        code = "BS-" + secrets.token_hex(8).upper()
        c.execute(
            "INSERT INTO pesanan_web (id_reservasi,kode,kamar,orang) VALUES (%s,%s,%s,%s)",
            (rid, code, rooms, None),
        )
        if admin:
            return admin_receipt(c, rid)
        return receipt(c, code, email)


def vote(p):
    score = p.get("rating")
    if type(score) is not int or not 1 <= score <= 5:
        raise ValueError("Pilih 1 sampai 5 bintang.")
    hotel = int(p["hotel"])
    visitor = UUID(p["visitor"])
    with connect(SRC) as c:
        if not c.execute("SELECT 1 FROM akomodasi WHERE id_akomodasi=%s", (hotel,)).fetchone():
            raise ValueError("Penginapan tidak ditemukan.")
        c.execute("""
            INSERT INTO rating_akomodasi(id_akomodasi,visitor_id,rating)
            VALUES (%s,%s,%s)
            ON CONFLICT (id_akomodasi,visitor_id)
            DO UPDATE SET rating=excluded.rating,waktu_rating=now()
        """, (hotel, visitor, score))
        return c.execute("""
            SELECT skor::float8 AS rating, %s::int AS my_vote FROM skor_penginapan
            WHERE id_akomodasi=%s
        """, (score, hotel)).fetchone()


def public_request(p):
    action = p.get("action")
    if action == "vote":
        return vote(p)
    if action == "catalog":
        return catalog(p)
    if action == "reserve":
        return reserve(p)
    if action == "lookup":
        with connect(SRC) as c:
            return receipt(c, p["code"].strip().upper(), p["email"].strip().lower())
    raise ValueError("Akses ditolak. Silakan masuk sebagai admin.")
