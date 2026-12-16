
<?php

function verifyAdmin() {

    // Konfigurasi Supabase
$supabaseUrl = "https://qeotginzypdrmfkabhfm.supabase.co";
$supabaseKey = "sb_publishable_X0VzApq_AMU1CWnSfJZjaA_V2KUxxHI";
$adminEmail = "nayaranarendra15@gmail.com";

    // Ambil token dari request JavaScript
    $headers = getallheaders();

    $authHeader = $headers["Authorization"]
        ?? $headers["authorization"]
        ?? $_SERVER["HTTP_AUTHORIZATION"]
        ?? "";

    if (!preg_match('/Bearer\s+(.+)/i', $authHeader, $matches)) {
        http_response_code(401);

        echo json_encode([
            "status" => "error",
            "message" => "Token login tidak ditemukan."
        ]);

        exit;
    }

    $token = trim($matches[1]);

    // Periksa token ke server Supabase
    $ch = curl_init($supabaseUrl . "/auth/v1/user");

    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);

    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        "apikey: " . $supabaseKey,
        "Authorization: Bearer " . $token
    ]);

    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);

    curl_close($ch);

    if ($response === false || $httpCode !== 200) {
        http_response_code(401);

        echo json_encode([
            "status" => "error",
            "message" => "Sesi login tidak valid."
        ]);

        exit;
    }

    $user = json_decode($response, true);

    // Pastikan akun yang mengakses adalah admin
    if (
        strtolower($user["email"] ?? "") !==
        strtolower($adminEmail)
    ) {
        http_response_code(403);

        echo json_encode([
            "status" => "error",
            "message" => "Akses hanya diperbolehkan untuk admin."
        ]);

        exit;
    }

    return $user;
}
?>
