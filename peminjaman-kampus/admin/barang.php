<?php
// Aksi tambah/hapus hanya boleh dilakukan oleh admin.
require '../config/koneksi.php';
require '../includes/fungsi.php';
harus_admin();
$aksi = $_POST['aksi'] ?? '';
if ($aksi === 'tambah') {
    // Stok baru langsung tersedia seluruhnya untuk dipinjam.
    $nama = trim($_POST['nama'] ?? '');
    $stok = (int)($_POST['stok'] ?? 0);
    $kategori = ($_POST['kategori_id'] ?? '') === '' ? null : (int)$_POST['kategori_id'];
    if ($nama !== '' && $stok >= 0) {
        $stmt = mysqli_prepare($koneksi, "INSERT INTO barang(nama,stok,stok_tersedia,kategori_id) VALUES (?,?,?,?)");
        mysqli_stmt_bind_param($stmt, "siii", $nama, $stok, $stok, $kategori);
        mysqli_stmt_execute($stmt);
    }
} elseif ($aksi === 'hapus') {
    // Barang dengan riwayat transaksi tidak boleh dihapus.
    $id = (int)($_POST['id'] ?? 0);
    $stmt = mysqli_prepare($koneksi, "DELETE FROM barang WHERE id=? AND NOT EXISTS(SELECT 1 FROM peminjaman WHERE barang_id=?)");
    mysqli_stmt_bind_param($stmt, "ii", $id, $id);
    mysqli_stmt_execute($stmt);
}
// Kembali ke dashboard setelah aksi selesai.
header('Location: index.php');
exit;
