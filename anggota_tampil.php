
<?php
header("Content-Type: application/json; charset=UTF-8");

require_once "koneksi.php";
require_once "auth_admin.php";

verifyAdmin();

$sql = "SELECT
            id_anggota,
            npm,
            nama,
            divisi,
            jabatan,
            email
        FROM anggota
        ORDER BY id_anggota DESC";

$result = $conn->query($sql);

if (!$result) {
    http_response_code(500);

    echo json_encode([
        "status" => "error",
        "message" => "Gagal mengambil data anggota."
    ]);

    exit;
}

$data = [];

while ($row = $result->fetch_assoc()) {
    $data[] = $row;
}

echo json_encode([
    "status" => "success",
    "data" => $data
]);

$conn->close();
?>
