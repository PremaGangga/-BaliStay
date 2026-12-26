# BaliStay | Reservasi pelanggan dan dashboard admin

## Pembaruan admin • Data reservasi

Buka folder hasil ekstraksi yang berisi README ini dan compose.yaml. Jalankan perintah dari folder ini agar Docker membangun versi terbaru. Gunakan nama proyek Docker yang sama dengan instalasi sebelumnya.

- Tabel menampilkan ID tamu dan negara asal pada setiap baris. Cari berdasarkan kode reservasi, ID tamu, nama, penginapan, atau negara.
- **Tamu lama** — pilih nama dan ID dari daftar. Negara dan email yang tersedia akan muncul. Tamu simulasi tanpa email tetap dapat dipilih.
- **Tamu baru** — isi nama, email, dan negara. Sistem menggunakan kembali ID bila ketiganya cocok dengan kontak yang pernah disimpan. Untuk tamu simulasi tanpa kontak, gunakan Tamu lama.
- Pilih tanggal masuk dan keluar (1–30 malam), lalu jumlah kamar (1–5). Vila dan resor hanya satu unit. Sistem menghitung tarif dan memeriksa kapasitas saat menyimpan.
- Setelah pesanan tersimpan, buka **Manajemen ETL** dan jalankan ETL. Pilih periode sesuai tanggal check-in untuk melihat perubahannya pada ringkasan.


**Kelompok 5 · Demo lokal dengan Python, Streamlit, dan PostgreSQL 16**

Halaman awal menampilkan katalog penginapan. Tamu bisa memesan tanpa akun. Tombol **Login** di kanan atas membuka akses admin. Kedua halaman memakai navigasi di atas dan satu alamat web.

| Akses | Cara masuk |
|---|---|
| Pelanggan | Buka [BaliStay](http://127.0.0.1:8501) setelah aplikasi siap |
| Admin demo | Pilih **Login**, masukkan `admin` dan kata sandi `BaliStayDemo5!` |
| Kembali ke halaman tamu | Klik **Keluar** di kanan atas dashboard |

Gunakan data fiktif. Aplikasi tidak memproses pembayaran, mengirim email, atau memesan kamar sungguhan. Gunakan hanya di laptop untuk latihan. Foto merupakan ilustrasi. Skor mencakup rating simulasi awal dan voting pengguna.

## Perubahan versi final

- Filter Hotel, Vila, Wisma, Pondok dan Resor tersedia di beranda serta pencarian. Tanggal contoh 15–17 Juli 2025. Kapasitas tiap penginapan dan tarif unik disimpan dalam tabel akomodasi. Nominal transaksi lama tetap sama.
- Buka detail penginapan untuk memberi nilai 1–5 bintang. Voting opsional dan bisa dilakukan tanpa pemesanan. Satu identitas browser menyimpan satu suara per penginapan dan dapat memperbaruinya. Identitas disimpan di localStorage. Browser lain atau penghapusan data browser dapat menghasilkan identitas baru. Ini sistem voting demo tanpa verifikasi identitas.
- Skor menggabungkan bobot 10 penilaian simulasi awal, rating pesanan lama jika ada, dan voting baru. Buka bali_sumber di pgAdmin dan jalankan `SELECT * FROM skor_penginapan ORDER BY id_akomodasi;` untuk mengecek hasilnya. Voting tidak mengubah transaksi atau menjalankan ETL.
- [pgAdmin](http://127.0.0.1:5050) disertakan lewat compose.override.yaml. Gunakan akun sebelumnya. Pada instalasi baru akun demo adalah admin@balistay.com dengan sandi `BaliPgDemo5!`. Server BaliStay memakai host `db`, port 5432, pengguna postgres dan sandi bawaan `balistay_demo_lokal` jika belum diubah. Gunakan di laptop lokal saja.

## A. Mulai dari VS Code dan Docker Desktop

1. Ekstrak ZIP ke `D:\SEMESTER 7\TBD\BaliStay-Final`. Simpan folder versi lama secara terpisah.
2. Di VS Code pilih **File → Open Folder** dan buka subfolder **BaliStay** yang berisi `compose.yaml`.
3. Buka Docker Desktop. Tunggu hingga **Engine running**. Buka **Terminal → New Terminal** di VS Code dengan PowerShell.

```powershell
Set-Location "D:\SEMESTER 7\TBD\BaliStay-Final\BaliStay"
Get-Item .\compose.yaml
docker compose -p balistay ps
```

**Kalau versi sebelumnya sudah terpasang**, gunakan Docker Desktop yang sama dan nama proyek `balistay` seperti pada perintah di atas. Cek apakah layanan lama `balistay-db-1` terlihat. Jika layanan lama berhenti, cek `docker volume ls` untuk memastikan volume `balistay_balidata` masih ada. Kalau sebelumnya mengatur `BALISTAY_PASSWORD` sendiri, gunakan nilai lama juga di folder baru. Jangan jalankan `docker compose down -v` karena opsi tersebut menghapus volume data.

Jika ingin menyimpan cadangan, jalankan blok opsional berikut saat layanan db lama aktif dan tidak ada transaksi masuk. File disimpan di drive D, di luar folder aplikasi.

```powershell
$folder = "D:\BaliStay-Backup-" + (Get-Date -Format yyyyMMdd-HHmmss)
New-Item -ItemType Directory -Path $folder
foreach ($db in @("bali_sumber","bali_dw")) {
    docker compose -p balistay exec -T db pg_dump -U postgres -Fc -d $db -f "/tmp/$db.dump"
    if ($LASTEXITCODE -ne 0) { throw "Gagal membuat cadangan $db" }
    docker compose -p balistay cp "db:/tmp/$db.dump" "$folder\$db.dump"
    if ($LASTEXITCODE -ne 0) { throw "Gagal menyalin $db" }
}
Get-ChildItem $folder
```

**Untuk versi lama maupun instalasi baru**, jalankan perintah berikut dari folder yang berisi `compose.yaml`. Proses build membutuhkan internet.

```powershell
docker compose -p balistay up --build -d
docker compose -p balistay ps
docker compose -p balistay logs -f web
```

Tunggu URL Streamlit muncul, tekan Ctrl+C untuk keluar dari tampilan log, lalu buka [http://127.0.0.1:8501](http://127.0.0.1:8501). Jika tab lama masih terbuka, muat ulang dengan Ctrl+F5.

- **Versi lama** memakai kembali database dari volume yang sama. Proses awal menambahkan tabel kontak dan bukti pesanan web. Katalog akan diperbarui saat web pertama kali dijalankan. Data awal dibuat jika tabel akomodasi kosong.
- **Instalasi baru** mulai dengan 20.000 reservasi di sumber dan warehouse kosong. Klik **Login → Manajemen ETL → Jalankan ETL → Lihat ringkasan** untuk memuat data awal. Setelah itu klik **Keluar** untuk mencoba sebagai pelanggan.
- **Ganti kata sandi admin** dengan membuat file `.env` di samping `compose.yaml`. Isi satu baris `BALISTAY_ADMIN_PASSWORD=kata_sandi_pilihanmu` dengan nilai pribadi lalu jalankan kembali perintah up. Jangan bagikan file tersebut. Sesi admin diperiksa lagi saat ada permintaan setelah 30 menit tanpa aktivitas. Memuat ulang tab bisa mengakhiri sesi.

Perintah berikut memakai nama proyek bawaan dari folder `BaliStay`. Jika folder diganti namanya, tambahkan `-p balistay` setelah `docker compose`.

| Keperluan | Perintah dari folder proyek |
|---|---|
| Lihat status | `docker compose ps` |
| Lihat log terakhir | `docker compose logs --tail 60 web` |
| Hentikan aplikasi dan database | `docker compose stop` |
| Jalankan lagi | `docker compose start` |
| Periksa kesesuaian setelah ETL | `docker compose exec web python verify.py` |
| Buka SQL sumber | `docker compose exec db psql -U postgres -d bali_sumber` |
| Buka SQL warehouse | `docker compose exec db psql -U postgres -d bali_dw` |
| ETL lewat terminal | `docker compose exec web python etl.py` |

Ketik `\q` untuk keluar dari psql. Untuk demo dari nol tanpa menghapus data latihan, buka terminal PowerShell baru dan gunakan nama proyek Docker yang belum pernah dipakai.

```powershell
$env:BALISTAY_PORT = "8502"
docker compose -p balistaydemo01 up --build -d web
```

Buka [http://127.0.0.1:8502](http://127.0.0.1:8502). Proyek bernama lain memiliki volume tersendiri. Hentikan dengan `docker compose -p balistaydemo01 stop`. Gunakan terminal lama untuk proyek awal.

## B. Alternatif dengan Python dan PostgreSQL lokal

Gunakan Python 3.11 atau 3.12, PostgreSQL 16 aktif dan akun yang bisa membuat database. Pakai server latihan. Skrip akan membuat atau memakai kembali database bernama `bali_sumber` dan `bali_dw`. Hindari nama yang sama dengan proyek lain. Jika memakai Docker pada bagian A, lewati bagian ini.

Di terminal **PowerShell** VS Code, jalankan dari folder proyek. Jika Python 3.12 yang terpasang, ganti `-3.11` dengan `-3.12`.

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:PGHOST = "127.0.0.1"
$env:PGPORT = "5432"
$env:PGUSER = "postgres"
$env:PGPASSWORD = (Get-Credential -UserName postgres -Message "Masukkan password PostgreSQL lokal").GetNetworkCredential().Password
.\.venv\Scripts\python.exe setup_db.py
.\.venv\Scripts\python.exe -m streamlit run app.py
```

Buka [http://127.0.0.1:8501](http://127.0.0.1:8501). Pada terminal baru atur kembali variabel PG di atas sebelum menjalankan perintah Python. Jalankan `setup_db.py --load` jika ingin mengisi warehouse langsung. Gunakan `verify.py` setelah ETL. Untuk mode debugger F5, pilih interpreter di folder .venv dan buat file lokal .env berisi PGHOST, PGPORT, PGUSER, PGPASSWORD pada baris terpisah dengan bentuk KUNCI=nilai. Jangan unggah .env ke Git.

## C. Demo pesanan sampai ke dashboard

1. Sebagai pelanggan, pilih **Hotel Sari** di Beranda. Untuk contoh ini atur tanggal 15–17 Juli 2025 dan 1 kamar. Pilih **Pesan sekarang**, isi nama contoh dan email seperti `prema@example.com`, lalu konfirmasi. Totalnya Rp750.000 × 2 malam × 1 kamar = Rp1.500.000.
2. Unduh bukti dan simpan kode **BS-…**. Buka **Pesanan Saya**, masukkan kode dan email yang sama. ID seperti **R20001** dipakai untuk mencari transaksi di admin.
3. Pilih **Login**. Buka **Data reservasi**. Cari ID tadi atau pilih **Menunggu**. Pesanan sudah disimpan di database sumber. Pada tahap ini grafik warehouse masih menampilkan hasil pemuatan sebelumnya.
4. Buka **Manajemen ETL → Jalankan ETL**. Periksa kolom **Baris baru**. Jalankan lagi untuk menunjukkan bahwa satu ID pesanan hanya dihitung sekali.
5. Pilih **Lihat ringkasan** dan periode Januari–Desember 2025. Pada instalasi baru dengan satu transaksi tambahan di bulan Juli, hasilnya 20.001 reservasi. Pada database lama gunakan jumlah sebelumnya ditambah satu.
6. Buka **Analisis OLAP**. Coba **Roll-up** untuk melihat pendapatan per wilayah, **Drill-down** untuk merinci penginapan dalam satu wilayah, **Slice** untuk memilih kelas bintang, dan **Pivot** untuk melihat jumlah pesanan per bulan dan negara asal. Hasil dapat diunduh sebagai CSV.
7. Jalankan `docker compose -p balistay exec web python verify.py` setelah ETL. Perintah ini membandingkan transaksi, dimensi, dan hasil agregasi. Opsi `--demo` memeriksa angka khusus data awal sebelum ada penambahan pesanan.

Contoh angka di bawah menggunakan **seluruh tahun** dari database baru dengan satu pesanan tambahan dari tamu baru.

| Tahap | Sumber | Fakta DW | Nilai reservasi di DW |
|---|---:|---:|---:|
| Instalasi baru | 20.000 | 0 | Rp0 |
| ETL awal | 20.000 | 20.000 | Rp45.600.000.000 |
| Konfirmasi pelanggan | 20.001 | 20.000 | Rp45.600.000.000 |
| ETL berikutnya | 20.001 | 20.001 | Rp45.601.500.000 |
| ETL diulang | 20.001 | 20.001 | Rp45.601.500.000 |

Satu transaksi dengan beberapa kamar tetap dihitung sebagai **satu reservasi**. Tamu unik dihitung dari ID pemesan utama. Dua pesanan web dengan nama, email dan negara yang sama menggunakan satu ID tamu. Tamu simulasi lama tidak mempunyai email sehingga identitas web pertama dicatat terpisah. Email dan kode pribadi hanya disimpan di database sumber.

Hotel, Wisma dan Pondok disewa per kamar (1–5). Vila dan Resor masing-masing hanya satu unit. Ketersediaan mengikuti malam paling penuh dalam rentang pilihan. Tanggal keluar tidak dihitung. Data historis tetap disimpan, termasuk reservasi vila atau resor yang dahulu bisa tumpang tindih. Jika ada pesanan di salah satu malam, penginapan satu unit tidak bisa dipesan lagi untuk rentang itu. Gunakan tanggal lain. Tamu utama tetap dicatat dan jumlah orang untuk transaksi baru dibiarkan kosong.

## D. Isi kode dan aliran data

| Berkas | Peran |
|---|---|
| app.py | Streamlit, pemeriksaan sesi dan pemisahan akses admin dan tamu |
| public/ | Beranda, pencarian, destinasi, formulir reservasi, bukti dan login |
| portal.py | Validasi, tarif, ketersediaan kamar, penyimpanan dan pencarian pesanan |
| sql/publik.sql | Tabel kontak_web, pesanan_web dan urutan ID untuk tamu baru |
| db.py, setup_db.py | Koneksi psycopg dan persiapan dua database, tabel serta Plotly lokal |
| generate_data.py | Pembuat data sintetis dengan seed 5005 untuk 60 penginapan, 8.000 tamu, dan 20.000 reservasi |
| sql/sumber.sql | Tabel tamu, akomodasi dan reservasi |
| sql/warehouse.sql | Skema bintang, indeks, view analisis dan log ETL |
| etl.py | Membaca snapshot sumber, mengolah tanggal, memperbarui dimensi, menyisipkan fakta baru |
| services.py | Operasi formulir, pencarian, status, kueri SQL terparameterisasi dan agregasi OLAP |
| frontend/ | Komponen lokal HTML, CSS dan JavaScript untuk navigasi atas, grafik Plotly, pivot serta CSV |
| verify.py | Pemeriksaan kesesuaian antar-database tanpa mengubah data |
| Dockerfile, compose.yaml | Layanan web, PostgreSQL 16 dan volume penyimpanan |

### Alur database

Formulir menulis ke `bali_sumber.reservasi` (notasi database.tabel). ETL membaca sumber lalu memuat dim_waktu, dim_akomodasi, dim_tamu dan fact_reservasi di bali_dw. Satu baris fakta mewakili satu reservasi. Ukurannya jumlah_malam dan total_bayar. Pendapatan diakui seluruhnya pada bulan check-in. Semua nilai uang berupa rupiah bulat. Agregasi diproses di SQL, lalu browser menyusun hasil per bulan menjadi kolom pivot.

Proses ETL memeriksa ID sumber dan ID warehouse pada setiap eksekusi. Hanya fakta baru yang disisipkan. ID unik serta transaksi database mencegah duplikasi. Dimensi diperbarui sesuai catatan sumber terbaru. Skenario ini menangani penambahan reservasi. Pengubahan atau penghapusan reservasi lama di luar aplikasi belum disinkronkan ke tabel fakta. Pada kegagalan satu proses ETL, seluruh transaksi pemuatan dibatalkan.

### Asumsi simulasi

Seluruh identitas, catatan transaksi, dan nilai pendapatan adalah data sintetis. Generator mengikuti target angka rancangan. Distribusi bulanan dan wilayah ditentukan untuk simulasi agar hasil dapat diperiksa. Tarif transaksi lama dapat berbeda dari tarif formulir karena simulasi variasi harga. Nama tamu bisa sama sehingga pemilihan menggunakan ID. Hindari penggunaan data ini untuk menyimpulkan kondisi riil pariwisata Bali. Gunakan aplikasi hanya untuk demo lokal dengan data simulasi. Kata sandi bawaan Docker bersifat khusus demo dan dapat diatur melalui BALISTAY_PASSWORD sebelum volume dibuat.

### Jika memakai data dari anggota kelompok

Siapkan database latihan yang terpisah dengan nama proyek Docker lain seperti di bagian A. Sesuaikan proses pengisian awal di `generate_data.py` atau buat importir sesuai format data dari rekan. Pertahankan nama kolom, tipe, ID unik dan relasi di `sql/sumber.sql`. Pastikan urutan ID reservasi dilanjutkan dari ID tertinggi setelah impor. Jalankan ETL dan `verify.py` untuk mengecek hasilnya. Mengubah generator saja tidak menimpa volume lama. Proyek ini belum menyediakan unggah CSV otomatis.

### Jika menemui masalah

- Docker daemon belum siap. Buka Docker Desktop dan cek `docker info`.
- Port 8501 sudah dipakai. Di PowerShell jalankan `$env:BALISTAY_PORT = "8502"` sebelum perintah Docker lalu buka port 8502.
- Koneksi PostgreSQL lokal ditolak. Periksa layanan, port, kata sandi dan izin pembuatan database. Jangan menjalankan dua jalur instalasi pada port web yang sama.
- Plotly belum tersedia. Jalankan ulang setup_db.py dengan interpreter yang sudah dipasangi requirements.txt. File plotly.min.js dihasilkan dari paket Plotly saat setup dan tidak perlu diunduh terpisah.
- Reservasi baru belum terlihat. Cek status ETL, tahun check-in dan pilihan filter. Muat ulang browser setelah ETL melalui terminal.
- Saat mengerjakan tugas, catat kontribusi tiap anggota melalui commit Git dan cantumkan penggunaan AI di laporan sesuai ketentuan dosen. Font Inter disertakan dengan lisensi OFL di frontend/OFL.txt.
