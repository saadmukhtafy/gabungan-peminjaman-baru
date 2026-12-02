-- Buat database UTF-8 dan pilih database yang dipakai semua tabel di bawah.
CREATE DATABASE IF NOT EXISTS peminjaman_kampus CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE peminjaman_kampus;

-- Akun login; password berisi hash, bukan password teks biasa.
CREATE TABLE users (
 id INT AUTO_INCREMENT PRIMARY KEY,
 nama VARCHAR(100) NOT NULL,
 username VARCHAR(50) NOT NULL UNIQUE,
 password VARCHAR(255) NOT NULL,
 role ENUM('mahasiswa','admin') NOT NULL DEFAULT 'mahasiswa',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Kategori dipisah agar banyak barang dapat memakai kategori yang sama.
CREATE TABLE kategori (
 id INT AUTO_INCREMENT PRIMARY KEY,
 nama VARCHAR(100) NOT NULL UNIQUE
);

-- Data inventaris; stok adalah jumlah total dan stok_tersedia adalah jumlah siap dipinjam.
CREATE TABLE barang (
 id INT AUTO_INCREMENT PRIMARY KEY,
 kategori_id INT NULL,
 nama VARCHAR(100) NOT NULL,
 kode VARCHAR(50) NULL UNIQUE,
 deskripsi TEXT NULL,
 foto VARCHAR(255) NULL,
 stok INT NOT NULL DEFAULT 0,
 stok_tersedia INT NOT NULL DEFAULT 0,
 kondisi VARCHAR(100) NOT NULL DEFAULT 'Baik',
 FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE SET NULL
);

-- Pengajuan menghubungkan peminjam dan barang, serta menyimpan periode/keperluan.
CREATE TABLE peminjaman (
 id INT AUTO_INCREMENT PRIMARY KEY,
 user_id INT NOT NULL,
 barang_id INT NOT NULL,
 jumlah INT NOT NULL,
 tanggal_pinjam DATE NOT NULL,
 tanggal_kembali DATE NOT NULL,
 keperluan TEXT NOT NULL,
 surat VARCHAR(255) NOT NULL,
 gambar VARCHAR(255) NULL,
 -- Status bergerak dari Menunggu sampai Disetujui/Dipinjam lalu Selesai atau Ditolak.
 status ENUM('Menunggu','Disetujui','Ditolak','Dipinjam','Menunggu Pemeriksaan','Selesai','Tidak Sesuai') NOT NULL DEFAULT 'Menunggu',
 catatan_admin TEXT NULL,
 dibuat_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (user_id) REFERENCES users(id),
 FOREIGN KEY (barang_id) REFERENCES barang(id)
);

-- Bukti pengembalian; satu pengajuan hanya memiliki satu baris bukti yang dapat diperbarui.
CREATE TABLE pengembalian (
 id INT AUTO_INCREMENT PRIMARY KEY,
 peminjaman_id INT NOT NULL UNIQUE,
 foto VARCHAR(255) NOT NULL,
 lokasi VARCHAR(255) NOT NULL,
 kondisi ENUM('Baik','Rusak','Tidak Lengkap') NULL,
 catatan TEXT NULL,
 tanggal_upload TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (peminjaman_id) REFERENCES peminjaman(id)
);

-- Pesan yang ditujukan ke akun tertentu setelah tindakan transaksi.
CREATE TABLE notifikasi (
 id INT AUTO_INCREMENT PRIMARY KEY,
 user_id INT NOT NULL,
 pesan TEXT NOT NULL,
 dibaca TINYINT(1) NOT NULL DEFAULT 0,
 dibuat_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Data awal agar kategori dan contoh inventaris langsung tersedia.
INSERT IGNORE INTO kategori(nama) VALUES ('Elektronik'),('Peralatan'),('Lainnya'),('Ruang'),('Perlengkapan Acara');
INSERT INTO barang(kategori_id,nama,stok,stok_tersedia,kondisi,kode,deskripsi)
SELECT id,'Proyektor',5,5,'Baik','ELK-001','Proyektor untuk presentasi dan kegiatan kampus.' FROM kategori WHERE nama='Elektronik'
AND NOT EXISTS (SELECT 1 FROM barang WHERE nama='Proyektor');
INSERT INTO barang(kategori_id,nama,stok,stok_tersedia,kondisi,kode,deskripsi)
SELECT id,'Kabel HDMI',10,10,'Baik','ELK-002','Kabel HDMI untuk kebutuhan presentasi.' FROM kategori WHERE nama='Elektronik'
AND NOT EXISTS (SELECT 1 FROM barang WHERE nama='Kabel HDMI');

-- Jika database lama sudah dibuat sebelum penggabungan, jalankan ALTER berikut satu kali:
-- ALTER TABLE barang ADD COLUMN kode VARCHAR(50) NULL UNIQUE;
-- ALTER TABLE barang ADD COLUMN deskripsi TEXT NULL;
-- ALTER TABLE barang ADD COLUMN stok_tersedia INT NOT NULL DEFAULT 0;
-- UPDATE barang SET stok_tersedia = stok WHERE stok_tersedia = 0;
