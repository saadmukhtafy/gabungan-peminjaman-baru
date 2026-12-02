<?php
// Buka session sekali saja agar fungsi autentikasi dapat membaca identitas pengguna.
if (session_status() === PHP_SESSION_NONE) session_start();

// Validasi tanggal dengan format input date, tanggal mulai hari ini atau setelahnya,
// dan tanggal kembali boleh sama dengan tanggal mulai.
function tanggal_pengajuan_valid($mulai, $kembali)
{
    if (!is_string($mulai) || !is_string($kembali)) return false;

    $tanggal_mulai = DateTimeImmutable::createFromFormat('!Y-m-d', $mulai);
    $tanggal_kembali = DateTimeImmutable::createFromFormat('!Y-m-d', $kembali);

    return $tanggal_mulai
        && $tanggal_kembali
        && $tanggal_mulai->format('Y-m-d') === $mulai
        && $tanggal_kembali->format('Y-m-d') === $kembali
        && $tanggal_mulai >= new DateTimeImmutable('today')
        && $tanggal_kembali >= $tanggal_mulai;
}

// Halaman mahasiswa/admin meminta login terlebih dahulu.
function harus_login() {
    if (!isset($_SESSION['user_id'])) {
        header("Location: ../login.php");
        exit;
    }
}

// Selain login, halaman admin memerlukan role admin di dalam session.
function harus_admin() {
    harus_login();
    if ($_SESSION['role'] !== 'admin') {
        exit("Halaman ini hanya untuk admin.");
    }
}

// Simpan pesan pemberitahuan ke tabel notifikasi milik pengguna.
function notifikasi($koneksi, $user_id, $pesan) {
    $stmt = mysqli_prepare($koneksi, "INSERT INTO notifikasi(user_id,pesan) VALUES (?,?)");
    mysqli_stmt_bind_param($stmt, "is", $user_id, $pesan);
    mysqli_stmt_execute($stmt);
}

// Validasi tipe dan ukuran file, lalu pindahkan file upload ke folder tujuan.
function simpan_file($nama_input, $folder, $wajib = true) {
    if (!isset($_FILES[$nama_input]) || $_FILES[$nama_input]['error'] === UPLOAD_ERR_NO_FILE) {
        if ($wajib) return false;
        return null;
    }
    if ($_FILES[$nama_input]['error'] !== UPLOAD_ERR_OK) return false;
    if ($_FILES[$nama_input]['size'] > 5 * 1024 * 1024) return false;

    $info = finfo_open(FILEINFO_MIME_TYPE);
    $mime = finfo_file($info, $_FILES[$nama_input]['tmp_name']);
    finfo_close($info);
    $jenis = [
        'application/pdf' => 'pdf',
        'image/jpeg' => 'jpg',
        'image/png' => 'png'
    ];
    if (!isset($jenis[$mime])) return false;

    if (!is_dir($folder)) mkdir($folder, 0775, true);
    $nama_baru = uniqid('file_', true) . '.' . $jenis[$mime];
    if (!move_uploaded_file($_FILES[$nama_input]['tmp_name'], $folder . '/' . $nama_baru)) return false;
    return $nama_baru;
}
?>
