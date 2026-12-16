
<?php
header("Content-Type: application/json; charset=UTF-8");

require_once "koneksi.php";
require_once "auth_admin.php";

verifyAdmin();

// Hanya menerima metode POST
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);

    echo json_encode([
        "status" => "error",
        "message" => "Metode request tidak diizinkan."
    ]);

    exit;
}

// Ambil data JSON
$input = json_decode(file_get_contents("php://input"), true);

$id_anggota = intval($input["id_anggota"] ?? 0);
$npm        = trim($input["npm"] ?? "");
$nama       = trim($input["nama"] ?? "");
$divisi     = trim($input["divisi"] ?? "");
$jabatan    = trim($input["jabatan"] ?? "");
$email      = trim($input["email"] ?? "");

// Validasi
if (
    $id_anggota <= 0 ||
    $npm === "" ||
    $nama === "" ||
    $divisi === "" ||
    $jabatan === "" ||
    $email === ""
) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Data anggota belum lengkap."
    ]);

    exit;
}

if (strlen($npm) > 10 || strlen($nama) > 100) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Panjang NPM atau nama melebihi batas."
    ]);

    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Format email tidak valid."
    ]);

    exit;
}

// Update data anggota
$sql = "UPDATE anggota
        SET npm = ?, nama = ?, divisi = ?,
            jabatan = ?, email = ?
        WHERE id_anggota = ?";

$stmt = $conn->prepare($sql);

$stmt->bind_param(
    "sssssi",
    $npm,
    $nama,
    $divisi,
    $jabatan,
    $email,
    $id_anggota
);

if ($stmt->execute()) {
    echo json_encode([
        "status" => "success",
        "message" => "Data anggota berhasil diperbarui."
    ]);
} else {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Gagal memperbarui data. Periksa NPM dan email."
    ]);
}

$stmt->close();
$conn->close();
?>
