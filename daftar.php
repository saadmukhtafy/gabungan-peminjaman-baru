<?php
// Siapkan koneksi database dan session sebelum memproses pendaftaran.
require 'config/koneksi.php';
if (session_status() === PHP_SESSION_NONE) session_start();
$pesan = '';

// Validasi input, cegah username ganda, lalu simpan password dalam bentuk hash.
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $nama = trim($_POST['nama'] ?? '');
    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';
    if ($nama === '' || $username === '' || $password === '') {
        $pesan = 'Semua kolom harus diisi.';
    } else {
        $cek = mysqli_prepare($koneksi, "SELECT id FROM users WHERE username=?");
        mysqli_stmt_bind_param($cek, "s", $username);
        mysqli_stmt_execute($cek);
        mysqli_stmt_store_result($cek);
        if (mysqli_stmt_num_rows($cek) > 0) {
            $pesan = 'Username sudah digunakan.';
        } else {
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $stmt = mysqli_prepare($koneksi, "INSERT INTO users(nama,username,password,role) VALUES (?,?,?,'mahasiswa')");
            mysqli_stmt_bind_param($stmt, "sss", $nama, $username, $hash);
            if (mysqli_stmt_execute($stmt)) {
                header('Location: login.php?daftar=berhasil');
                exit;
            } else $pesan = 'Pendaftaran gagal.';
        }
    }
}
?>
<!doctype html>
<html lang="id">
<meta charset="utf-8">
<title>Daftar Akun</title>

<body>
    <!-- Form pendaftaran hanya membuat akun mahasiswa, bukan akun admin. -->
    <h2>Daftar Akun Mahasiswa</h2>
    <p><?= htmlspecialchars($pesan) ?></p>
    <form method="post"><label>Nama</label><br><input name="nama" required><br>
        <label>Username</label><br><input name="username" required><br>
        <label>Password</label><br><input type="password" name="password" required><br><button>Daftar</button>
    </form>
    <a href="login.php">Kembali ke login</a>
</body>

</html>