<?php
// Endpoint untuk memproses keputusan admin atas peminjaman/pengembalian.
require '../config/koneksi.php';
require '../includes/fungsi.php';
harus_admin();
$id = (int)($_POST['id'] ?? 0);
$aksi = $_POST['aksi'] ?? '';
$catatan = trim($_POST['catatan'] ?? '');
$stmt = mysqli_prepare($koneksi, "SELECT user_id,barang_id,jumlah,status FROM peminjaman WHERE id=?");
mysqli_stmt_bind_param($stmt, "i", $id);
mysqli_stmt_execute($stmt);
$p = mysqli_fetch_assoc(mysqli_stmt_get_result($stmt));
if (!$p) exit('Data peminjaman tidak ditemukan.');

// Persetujuan mengurangi stok tersedia di dalam transaksi agar stok tidak minus.
if ($aksi === 'setuju' && $p['status'] === 'Menunggu') {
    $cek = mysqli_prepare($koneksi, "SELECT stok_tersedia FROM barang WHERE id=?");
    mysqli_stmt_bind_param($cek, "i", $p['barang_id']);
    mysqli_stmt_execute($cek);
    $b = mysqli_fetch_assoc(mysqli_stmt_get_result($cek));
    if ($b && $b['stok_tersedia'] >= $p['jumlah']) {
        mysqli_begin_transaction($koneksi);
        try {
            $up = mysqli_prepare($koneksi, "UPDATE barang SET stok_tersedia=stok_tersedia-? WHERE id=? AND stok_tersedia>=?");
            mysqli_stmt_bind_param($up, "iii", $p['jumlah'], $p['barang_id'], $p['jumlah']);
            mysqli_stmt_execute($up);
            if (mysqli_stmt_affected_rows($up) !== 1) throw new Exception('Stok berubah.');
            $pin = mysqli_prepare($koneksi, "UPDATE peminjaman SET status='Disetujui',catatan_admin=? WHERE id=?");
            mysqli_stmt_bind_param($pin, "si", $catatan, $id);
            mysqli_stmt_execute($pin);
            mysqli_commit($koneksi);
            notifikasi($koneksi, $p['user_id'], 'Peminjaman disetujui. Silakan ambil barang.');
        } catch (Throwable $e) {
            mysqli_rollback($koneksi);
        }
    } else notifikasi($koneksi, $p['user_id'], 'Peminjaman belum dapat disetujui karena stok tidak cukup.');
} elseif ($aksi === 'tolak' && $p['status'] === 'Menunggu') {
    // Penolakan menyimpan alasan dan mengirim notifikasi kepada peminjam.
    $up = mysqli_prepare($koneksi, "UPDATE peminjaman SET status='Ditolak',catatan_admin=? WHERE id=?");
    mysqli_stmt_bind_param($up, "si", $catatan, $id);
    mysqli_stmt_execute($up);
    notifikasi($koneksi, $p['user_id'], 'Peminjaman ditolak. Catatan: ' . $catatan);
} elseif ($aksi === 'diambil' && $p['status'] === 'Disetujui') {
    // Tandai barang benar-benar sudah diserahkan kepada mahasiswa.
    $up = mysqli_prepare($koneksi, "UPDATE peminjaman SET status='Dipinjam' WHERE id=?");
    mysqli_stmt_bind_param($up, "i", $id);
    mysqli_stmt_execute($up);
    notifikasi($koneksi, $p['user_id'], 'Barang sudah dicatat sebagai dipinjam.');
} elseif ($aksi === 'periksa' && $p['status'] === 'Menunggu Pemeriksaan') {
    // Admin memeriksa kondisi yang dilaporkan sebelum menutup transaksi.
    $kondisi = $_POST['kondisi'] ?? 'Baik';
    if (!in_array($kondisi, ['Baik', 'Rusak', 'Tidak Lengkap'], true)) $kondisi = 'Baik';
    $up1 = mysqli_prepare($koneksi, "UPDATE pengembalian SET kondisi=?,catatan=? WHERE peminjaman_id=?");
    mysqli_stmt_bind_param($up1, "ssi", $kondisi, $catatan, $id);
    mysqli_stmt_execute($up1);
    if ($kondisi === 'Baik') {
        mysqli_begin_transaction($koneksi);
        try {
            $up2 = mysqli_prepare($koneksi, "UPDATE peminjaman SET status='Selesai',catatan_admin=? WHERE id=?");
            mysqli_stmt_bind_param($up2, "si", $catatan, $id);
            mysqli_stmt_execute($up2);
            $stok = mysqli_prepare($koneksi, "UPDATE barang SET stok_tersedia=LEAST(stok,stok_tersedia+?) WHERE id=?");
            mysqli_stmt_bind_param($stok, "ii", $p['jumlah'], $p['barang_id']);
            mysqli_stmt_execute($stok);
            mysqli_commit($koneksi);
            notifikasi($koneksi, $p['user_id'], 'Barang dikembalikan dalam kondisi baik. Transaksi selesai.');
        } catch (Throwable $e) {
            mysqli_rollback($koneksi);
        }
    } else {
        $up2 = mysqli_prepare($koneksi, "UPDATE peminjaman SET status='Tidak Sesuai',catatan_admin=? WHERE id=?");
        mysqli_stmt_bind_param($up2, "si", $catatan, $id);
        mysqli_stmt_execute($up2);
        notifikasi($koneksi, $p['user_id'], 'Kondisi barang tidak sesuai. Catatan admin: ' . $catatan);
    }
}
// Setelah pemrosesan, tampilkan lagi dashboard admin.
header('Location: index.php');
exit;
