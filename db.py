"""Dua database PostgreSQL dalam satu server. Atur koneksi lewat variabel PG*."""

import os
from pathlib import Path
import psycopg
from psycopg.rows import dict_row

ROOT = Path(__file__).resolve().parent
SRC = "bali_sumber"
DW = "bali_dw"


def connect(name, **options):
    return psycopg.connect(
        host=os.getenv("PGHOST", "127.0.0.1"),
        port=int(os.getenv("PGPORT", "5432")),
        user=os.getenv("PGUSER", "postgres"),
        password=os.getenv("PGPASSWORD", ""),
        dbname=name,
        connect_timeout=6,
        row_factory=dict_row,
        **options,
    )


def copy_rows(conn, table, rows):
    # Nama tabel berasal dari konstanta internal aplikasi.
    with conn.cursor() as cur, cur.copy(f"COPY {table} FROM STDIN") as cp:
        for row in rows:
            cp.write_row(row)
