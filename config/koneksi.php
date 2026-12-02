<?php
// Ubah nilai ini jika konfigurasi MySQL Laragon berbeda.
$host = "localhost";
$user = "root";
$password = "";
$database = "peminjaman_kampus";

// Semua halaman PHP memakai koneksi yang sama melalui variabel $koneksi.
$koneksi = mysqli_connect($host, $user, $password, $database);
if (!$koneksi) {
    die("Koneksi database gagal: " . mysqli_connect_error());
}
// Samakan encoding koneksi agar teks Indonesia tersimpan dengan benar.
mysqli_set_charset($koneksi, "utf8mb4");
?>
