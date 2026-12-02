USE peminjaman_kampus;
-- Jalankan satu kali pada database backend lama (yang belum punya kolom SIPB frontend).
-- Tambahkan kode/deskripsi dan pisahkan stok total dari stok yang tersedia.
ALTER TABLE barang ADD COLUMN kode VARCHAR(50) NULL UNIQUE;
ALTER TABLE barang ADD COLUMN deskripsi TEXT NULL;
ALTER TABLE barang ADD COLUMN stok_tersedia INT NOT NULL DEFAULT 0;
-- Backend lama mengurangi kolom stok saat barang disetujui.
-- Simpan nilai stok lama sebagai stok tersedia terlebih dahulu.
UPDATE barang SET stok_tersedia = stok;
-- Pulihkan stok total dengan menghitung barang yang masih dipinjam.
-- Status aktif berarti unit tersebut belum kembali ke inventaris.
UPDATE barang b
SET b.stok = b.stok + (
  SELECT COALESCE(SUM(p.jumlah),0) FROM peminjaman p
  WHERE p.barang_id=b.id AND p.status IN ('Disetujui','Dipinjam','Menunggu Pemeriksaan','Tidak Sesuai')
);
UPDATE barang SET kode = CONCAT('BRG-', LPAD(id,3,'0')) WHERE kode IS NULL OR kode='';
