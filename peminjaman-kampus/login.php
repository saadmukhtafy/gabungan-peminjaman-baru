<?php
require 'config/koneksi.php';
if (session_status() === PHP_SESSION_NONE) session_start();
$pesan = isset($_GET['daftar']) ? 'Pendaftaran berhasil. Silakan login.' : '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = trim($_POST['username'] ?? '');
    $password = $_POST['password'] ?? '';
    $stmt = mysqli_prepare($koneksi, "SELECT id,nama,username,password,role FROM users WHERE username=?");
    mysqli_stmt_bind_param($stmt, "s", $username);
    mysqli_stmt_execute($stmt);
    $hasil = mysqli_stmt_get_result($stmt);
    $user = mysqli_fetch_assoc($hasil);
    if ($user && password_verify($password, $user['password'])) {
        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['nama'] = $user['nama'];
        $_SESSION['username'] = $user['username'];
        $_SESSION['role'] = $user['role'];
        if ($user['role'] === 'admin') header('Location: admin/index.php');
        else header('Location: mahasiswa/index.php');
        exit;
    }
    $pesan = 'Username atau password salah.';
}
?>
<!doctype html>
<html lang="id">
<meta charset="utf-8">
<title>Login</title>

<body>
    <h2>Login Sistem Peminjaman</h2>
    <p><?= htmlspecialchars($pesan) ?></p>
    <form method="post"><label>Username</label><br><input name="username" required><br>
        <label>Password</label><br><input type="password" name="password" required><br><button>Login</button>
    </form>
    <a href="daftar.php">Buat akun mahasiswa</a>
</body>

</html>