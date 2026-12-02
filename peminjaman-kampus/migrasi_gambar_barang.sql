USE peminjaman_kampus;

-- Tambahkan kolom nama file foto; file gambarnya disimpan di uploads/barang/.
-- Jalankan satu kali jika database belum memiliki kolom foto ini.
ALTER TABLE barang ADD COLUMN foto VARCHAR(255) NULL AFTER deskripsi;
