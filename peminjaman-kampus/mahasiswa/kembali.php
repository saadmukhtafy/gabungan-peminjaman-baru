<?php
// Hanya peminjam pemilik transaksi yang dapat mengirim bukti pengembalian.
require '../config/koneksi.php';
require '../includes/fungsi.php';
harus_login();
$id = (int)($_GET['id'] ?? 0);
$stmt = mysqli_prepare($koneksi, "SELECT id FROM peminjaman WHERE id=? AND user_id=? AND status IN ('Dipinjam','Tidak Sesuai')");
mysqli_stmt_bind_param($stmt, "ii", $id, $_SESSION['user_id']);
mysqli_stmt_execute($stmt);
if (!mysqli_fetch_assoc(mysqli_stmt_get_result($stmt))) exit('Peminjaman tidak ditemukan atau belum bisa dikembalikan.');
$pesan = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    // Lokasi dan foto bukti wajib diisi sebelum status diubah.
    $lokasi = trim($_POST['lokasi'] ?? '');
    $foto = simpan_file('foto', '../uploads/pengembalian');
    if ($lokasi === '' || !$foto) $pesan = 'Lokasi dan foto wajib diisi. Foto PDF/JPG/PNG maksimal 5MB.';
    else {
        mysqli_begin_transaction($koneksi);
        try {
            // Jika bukti pernah diminta untuk diperbaiki, perbarui baris yang sama.
            $ins = mysqli_prepare($koneksi, "INSERT INTO pengembalian(peminjaman_id,foto,lokasi) VALUES (?,?,?) ON DUPLICATE KEY UPDATE foto=VALUES(foto),lokasi=VALUES(lokasi),kondisi=NULL,catatan=NULL");
            mysqli_stmt_bind_param($ins, "iss", $id, $foto, $lokasi);
            mysqli_stmt_execute($ins);
            $up = mysqli_prepare($koneksi, "UPDATE peminjaman SET status='Menunggu Pemeriksaan' WHERE id=?");
            mysqli_stmt_bind_param($up, "i", $id);
            mysqli_stmt_execute($up);
            mysqli_commit($koneksi);
            notifikasi($koneksi, $_SESSION['user_id'], 'Bukti pengembalian berhasil dikirim. Menunggu pemeriksaan admin.');
            header('Location: index.php');
            exit;
        } catch (Throwable $e) {
            mysqli_rollback($koneksi);
            $pesan = 'Pengembalian gagal diproses.';
        }
    }
}
?>
<!doctype html>
<html lang="id">
<meta charset="utf-8">
<title>Pengembalian Barang</title>

<body>
    <h2>Form Pengembalian</h2>
    <p><?= htmlspecialchars($pesan) ?></p>
    <form method="post" enctype="multipart/form-data"><label>Lokasi pengembalian</label><br><input name="lokasi" required><br><label>Foto barang</label><br><input type="file" name="foto" required accept=".pdf,.jpg,.jpeg,.png"><br><button>Kirim Bukti</button></form><a href="index.php">Kembali</a>
</body>

</html>