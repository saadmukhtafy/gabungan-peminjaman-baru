<?php
// Dashboard mahasiswa hanya menampilkan data milik pengguna yang sedang login.
require '../config/koneksi.php';
require '../includes/fungsi.php';
harus_login();
if ($_SESSION['role'] !== 'mahasiswa') {
    header('Location: ../admin/index.php');
    exit;
}
$barang = mysqli_query($koneksi, "SELECT barang.*,kategori.nama AS kategori FROM barang LEFT JOIN kategori ON barang.kategori_id=kategori.id ORDER BY barang.nama");
// Prepared statement membatasi riwayat ke user_id pada session aktif.
$stmt = mysqli_prepare($koneksi, "SELECT p.*,b.nama AS nama_barang FROM peminjaman p JOIN barang b ON p.barang_id=b.id WHERE p.user_id=? ORDER BY p.id DESC");
mysqli_stmt_bind_param($stmt, "i", $_SESSION['user_id']);
mysqli_stmt_execute($stmt);
$pinjam = mysqli_stmt_get_result($stmt);
?>
<!doctype html>
<html lang="id">
<meta charset="utf-8">
<title>Dashboard Mahasiswa</title>

<body>
    <!-- Daftar barang yang tersedia dan form pengajuan peminjaman. -->
    <h2>Halo, <?= htmlspecialchars($_SESSION['nama']) ?></h2><a href="../logout.php">Logout</a>
    <h3>Daftar Barang</h3>
    <table border="1" cellpadding="6">
        <tr>
            <th>Barang</th>
            <th>Kategori</th>
            <th>Stok</th>
            <th>Kondisi</th>
        </tr>
        <?php while ($b = mysqli_fetch_assoc($barang)): ?><tr>
                <td><?= htmlspecialchars($b['nama']) ?></td>
                <td><?= htmlspecialchars($b['kategori'] ?? '-') ?></td>
                <td><?= $b['stok_tersedia'] ?></td>
                <td><?= htmlspecialchars($b['kondisi']) ?></td>
            </tr><?php endwhile; ?>
    </table>
    <h3>Ajukan Peminjaman</h3>
    <form action="pinjam.php" method="post" enctype="multipart/form-data">
        <label>Barang</label><br><select name="barang_id" required><?php mysqli_data_seek($barang, 0);
                                                                    while ($b = mysqli_fetch_assoc($barang)): if ($b['stok_tersedia'] > 0): ?><option value="<?= $b['id'] ?>"><?= htmlspecialchars($b['nama']) ?> (stok <?= $b['stok_tersedia'] ?>)</option><?php endif;
                                                                                                                                                                                                                                                                                endwhile; ?></select><br>
        <label>Jumlah</label><br><input type="number" name="jumlah" min="1" required><br>
        <label>Tanggal pinjam</label><br><input type="date" name="tanggal_pinjam" required><br>
        <label>Tanggal kembali</label><br><input type="date" name="tanggal_kembali" required><br>
        <label>Keperluan</label><br><textarea name="keperluan" required></textarea><br>
        <label>Surat peminjaman (PDF/JPG/PNG maks. 5MB)</label><br><input type="file" name="surat" required accept=".pdf,.jpg,.jpeg,.png"><br>
        <label>Gambar pendukung (opsional)</label><br><input type="file" name="gambar" accept=".pdf,.jpg,.jpeg,.png"><br><button>Kirim Pengajuan</button>
    </form>
    <!-- Riwayat dan notifikasi membantu mahasiswa memantau status pengajuan. -->
    <h3>Riwayat Peminjaman</h3>
    <table border="1" cellpadding="6">
        <tr>
            <th>Barang</th>
            <th>Jumlah</th>
            <th>Status</th>
            <th>Aksi</th>
        </tr>
        <?php while ($p = mysqli_fetch_assoc($pinjam)): ?><tr>
                <td><?= htmlspecialchars($p['nama_barang']) ?></td>
                <td><?= $p['jumlah'] ?></td>
                <td><?= htmlspecialchars($p['status']) ?><?= $p['catatan_admin'] ? ' - ' . htmlspecialchars($p['catatan_admin']) : '' ?></td>
                <td>
                    <?php if (in_array($p['status'], ['Dipinjam', 'Tidak Sesuai'], true)): ?><a href="kembali.php?id=<?= $p['id'] ?>"><?= $p['status'] === 'Tidak Sesuai' ? 'Perbarui bukti pengembalian' : 'Kembalikan barang' ?></a><?php endif; ?></td>
            </tr><?php endwhile; ?>
    </table>
    <h3>Notifikasi</h3><?php $n = mysqli_prepare($koneksi, "SELECT pesan,dibuat_at FROM notifikasi WHERE user_id=? ORDER BY id DESC");
                        mysqli_stmt_bind_param($n, "i", $_SESSION['user_id']);
                        mysqli_stmt_execute($n);
                        $notif = mysqli_stmt_get_result($n);
                        while ($x = mysqli_fetch_assoc($notif)): ?><p><?= htmlspecialchars($x['pesan']) ?> (<?= $x['dibuat_at'] ?>)</p><?php endwhile; ?>
</body>

</html>