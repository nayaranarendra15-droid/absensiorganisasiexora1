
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

// Validasi ID
if ($id_anggota <= 0) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "ID anggota tidak valid."
    ]);

    exit;
}

// Hapus data anggota
$sql = "DELETE FROM anggota WHERE id_anggota = ?";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $id_anggota);

if ($stmt->execute()) {
    if ($stmt->affected_rows > 0) {
        echo json_encode([
            "status" => "success",
            "message" => "Anggota berhasil dihapus."
        ]);
    } else {
        http_response_code(404);

        echo json_encode([
            "status" => "error",
            "message" => "Data anggota tidak ditemukan."
        ]);
    }
} else {
    http_response_code(500);

    echo json_encode([
        "status" => "error",
        "message" => "Gagal menghapus data anggota."
    ]);
}

$stmt->close();
$conn->close();
?>
