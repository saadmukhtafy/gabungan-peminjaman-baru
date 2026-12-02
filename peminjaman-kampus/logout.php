<?php
// Hapus data session agar pengguna harus login kembali.
if (session_status() === PHP_SESSION_NONE) session_start();
session_unset(); session_destroy();
header('Location: login.php'); exit;
