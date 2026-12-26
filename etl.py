"""ETL incremental untuk sumber append-only (reservasi baru)."""

from db import connect, copy_rows, SRC, DW


def run_etl():
    total = 0
    try:
        with connect(DW) as dw, connect(SRC) as src:
            # Kunci transaksi mencegah dua proses ETL memasukkan ID yang sama.
            dw.execute("SELECT pg_advisory_xact_lock(50051)")
            src.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
            source = src.execute(
                "SELECT id_reservasi,id_tamu,id_akomodasi,tanggal_checkin,jumlah_malam,total_bayar FROM reservasi"
            ).fetchall()
            total = len(source)
            known = {
                r["id_reservasi"]
                for r in dw.execute("SELECT id_reservasi FROM fact_reservasi")
            }
            new = [r for r in source if r["id_reservasi"] not in known]
            # Dimensi diperbarui dari snapshot yang sama.
            for name, fields, key in [
                ("tamu", "id_tamu,nama_tamu,negara_asal", "id_tamu"),
                (
                    "akomodasi",
                    "id_akomodasi,nama,kabupaten,kelas_bintang",
                    "id_akomodasi",
                ),
            ]:
                data = src.execute(f"SELECT {fields} FROM {name}")
                dw.execute(
                    f"CREATE TEMP TABLE tmp_{name} (LIKE dim_{name}) ON COMMIT DROP"
                )
                copy_rows(dw, "tmp_" + name, (tuple(r.values()) for r in data))
                updates = ",".join(
                    f"{col}=excluded.{col}" for col in fields.split(",")[1:]
                )
                dw.execute(
                    f"INSERT INTO dim_{name} SELECT * FROM tmp_{name} ON CONFLICT ({key}) DO UPDATE SET {updates}"
                )
            dates = set()
            facts = []
            for row in new:
                dt = row["tanggal_checkin"]
                if row["jumlah_malam"] < 1 or row["total_bayar"] <= 0:
                    raise ValueError("Nilai reservasi tidak valid")
                key = dt.year * 10000 + dt.month * 100 + dt.day
                dates.add((key, dt, dt.month, dt.year))
                facts.append(
                    (
                        row["id_reservasi"],
                        key,
                        row["id_tamu"],
                        row["id_akomodasi"],
                        row["jumlah_malam"],
                        row["total_bayar"],
                    )
                )
            with dw.cursor() as cur:
                cur.executemany(
                    "INSERT INTO dim_waktu VALUES (%s,%s,%s,%s) ON CONFLICT DO NOTHING",
                    sorted(dates),
                )
            dw.execute(
                "CREATE TEMP TABLE tmp_fact (LIKE fact_reservasi) ON COMMIT DROP"
            )
            copy_rows(dw, "tmp_fact", facts)
            added = dw.execute(
                "INSERT INTO fact_reservasi SELECT * FROM tmp_fact ON CONFLICT (id_reservasi) DO NOTHING"
            ).rowcount
            dw.execute(
                "INSERT INTO log_etl(sumber,baru,dilewati,gagal,status) VALUES (%s,%s,%s,0,'Berhasil')",
                (total, added, total - added),
            )
            return {"baru": added, "sumber": total, "dilewati": total - added}
    except Exception:
        # Transaksi di atas dibatalkan seluruhnya. Catat kegagalan di transaksi baru.
        with connect(DW) as dw:
            dw.execute(
                "INSERT INTO log_etl(sumber,baru,dilewati,gagal,status) VALUES (%s,0,0,%s,'Gagal')",
                (total, total),
            )
        raise


if __name__ == "__main__":
    print(run_etl())
