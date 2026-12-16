
<?php
header("Content-Type: application/json; charset=UTF-8");

require_once "koneksi.php";
require_once "auth_admin.php";

verifyAdmin();


// Pastikan hanya menerima metode POST
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);

    echo json_encode([
        "status" => "error",
        "message" => "Metode request tidak diizinkan."
    ]);

    exit;
}

// Ambil data JSON dari JavaScript
$input = json_decode(file_get_contents("php://input"), true);

if (!$input) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Data yang dikirim tidak valid."
    ]);

    exit;
}

// Ambil masing-masing data
$supabase_uid = trim($input["supabase_uid"] ?? "");
$npm          = trim($input["npm"] ?? "");
$nama         = trim($input["nama"] ?? "");
$divisi       = trim($input["divisi"] ?? "");
$jabatan      = trim($input["jabatan"] ?? "");
$email        = trim($input["email"] ?? "");

// Validasi data wajib
if (
    $npm === "" ||
    $nama === "" ||
    $divisi === "" ||
    $jabatan === "" ||
    $email === ""
) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Semua data anggota wajib diisi."
    ]);

    exit;
}

// Validasi panjang NPM
if (strlen($npm) > 10) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "NPM maksimal 10 karakter."
    ]);

    exit;
}

// Validasi email
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Format email tidak valid."
    ]);

    exit;
}

// Ubah UID kosong menjadi NULL
if ($supabase_uid === "") {
    $supabase_uid = null;
}

// Simpan data menggunakan prepared statement
$sql = "INSERT INTO anggota
        (supabase_uid, npm, nama, divisi, jabatan, email)
        VALUES (?, ?, ?, ?, ?, ?)";

$stmt = $conn->prepare($sql);

$stmt->bind_param(
    "ssssss",
    $supabase_uid,
    $npm,
    $nama,
    $divisi,
    $jabatan,
    $email
);

if ($stmt->execute()) {
    echo json_encode([
        "status" => "success",
        "message" => "Anggota berhasil ditambahkan.",
        "id_anggota" => $conn->insert_id
    ]);
} else {
    http_response_code(400);

    echo json_encode([
        "status" => "error",
        "message" => "Gagal menambahkan anggota. Pastikan NPM dan email belum digunakan."
    ]);
}

$stmt->close();
$conn->close();
?>
