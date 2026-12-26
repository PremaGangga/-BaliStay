-- Jalankan di bali_dw setelah ETL.
SELECT count(*) AS reservasi, count(DISTINCT id_reservasi) AS id_unik,
       count(DISTINCT id_tamu) AS tamu_unik, sum(jumlah_malam) AS malam,
       sum(total_bayar) AS rupiah
FROM fact_reservasi;

-- Roll-up
SELECT tahun, bulan, kabupaten, sum(total_bayar) AS pendapatan
FROM analisis WHERE tahun=2025 GROUP BY tahun,bulan,kabupaten ORDER BY bulan,kabupaten;

-- Drill-down
SELECT nama, count(*) AS reservasi, sum(total_bayar) AS pendapatan
FROM analisis WHERE tahun=2025 AND bulan=7 AND kabupaten='Badung'
GROUP BY nama ORDER BY pendapatan DESC;

-- Slice
SELECT count(*) AS reservasi, sum(total_bayar) AS pendapatan
FROM analisis WHERE tahun=2025 AND bulan=7 AND kelas_bintang=4;

-- Pivot jumlah reservasi menurut negara dan bulan
SELECT negara_asal,
 count(*) FILTER(WHERE bulan=1) AS jan, count(*) FILTER(WHERE bulan=2) AS feb,
 count(*) FILTER(WHERE bulan=3) AS mar, count(*) FILTER(WHERE bulan=4) AS apr,
 count(*) FILTER(WHERE bulan=5) AS mei, count(*) FILTER(WHERE bulan=6) AS jun,
 count(*) FILTER(WHERE bulan=7) AS jul, count(*) FILTER(WHERE bulan=8) AS agu,
 count(*) FILTER(WHERE bulan=9) AS sep, count(*) FILTER(WHERE bulan=10) AS okt,
 count(*) FILTER(WHERE bulan=11) AS nov, count(*) FILTER(WHERE bulan=12) AS des,
 count(*) AS total
FROM analisis WHERE tahun=2025 GROUP BY negara_asal ORDER BY total DESC;
