"""Pembaruan satu kali untuk tarif katalog dan kapasitas simulasi BaliStay."""

from datetime import date
from random import Random

from portal import availability

# Harga dalam ribuan rupiah dan kapasitas dalam kamar.
RANGES = {
    "Hotel": (350, 1500, 40, 100),
    "Vila": (700, 3000, 10, 30),
    "Wisma": (200, 500, 15, 35),
    "Pondok": (250, 650, 12, 30),
    "Resor": (1000, 5000, 60, 150),
}


def upgrade_catalog(conn):
    """Berjalan dalam transaksi setup. Abaikan katalog yang sudah diperbarui."""
    rows = conn.execute(
        """SELECT id_akomodasi, nama, tarif, kelas_bintang,
                  jenis_akomodasi, jumlah_kamar
           FROM akomodasi ORDER BY id_akomodasi FOR UPDATE"""
    ).fetchall()
    pending = [r for r in rows if not r["jenis_akomodasi"] or not r["jumlah_kamar"]]
    if pending:
        peak = availability(conn, date(2000, 1, 1), date(2102, 1, 1))
        used = {r["tarif"] for r in rows if r["jenis_akomodasi"] and r["jumlah_kamar"]}
        for row in pending:
            key = row["id_akomodasi"]
            kind = row["jenis_akomodasi"] or row["nama"].split()[0].title()
            low, high, small, large = RANGES.get(kind, (200, 1500, 15, 60))
            rng = Random(5005 + key)
            # Gunakan tarif lama bila unik dan sesuai rentang, termasuk Hotel Sari.
            price = row["tarif"]
            if price in used or not low * 1000 <= price <= high * 1000:
                target = low + (high - low) * (row["kelas_bintang"] - 0.5) / 5
                target += rng.uniform(-0.1, 0.1) * (high - low)
                candidates = [p for p in range(low, high + 1, 5) if p * 1000 not in used]
                if not candidates:
                    candidates = [p for p in range(low, high + 1) if p * 1000 not in used]
                if not candidates:
                    raise ValueError(f"Perlu memperluas rentang tarif {kind}.")
                price = 1000 * min(candidates, key=lambda p: abs(p - target))
            used.add(price)
            rooms = max(row["jumlah_kamar"] or rng.randint(small, large), peak.get(key, 0))
            conn.execute(
                """UPDATE akomodasi SET jenis_akomodasi=%s, jumlah_kamar=%s, tarif=%s
                   WHERE id_akomodasi=%s""",
                (kind, rooms, price, key),
            )
        print(f"Katalog diperbarui untuk {len(pending)} akomodasi.")
    # Pertahankan semua reservasi historis, termasuk tanggal yang bertumpang tindih.
    conn.execute("""
        UPDATE akomodasi SET jumlah_kamar=1
        WHERE jenis_akomodasi IN ('Vila','Resor') AND jumlah_kamar <> 1;
        ALTER TABLE akomodasi
          ALTER COLUMN jenis_akomodasi SET NOT NULL,
          ALTER COLUMN jumlah_kamar SET NOT NULL;
        CREATE UNIQUE INDEX IF NOT EXISTS idx_tarif_akomodasi_unik
          ON akomodasi(tarif);
    """)
