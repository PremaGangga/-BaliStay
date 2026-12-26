-- Migrasi tambahan untuk instalasi awal dan instalasi yang sudah berisi transaksi.
-- ID tamu awal pada versi 1 dibuat manual. Lanjutkan dari ID tertinggi.
CREATE SEQUENCE IF NOT EXISTS tamu_web_seq;
SELECT setval('tamu_web_seq', greatest((SELECT coalesce(max(id_tamu),0) FROM tamu),
                                      (SELECT last_value FROM tamu_web_seq)),true);
CREATE TABLE IF NOT EXISTS kontak_web (
    id_tamu integer PRIMARY KEY REFERENCES tamu,
    email text NOT NULL,
    identitas text UNIQUE NOT NULL
);
CREATE TABLE IF NOT EXISTS pesanan_web (
    id_reservasi integer PRIMARY KEY REFERENCES reservasi,
    kode text UNIQUE NOT NULL,
    kamar smallint NOT NULL CHECK(kamar BETWEEN 1 AND 5),
    orang smallint NOT NULL CHECK(orang BETWEEN 1 AND 10),
    dibuat timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_menginap ON reservasi(id_akomodasi,tanggal_checkin);

-- Kolom rating lama tetap dibaca, termasuk penilaian setelah check-out.
ALTER TABLE pesanan_web
    ADD COLUMN IF NOT EXISTS rating smallint CHECK (rating BETWEEN 1 AND 5),
    ADD COLUMN IF NOT EXISTS waktu_rating timestamptz,
    ALTER COLUMN orang DROP NOT NULL;

CREATE TABLE IF NOT EXISTS rating_akomodasi (
    id_rating bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_akomodasi integer NOT NULL REFERENCES akomodasi,
    visitor_id uuid NOT NULL,
    rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
    waktu_rating timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id_akomodasi, visitor_id)
);

-- Skor awal mewakili 10 penilaian simulasi untuk setiap penginapan.
CREATE OR REPLACE VIEW skor_penginapan AS
WITH suara AS (
    SELECT id_akomodasi, rating FROM rating_akomodasi
    UNION ALL
    SELECT r.id_akomodasi, w.rating FROM pesanan_web w
      JOIN reservasi r USING (id_reservasi) WHERE w.rating IS NOT NULL
)
SELECT a.id_akomodasi,
       round(((CASE a.id_akomodasi WHEN 1 THEN 48 WHEN 7 THEN 49 WHEN 3 THEN 47
               ELSE 43 + (a.id_akomodasi % 7) END) + coalesce(sum(s.rating),0))::numeric
              / (10 + count(s.rating)), 1) AS skor
FROM akomodasi a LEFT JOIN suara s USING (id_akomodasi)
GROUP BY a.id_akomodasi;
