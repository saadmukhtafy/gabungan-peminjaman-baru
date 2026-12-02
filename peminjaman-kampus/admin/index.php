<?php
// Pastikan hanya admin yang dapat membuka dashboard pengelolaan.
require '../config/koneksi.php';
require '../includes/fungsi.php';
harus_admin();

// Ambil inventaris, transaksi, peminjam, dan bukti pengembalian untuk tabel.
$barang = mysqli_query($koneksi, "SELECT b.*,k.nama kategori FROM barang b LEFT JOIN kategori k ON b.kategori_id=k.id ORDER BY b.id DESC");
$pinjam = mysqli_query($koneksi, "SELECT p.*,u.nama nama_user,b.nama nama_barang,r.foto foto_kembali,r.lokasi FROM peminjaman p JOIN users u ON p.user_id=u.id JOIN barang b ON p.barang_id=b.id LEFT JOIN pengembalian r ON r.peminjaman_id=p.id ORDER BY p.id DESC");
?>
<!doctype html>
<html lang="id">
<meta charset="utf-8">
<title>Admin</title>

<body>
    <!-- Bagian pertama: form tambah barang dan daftar inventaris. -->
    <h2>Dashboard Admin</h2>
    <p>Selamat datang, <?= htmlspecialchars($_SESSION['nama']) ?> | <a href="../logout.php">Logout</a></p>
    <h3>Tambah Barang</h3>
    <form action="barang.php" method="post"><input type="hidden" name="aksi" value="tambah"><label>Nama barang</label><input name="nama" required><label>Kategori</label><select name="kategori_id">
            <option value="">Tanpa kategori</option><?php $kat = mysqli_query($koneksi, "SELECT * FROM kategori");
                                                    while ($k = mysqli_fetch_assoc($kat)): ?><option value="<?= $k['id'] ?>"><?= htmlspecialchars($k['nama']) ?></option><?php endwhile; ?>
        </select><label>Stok</label><input type="number" name="stok" min="0" required><button>Tambah</button></form>
    <h3>Daftar Barang</h3>
    <table border="1" cellpadding="6">
        <tr>
            <th>Barang</th>
            <th>Kategori</th>
            <th>Stok</th>
            <th>Hapus</th>
        </tr><?php while ($b = mysqli_fetch_assoc($barang)): ?><tr>
                <td><?= htmlspecialchars($b['nama']) ?></td>
                <td><?= htmlspecialchars($b['kategori'] ?? '-') ?></td>
                <td><?= $b['stok'] ?></td>
                <td>
                    <form action="barang.php" method="post"><input type="hidden" name="aksi" value="hapus"><input type="hidden" name="id" value="<?= $b['id'] ?>"><button>Hapus</button></form>
                </td>
            </tr><?php endwhile; ?>
    </table>
    <!-- Bagian kedua: permintaan pinjam dan aksi sesuai status transaksi. -->
    <h3>Permintaan dan Pengembalian</h3>
    <table border="1" cellpadding="6">
        <tr>
            <th>Peminjam</th>
            <th>Barang</th>
            <th>Jumlah</th>
            <th>Surat</th>
            <th>Status</th>
            <th>Bukti kembali</th>
            <th>Keputusan</th>
        </tr>
        <?php while ($p = mysqli_fetch_assoc($pinjam)): ?><tr>
                <td><?= htmlspecialchars($p['nama_user']) ?></td>
                <td><?= htmlspecialchars($p['nama_barang']) ?></td>
                <td><?= $p['jumlah'] ?></td>
                <td><a href="../uploads/surat/<?= rawurlencode($p['surat']) ?>" target="_blank">Lihat surat</a></td>
                <td><?= htmlspecialchars($p['status']) ?></td>
                <td><?php if ($p['foto_kembali']): ?><a href="../uploads/pengembalian/<?= rawurlencode($p['foto_kembali']) ?>" target="_blank">Foto</a><br><?= htmlspecialchars($p['lokasi'] ?? '') ?><?php endif; ?></td>
                <td>
                    <?php if ($p['status'] === 'Menunggu'): ?><form action="proses.php" method="post"><input type="hidden" name="id" value="<?= $p['id'] ?>"><input name="catatan" placeholder="Catatan (opsional)"><button name="aksi" value="setuju">Setujui</button><button name="aksi" value="tolak">Tolak</button></form>
                    <?php elseif ($p['status'] === 'Disetujui'): ?><form action="proses.php" method="post"><input type="hidden" name="id" value="<?= $p['id'] ?>"><button name="aksi" value="diambil">Barang sudah diambil</button></form>
                    <?php elseif ($p['status'] === 'Menunggu Pemeriksaan'): ?><form action="proses.php" method="post"><input type="hidden" name="id" value="<?= $p['id'] ?>"><select name="kondisi">
                                <option>Baik</option>
                                <option>Rusak</option>
                                <option>Tidak Lengkap</option>
                            </select><input name="catatan" placeholder="Catatan"><button name="aksi" value="periksa">Simpan pemeriksaan</button></form><?php endif; ?></td>
            </tr><?php endwhile; ?>
    </table>
</body>

</html>