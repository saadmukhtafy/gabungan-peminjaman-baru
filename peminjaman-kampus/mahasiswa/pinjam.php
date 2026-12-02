<?php
// Endpoint ini memproses form pengajuan peminjaman mahasiswa.
require '../config/koneksi.php';
require '../includes/fungsi.php';
harus_login();
if ($_SESSION['role'] !== 'mahasiswa') exit('Akses ditolak.');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: index.php');
    exit;
}
$barang_id = (int)($_POST['barang_id'] ?? 0);
$jumlah = (int)($_POST['jumlah'] ?? 0);
$tgl1 = $_POST['tanggal_pinjam'] ?? '';
$tgl2 = $_POST['tanggal_kembali'] ?? '';
$keperluan = trim($_POST['keperluan'] ?? '');
// Tolak tanggal, jumlah, atau data wajib yang tidak valid sebelum menyimpan apa pun.
if ($barang_id < 1 || $jumlah < 1 || !tanggal_pengajuan_valid($tgl1, $tgl2) || $keperluan === '') {
    exit('Data pengajuan tidak valid. Tanggal kembali boleh sama dengan tanggal pinjam, tetapi tidak boleh lebih awal dan tanggal pinjam tidak boleh di masa lalu. <a href="index.php">Kembali</a>');
}
$cek = mysqli_prepare($koneksi, "SELECT stok_tersedia FROM barang WHERE id=?");
mysqli_stmt_bind_param($cek, "i", $barang_id);
mysqli_stmt_execute($cek);
$b = mysqli_fetch_assoc(mysqli_stmt_get_result($cek));
if (!$b || $jumlah > $b['stok_tersedia']) exit('Stok barang tidak cukup. <a href="index.php">Kembali</a>');

// Simpan surat wajib dan gambar pendukung opsional di folder upload yang sesuai.
$surat = simpan_file('surat', '../uploads/surat');
$gambar = simpan_file('gambar', '../uploads/surat', false);
if (!$surat || (isset($_FILES['gambar']) && $_FILES['gambar']['error'] !== UPLOAD_ERR_NO_FILE && !$gambar)) exit('File tidak sesuai. Gunakan PDF/JPG/PNG maksimal 5MB. <a href="index.php">Kembali</a>');
$stmt = mysqli_prepare($koneksi, "INSERT INTO peminjaman(user_id,barang_id,jumlah,tanggal_pinjam,tanggal_kembali,keperluan,surat,gambar) VALUES (?,?,?,?,?,?,?,?)");
mysqli_stmt_bind_param($stmt, "iiisssss", $_SESSION['user_id'], $barang_id, $jumlah, $tgl1, $tgl2, $keperluan, $surat, $gambar);
if (mysqli_stmt_execute($stmt)) {
    // Buat pemberitahuan agar pengguna tahu permintaan sudah masuk.
    notifikasi($koneksi, $_SESSION['user_id'], 'Pengajuan peminjaman berhasil dikirim. Menunggu admin.');
    header('Location: index.php');
    exit;
}
echo 'Pengajuan gagal disimpan.';
