"""Inisialisasi aman dijalankan ulang. Tabel yang sudah berisi data dipertahankan."""

import argparse
from psycopg import sql
from plotly.offline import get_plotlyjs
from db import ROOT, SRC, DW, connect
from generate_data import seed
from katalog import upgrade_catalog


def setup():
    with connect("postgres", autocommit=True) as admin:
        for name in (SRC, DW):
            if not admin.execute(
                "SELECT 1 FROM pg_database WHERE datname=%s", (name,)
            ).fetchone():
                admin.execute(
                    sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name))
                )
    with connect(SRC) as src:
        src.execute((ROOT / "sql/sumber.sql").read_text(encoding="utf8"))
        src.execute("LOCK TABLE reservasi IN EXCLUSIVE MODE")
        if not src.execute("SELECT 1 FROM akomodasi LIMIT 1").fetchone():
            seed(src)
        src.execute((ROOT / "sql/publik.sql").read_text(encoding="utf8"))
        upgrade_catalog(src)
        print(
            "Reservasi sumber:",
            src.execute("SELECT count(*) AS n FROM reservasi").fetchone()["n"],
        )
    with connect(DW) as dw:
        dw.execute((ROOT / "sql/warehouse.sql").read_text(encoding="utf8"))
        print(
            "Fakta di DW:",
            dw.execute("SELECT count(*) AS n FROM fact_reservasi").fetchone()["n"],
        )
    (ROOT / "frontend/plotly.min.js").write_text(get_plotlyjs(), encoding="utf8")
    print("Siap. Untuk pemuatan awal, buka Manajemen ETL.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--load", action="store_true", help="Langsung jalankan ETL setelah inisialisasi"
    )
    if parser.parse_args().load:
        from etl import run_etl

        setup()
        print(run_etl())
    else:
        setup()
