"""Verifikasi hanya-baca. Jalankan setelah ETL selesai."""

import sys
from db import connect, DW, SRC
from services import analyze, stats


def verify():
    s = stats()
    print("Sumber:", s["src"])
    print("DW    :", s["dw"])
    if s["dw"] != s["src"]:
        raise SystemExit("Belum sinkron. Jalankan ETL melalui Manajemen ETL.")
    with connect(SRC) as src, connect(DW) as dw:
        query = "SELECT id_reservasi,id_tamu,id_akomodasi,{},jumlah_malam,total_bayar FROM {} ORDER BY 1"
        source = [
            tuple(row.values())
            for row in src.execute(query.format("tanggal_checkin", "reservasi"))
        ]
        dest = [
            tuple(row.values())
            for row in dw.execute(query.format("tanggal", "analisis"))
        ]
        assert source == dest, "Perbedaan detail sumber dan tabel fakta."
        for t in ("tamu", "akomodasi"):
            fields = (
                "id_tamu,nama_tamu,negara_asal"
                if t == "tamu"
                else "id_akomodasi,nama,kabupaten,kelas_bintang"
            )
            assert (
                src.execute(f"SELECT {fields} FROM {t} ORDER BY 1").fetchall()
                == dw.execute(f"SELECT {fields} FROM dim_{t} ORDER BY 1").fetchall()
            )
    for year in s["years"]:
        data = analyze({"year": year})
        for key in ["months", "regions", "matrix", "hotels", "pivot"]:
            assert sum(r["n"] for r in data[key]) == data["totals"]["n"]
            assert sum(r["revenue"] for r in data[key]) == data["totals"]["revenue"]
    if "--demo" in sys.argv:
        data = analyze({"year": 2025})
        assert s["src"] == dict(n=20000, revenue=45600000000, nights=57000, guests=8000)
        assert len(data["months"]) == 12 and len(data["hotels"]) == 60
        july = dict(start=7, end=7, year=2025)
        assert analyze(dict(july, region="Badung"))["totals"]["revenue"] == 1960000000
        four = analyze(dict(july, star=4))
        assert (
            four["totals"]["n"],
            four["totals"]["revenue"],
            len(four["hotels"]),
        ) == (620, 1470000000, 16)
    print("LULUS: transaksi, dimensi dan hasil agregasi konsisten.")


if __name__ == "__main__":
    verify()
