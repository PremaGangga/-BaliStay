CREATE TABLE IF NOT EXISTS dim_waktu (
 id_waktu integer PRIMARY KEY,
 tanggal date NOT NULL UNIQUE,
 bulan integer NOT NULL CHECK (bulan BETWEEN 1 AND 12),
 tahun integer NOT NULL
);
CREATE TABLE IF NOT EXISTS dim_tamu (
 id_tamu integer PRIMARY KEY, nama_tamu text NOT NULL, negara_asal text NOT NULL
);
CREATE TABLE IF NOT EXISTS dim_akomodasi (
 id_akomodasi integer PRIMARY KEY, nama text NOT NULL,
 kabupaten text NOT NULL, kelas_bintang smallint NOT NULL
);
-- Grain satu reservasi. ID dari sumber juga menjadi kunci pencegah duplikasi.
CREATE TABLE IF NOT EXISTS fact_reservasi (
 id_reservasi integer PRIMARY KEY,
 id_waktu integer NOT NULL REFERENCES dim_waktu,
 id_tamu integer NOT NULL REFERENCES dim_tamu,
 id_akomodasi integer NOT NULL REFERENCES dim_akomodasi,
 jumlah_malam integer NOT NULL CHECK(jumlah_malam>0),
 total_bayar bigint NOT NULL CHECK(total_bayar>0)
);
CREATE INDEX IF NOT EXISTS ix_waktu ON fact_reservasi(id_waktu);
CREATE TABLE IF NOT EXISTS log_etl (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 waktu timestamptz NOT NULL DEFAULT clock_timestamp(),
 sumber integer NOT NULL, baru integer NOT NULL, dilewati integer NOT NULL,
 gagal integer NOT NULL, status text NOT NULL
);
CREATE OR REPLACE VIEW analisis AS
SELECT f.id_reservasi, f.id_tamu, f.id_akomodasi, f.total_bayar, f.jumlah_malam,
       w.tanggal,w.tahun,w.bulan,a.nama,a.kabupaten,a.kelas_bintang,t.negara_asal
FROM fact_reservasi f
JOIN dim_waktu w USING(id_waktu)
JOIN dim_akomodasi a USING(id_akomodasi)
JOIN dim_tamu t USING(id_tamu);
