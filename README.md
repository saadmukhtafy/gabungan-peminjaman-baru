# gabungan-peminjaman-baru

# SIPB — Frontend + Backend PHP/MySQL (Gabungan)

Project ini menggabungkan antarmuka SIPB (`index.html`, `app.js`) dengan backend PHP native dan database MySQL. Desain HTML/JS utama dipertahankan; file `style.css` disediakan karena stylesheet frontend asli tidak ikut terkirim pada file yang diterima.

## Struktur utama
- `index.html`, `app.js`, `style.css`: antarmuka SIPB
- `api.php`: API PHP untuk login, registrasi, barang, peminjaman, dan pengembalian
- `config/koneksi.php`: koneksi MySQL
- `database.sql`: database baru beserta kategori dan barang contoh
- `migrasi_frontend.sql`: migrasi jika database backend lama sudah pernah dibuat
- `admin/`, `mahasiswa/`: halaman backend PHP lama tetap disertakan
- `uploads/`: tempat file surat, gambar, dan bukti pengembalian

## Cara menjalankan di Laragon
1. Ekstrak folder project ke `C:\laragon\www\peminjaman-kampus\`.
2. Jalankan Laragon, aktifkan Apache dan MySQL.
3. Buka phpMyAdmin atau DBeaver, lalu import `database.sql` untuk database baru.
4. Jika database `peminjaman_kampus` dari backend sebelumnya sudah ada, jangan import ulang dari awal. Jalankan `migrasi_frontend.sql` satu kali. Pastikan backup database terlebih dahulu.
5. Sesuaikan `config/koneksi.php` jika username/password MySQL berbeda.
6. Buat akun admin dengan cara:
   - Buat file sementara `buat_hash.php` di folder project, isi:
     ```php
     <?php echo password_hash('GANTI_PASSWORD_ADMIN', PASSWORD_DEFAULT);
     ```
   - Buka `http://localhost/peminjaman-kampus/buat_hash.php`, salin hash yang tampil.
   - Jalankan SQL berikut, ganti `HASH_PASSWORD` dengan hash tadi:
     ```sql
     INSERT INTO users(nama, username, password, role)
     VALUES ('Admin Kampus', 'admin', 'HASH_PASSWORD', 'admin');
     ```
   - Hapus `buat_hash.php` setelah selesai.
7. Buka `http://localhost/peminjaman-kampus/`.
8. Daftar akun mahasiswa melalui tombol **Daftar sekarang**, kemudian login.

## Cara kerja integrasi
- Login dan registrasi dikirim dari JavaScript ke `api.php`.
- PHP memeriksa akun dan menyimpan session login.
- Data barang, pengajuan, persetujuan, dan pengembalian dibaca/disimpan di MySQL.
- Password disimpan menggunakan `password_hash()` dan diperiksa dengan `password_verify()`.
- Admin hanya dapat melakukan aksi admin jika session memiliki role `admin`.
- Stok total menggunakan kolom `stok`, sedangkan stok yang bisa dipinjam menggunakan `stok_tersedia`.

## Catatan
- File CSS asli frontend tidak ada dalam berkas yang diterima, jadi `style.css` di project gabungan adalah stylesheet dasar untuk membuat antarmuka tampil responsif; tampilannya mungkin tidak identik dengan desain CSS asli.
- Sistem masih starter project pembelajaran. Sebelum penggunaan nyata, tambahkan CSRF token, validasi upload lebih ketat, audit log, dan pengaturan keamanan produksi.
- Upload dibatasi maksimal 5 MB dan tipe file yang diizinkan PDF, JPG, PNG, DOC, DOCX (foto pengembalian JPG/PNG).
