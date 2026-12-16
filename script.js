// ========================================
// KONFIGURASI SUPABASE AUTHENTICATION
// ========================================

const SUPABASE_URL = "https://qeotginzypdrmfkabhfm.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_X0VzApq_AMU1CWnSfJZjaA_V2KUxxHI";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// Client khusus pendaftaran anggota baru agar sesi login admin tidak terganti
const supabaseSignUpClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false
        }
    }
);

// ========================================
// SISTEM ABSENSI RAPAT ANGGOTA ORGANISASI
// ========================================

const app = document.getElementById("app");

const STORAGE_KEY = "absensi_organisasi_v1";

// ========================================
// DATA AWAL (DATABASE NATIVE / LOKAL)
// ========================================

const defaultData = {
    users: [
        {
            id: 1,
            email: "nayaranarendra15@gmail.com",
            nama: "Nayara Narendra",
            role: "admin"
        },
        {
            id: 2,
            email: "anggota1@gmail.com", // Ganti dengan email anggota ke-1 Anda di Supabase
            nama: "Anggota 1",
            role: "anggota",
            npm: "2301001",
            divisi: "Media",
            jabatan: "Anggota"
        },
        {
            id: 3,
            email: "anggota2@gmail.com", // Ganti dengan email anggota ke-2 Anda di Supabase
            nama: "Anggota 2",
            role: "anggota",
            npm: "2301002",
            divisi: "Acara",
            jabatan: "Anggota"
        }
    ],

    meetings: [
        {
            id: 1,
            agenda: "Rapat Bulanan",
            tanggal: "2026-11-20",
            waktu: "19:30",
            tempat: "Sekretariat Organisasi",
            keterangan: "Rapat rutin bulanan"
        },
        {
            id: 2,
            agenda: "Evaluasi Program Kerja",
            tanggal: "2026-11-25",
            waktu: "19:30",
            tempat: "Sekretariat Organisasi",
            keterangan: "Evaluasi kegiatan organisasi"
        }
    ],

    attendance: []
};

// ========================================
// VARIABEL PROGRAM
// ========================================

let data = loadData();
let anggotaMySQL = [];
let currentUser = null;
let currentPage = "dashboard";
let selectedMeeting = null;

// ========================================
// PENYIMPANAN DATA NATIVE
// ========================================

function loadData() {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
        try {
            const parsed = JSON.parse(saved);

            // Migrasi otomatis jika data lama masih memakai field username
            if (Array.isArray(parsed.users)) {
                parsed.users = parsed.users.map(u => {
                    if (!u.email && u.username) {
                        return {
                            ...u,
                            email: u.username.includes("@")
                                ? u.username
                                : `${u.username}@exora.org`
                        };
                    }
                    return u;
                });
            }

            return parsed;
        } catch (error) {
            console.error("Data penyimpanan tidak valid:", error);
        }
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));

    return JSON.parse(JSON.stringify(defaultData));
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ========================================
// KONEKSI API MYSQL EXORA
// ========================================

const API_URL = "http://localhost/exora/api/";

async function getAdminToken() {
    const { data: sessionData, error } =
        await supabaseClient.auth.getSession();

    if (error || !sessionData.session) {
        throw new Error("Sesi login admin tidak ditemukan.");
    }

    return sessionData.session.access_token;
}


// ========================================
// FUNGSI REQUEST API
// ========================================

async function apiRequest(endpoint, method = "GET", body = null) {
    const token = await getAdminToken();

    const options = {
        method: method,
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    };

    if (body !== null) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(API_URL + endpoint, options);
    const result = await response.json();

    if (!response.ok || result.status !== "success") {
        throw new Error(
            result.message || "Terjadi kesalahan pada API."
        );
    }

    return result;
}


// ========================================
// MENGAMBIL DATA ANGGOTA DARI MYSQL
// ========================================

async function loadAnggotaMySQL() {
    const container = document.getElementById("memberTable");

    if (container) {
        container.innerHTML =
            `<p class="empty">Memuat data anggota...</p>`;
    }

    try {
        const result = await apiRequest("anggota_tampil.php");

        console.log("DATA DARI MYSQL:", result.data);

        anggotaMySQL = result.data || [];

        drawMemberTable(
            document.getElementById("searchMember")?.value || ""
        );

    } catch (error) {
        console.error("Gagal mengambil data anggota:", error);

        if (container) {
            container.innerHTML = `
                <p class="empty">
                    Gagal memuat data anggota:
                    ${escapeHTML(error.message)}
                </p>
            `;
        }
    }
}

// Mengamankan teks yang ditampilkan pada halaman
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Mengubah format tanggal
function formatDate(date) {
    if (!date) return "-";

    return new Date(date + "T00:00:00").toLocaleDateString(
        "id-ID",
        {
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}

// Mengubah tulisan status
function formatStatus(status) {
    const labels = {
        hadir: "Hadir",
        izin: "Izin",
        sakit: "Sakit",
        "tidak hadir": "Tidak Hadir"
    };

    return labels[status] || status;
}

// Tampilan badge status
function statusBadge(status) {
    const classes = {
        hadir: "status-hadir",
        izin: "status-izin",
        sakit: "status-sakit",
        "tidak hadir": "status-tidak-hadir"
    };

    return `
        <span class="status ${classes[status] || ""}">
            ${escapeHTML(formatStatus(status))}
        </span>
    `;
}

// Mengambil absensi milik anggota tertentu
function getMemberAttendance(userId) {
    return data.attendance.filter(
        item => item.userId === userId
    );
}

// ========================================
// HALAMAN LOGIN
// ========================================

function showLogin(error = "") {

    // Pilihan role awal
    let selectedRole = "admin";

    app.innerHTML = `
        <div class="login-page">

            <div class="login-card">

                <div class="login-logo">AR</div>

<h2>ABSENSI RAPAT ORGANISASI EXORA</h2>
<p class="subtitle">
    Sistem Informasi Kehadiran Anggota EXORA
</p>

                <form id="loginForm">

                    <div class="form-group">

                        <label>Login Sebagai</label>

                        <div class="role-selection">

                            <button
                                type="button"
                                class="role-option active"
                                data-role="admin"
                            >
                                <span>🛡️</span>
                                <strong>Admin</strong>
                            </button>

                            <button
                                type="button"
                                class="role-option"
                                data-role="anggota"
                            >
                                <span>👥</span>
                                <strong>Anggota</strong>
                            </button>

                        </div>

                    </div>

                    <div class="form-group">

                        <label>Email</label>

                        <input
                            type="email"
                            id="email"
                            placeholder="Masukkan email"
                            required
                        >

                    </div>

                    <div class="form-group">

                        <label>Password</label>

                        <input
                            type="password"
                            id="password"
                            placeholder="Masukkan password"
                            required
                        >

                    </div>

                    ${error ? `
                        <p class="error-message">
                            ${escapeHTML(error)}
                        </p>
                    ` : ""}

                    <button class="primary-btn" type="submit" id="loginSubmitBtn">
                        Login
                    </button>

                    <div class="login-note">



                    </div>

                </form>

            </div>

        </div>
    `;

    // Memilih Admin atau Anggota
    document.querySelectorAll("[data-role]").forEach(button => {

        button.addEventListener("click", () => {

            selectedRole = button.dataset.role;

            document.querySelectorAll("[data-role]").forEach(item => {
                item.classList.remove("active");
            });

            button.classList.add("active");

        });

    });

    // Proses login melalui Supabase Authentication
    document.getElementById("loginForm").addEventListener("submit", async function(e) {

        e.preventDefault();

        const email = document.getElementById("email").value.trim().toLowerCase();
        const password = document.getElementById("password").value;
        const submitBtn = document.getElementById("loginSubmitBtn");

        submitBtn.disabled = true;
        submitBtn.textContent = "Memproses...";

        try {
            // Autentikasi email dan password ke Supabase Auth
            const { data: authData, error: authError } = await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

            if (authError || !authData?.user) {
                const msg = (authError?.message || "").toLowerCase();
                if (msg.includes("email not confirmed")) {
                    showLogin("Email belum dikonfirmasi di Supabase Authentication!");
                } else {
                    showLogin("Email, password, atau pilihan role tidak sesuai!");
                }
                return;
            }

            const metaRole = authData.user.user_metadata?.role;

            // Cocokkan akun dengan data profil native di localStorage
            let user = data.users.find(item =>
                (item.email || "").toLowerCase() === email
            );

            if (user) {
                // Sinkronkan role jika diatur di User Metadata Supabase
                if (metaRole && user.role !== metaRole) {
                    user.role = metaRole;
                    saveData();
                }

                // Pastikan role sesuai dengan pilihan di halaman login
                if (user.role !== selectedRole) {
                    await supabaseClient.auth.signOut();
                    showLogin("Email, password, atau pilihan role tidak sesuai!");
                    return;
                }
            } else {
                // Cek role dari User Metadata Supabase jika akun baru dibuka di browser ini
                if (metaRole && metaRole !== selectedRole) {
                    await supabaseClient.auth.signOut();
                    showLogin("Email, password, atau pilihan role tidak sesuai!");
                    return;
                }

                const finalRole = metaRole || selectedRole;
                const defaultName = authData.user.user_metadata?.nama || email.split("@")[0];

                user = {
                    id: Date.now(),
                    email,
                    nama: defaultName,
                    role: finalRole,
                    ...(finalRole === "anggota" ? {
                        npm: "-",
                        divisi: "-",
                        jabatan: "Anggota"
                    } : {})
                };

                data.users.push(user);
                saveData();
            }

            // Menyimpan pengguna yang berhasil login
            currentUser = user;

            currentPage = "dashboard";
            selectedMeeting = null;

            renderLayout();

        } catch (err) {
            console.error("Kesalahan koneksi Supabase Auth:", err);
            showLogin("Gagal terhubung ke server autentikasi Supabase.");
        }

    });

}

// ========================================
// LAYOUT UTAMA
// ========================================

function renderLayout() {

    const isAdmin = currentUser.role === "admin";

    // Menu berdasarkan role
    const menus = isAdmin
        ? [
            ["dashboard", "Dashboard"],
            ["anggota", "Data Anggota"],
            ["rapat", "Data Rapat"],
            ["jadwal", "Jadwal Rapat"],
            ["absensi", "Data Absensi"],
            ["rekap", "Rekap Absensi"],
            ["laporan", "Laporan"]
        ]
        : [
            ["dashboard", "Dashboard"],
            ["jadwal", "Jadwal Rapat"],
            ["absensi", "Isi Absensi"],
            ["riwayat", "Riwayat Absensi"]
        ];

    const pageNames = {
        dashboard: "Dashboard",
        anggota: "Data Anggota",
        rapat: "Data Rapat",
        jadwal: "Jadwal Rapat",
        absensi: isAdmin ? "Data Absensi" : "Isi Absensi",
        rekap: "Rekap Absensi",
        laporan: "Laporan",
        riwayat: "Riwayat Absensi"
    };

    app.innerHTML = `

        <div class="layout">

            <aside class="sidebar">

                <div class="brand">

<h3>EXORA</h3>
<p>Sistem Absensi Rapat Organisasi</p>

                </div>

                <p class="menu-title">Menu Utama</p>

                ${menus.map(([key, label]) => `
                    <button
                        class="nav-btn ${currentPage === key ? "active" : ""}"
                        data-page="${key}"
                    >
                        ${label}
                    </button>
                `).join("")}

                <button class="logout-btn" id="logoutBtn">
                    Logout
                </button>

            </aside>

            <main class="main-area">

                <header class="topbar">

                    <h3>${pageNames[currentPage] || "Dashboard"}</h3>

                    <div class="profile">

                        ${escapeHTML(currentUser.nama)}

                        (${isAdmin ? "Admin" : "Anggota"})

                    </div>

                </header>

                <section class="content" id="pageContent"></section>

            </main>

        </div>

    `;

    // Navigasi menu
    document.querySelectorAll("[data-page]").forEach(button => {

        button.addEventListener("click", () => {

            currentPage = button.dataset.page;

            renderLayout();

        });

    });

    // Logout
    document.getElementById("logoutBtn").addEventListener("click", async () => {

        if (confirm("Apakah kamu yakin ingin logout?")) {

            await supabaseClient.auth.signOut();

            currentUser = null;
            selectedMeeting = null;
            currentPage = "dashboard";

            showLogin();

        }

    });

    renderPage();

}

// ========================================
// PENGATUR HALAMAN
// ========================================

function renderPage() {

    const content = document.getElementById("pageContent");

    if (currentUser.role === "admin") {

        switch (currentPage) {

            case "dashboard":
                content.innerHTML = adminDashboard();
                break;

            case "anggota":
                content.innerHTML = memberPage();
                break;

            case "rapat":
                content.innerHTML = meetingPage();
                break;

            case "jadwal":
                content.innerHTML = meetingSchedule(true);
                break;

            case "absensi":
                content.innerHTML = adminAttendancePage();
                break;

            case "rekap":
                content.innerHTML = recapPage();
                break;

            case "laporan":
                content.innerHTML = reportPage();
                break;

            default:
                content.innerHTML = adminDashboard();

        }

    } else {

        switch (currentPage) {

            case "dashboard":
                content.innerHTML = memberDashboard();
                break;

            case "jadwal":
                content.innerHTML = meetingSchedule(false);
                break;

            case "absensi":
                content.innerHTML = attendanceForm();
                break;

            case "riwayat":
                content.innerHTML = historyPage();
                break;

            default:
                content.innerHTML = memberDashboard();

        }

    }

    attachPageEvents();

}

// ========================================
// KOMPONEN STATISTIK
// ========================================

function statCard(title, value) {

    return `
        <div class="stat-card">

            <p>${title}</p>

            <h2>${value}</h2>

        </div>
    `;

}

function getStats(records) {

    return {

        hadir: records.filter(a => a.status === "hadir").length,

        izin: records.filter(a => a.status === "izin").length,

        sakit: records.filter(a => a.status === "sakit").length,

        tidak: records.filter(a => a.status === "tidak hadir").length

    };

}

// ========================================
// DASHBOARD ADMIN
// ========================================

function adminDashboard() {

    const stats = getStats(data.attendance);

    const recent = [...data.attendance].reverse().slice(0, 5);

    return `

        <div class="page-heading">

            <h2>Selamat Datang, ${escapeHTML(currentUser.nama)}!</h2>


        </div>

        <div class="stats-grid">

            ${statCard("Total Anggota", data.users.filter(u => u.role === "anggota").length)}

            ${statCard("Total Rapat", data.meetings.length)}

            ${statCard("Hadir", stats.hadir)}

            ${statCard("Tidak Hadir", stats.tidak)}

        </div>

        <div class="panel">

            <h3>Absensi Terbaru</h3>

            ${recent.length ? `

                <div class="table-container">

                    <table>

                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Nama</th>
                                <th>Rapat</th>
                                <th>Tanggal</th>
                                <th>Status</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${recent.map((item, index) => {

                                const user = data.users.find(u => u.id === item.userId);

                                const meeting = data.meetings.find(m => m.id === item.meetingId);

                                return `

                                    <tr>

                                        <td>${index + 1}</td>

                                        <td>${escapeHTML(user?.nama || "Anggota dihapus")}</td>

                                        <td>${escapeHTML(meeting?.agenda || "Rapat dihapus")}</td>

                                        <td>${formatDate(item.tanggal)}</td>

                                        <td>${statusBadge(item.status)}</td>

                                    </tr>

                                `;

                            }).join("")}

                        </tbody>

                    </table>

                </div>

            ` : `<p class="empty">Belum ada data absensi.</p>`}

        </div>

    `;

}

// ========================================
// DASHBOARD ANGGOTA
// ========================================

function memberDashboard() {

    const records = getMemberAttendance(currentUser.id);

    const stats = getStats(records);

    const today = new Date().toISOString().slice(0, 10);

    const upcoming = data.meetings
        .filter(m => m.tanggal >= today)
        .sort((a, b) => a.tanggal.localeCompare(b.tanggal))
        .slice(0, 3);

    return `

        <div class="page-heading">

            <h2>Selamat Datang, ${escapeHTML(currentUser.nama)}!</h2>

            <p>Berikut informasi jadwal dan kehadiran kamu.</p>

        </div>

        <div class="stats-grid">

            ${statCard("Total Hadir", stats.hadir)}

            ${statCard("Total Izin", stats.izin)}

            ${statCard("Total Sakit", stats.sakit)}

            ${statCard("Tidak Hadir", stats.tidak)}

        </div>

        <div class="panel">

            <h3>Jadwal Rapat Terdekat</h3>

            ${upcoming.length ? upcoming.map(meeting => `

                <div class="meeting-card" style="margin-bottom:15px">

                    <h3>${escapeHTML(meeting.agenda)}</h3>

                    <p>📅 ${formatDate(meeting.tanggal)}</p>

                    <p>🕒 ${escapeHTML(meeting.waktu)} WIB</p>

                    <p>📍 ${escapeHTML(meeting.tempat)}</p>

                </div>

            `).join("") : `<p class="empty">Belum ada jadwal rapat.</p>`}

        </div>

    `;

}

// ========================================
// DATA ANGGOTA
// ========================================

function memberPage() {

    return `

        <div class="page-heading">

            <h2>Data Anggota</h2>

            <p>Kelola data anggota organisasi.</p>

        </div>

        <div class="panel">

            <div class="toolbar">

                <input
                    id="searchMember"
                    placeholder="Cari nama anggota atau NPM..."
                >

                <button class="primary-btn" id="addMemberBtn">
                    + Tambah Anggota
                </button>

            </div>

            <div id="memberTable"></div>

        </div>

    `;

}

function drawMemberTable(keyword = "") {


const members = anggotaMySQL.filter(u =>
    (u.nama || "").toLowerCase().includes(keyword.toLowerCase()) ||
    (u.npm || "").toLowerCase().includes(keyword.toLowerCase()) ||
    (u.email || "").toLowerCase().includes(keyword.toLowerCase())
);


    const container = document.getElementById("memberTable");

    if (!container) return;

    container.innerHTML = members.length ? `

        <div class="table-container">

            <table>

                <thead>
                    <tr>
                        <th>No</th>
                        <th>NPM</th>
                        <th>Nama</th>
                        <th>Divisi</th>
                        <th>Jabatan</th>
                        <th>Aksi</th>
                    </tr>
                </thead>

                <tbody>

                    ${members.map((m, i) => `

                        <tr>

                            <td>${i + 1}</td>

                            <td>${escapeHTML(m.npm)}</td>

                            <td>${escapeHTML(m.nama)}</td>

                            <td>${escapeHTML(m.divisi)}</td>

                            <td>${escapeHTML(m.jabatan)}</td>

                            <td>

                                <button class="edit-btn" data-edit-member="${m.id}">
                                    Edit
                                </button>

                                <button class="danger-btn" data-delete-member="${m.id}">
                                    Hapus
                                </button>

                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>

    ` : `<p class="empty">Data anggota tidak ditemukan.</p>`;

}


function memberForm(id = null) {

    const member = id
        ? anggotaMySQL.find(u => String(u.id_anggota) === String(id))
        : null;

    if (id && !member) {
        alert("Data anggota tidak ditemukan.");
        return;
    }

    document.getElementById("pageContent").innerHTML = `

        <div class="page-heading">
            <h2>${member ? "Edit Anggota" : "Tambah Anggota"}</h2>
            <p>Masukkan informasi anggota organisasi.</p>
        </div>

        <div class="panel form-panel">
            <form id="memberForm">

                <div class="form-group">
                    <label>NPM</label>
                    <input name="npm"
                        value="${escapeHTML(member?.npm || "")}"
                        required maxlength="10">
                </div>

                <div class="form-group">
                    <label>Nama Lengkap</label>
                    <input name="nama"
                        value="${escapeHTML(member?.nama || "")}"
                        required maxlength="100">
                </div>

                <div class="form-group">
                    <label>Divisi</label>
                    <input name="divisi"
                        value="${escapeHTML(member?.divisi || "")}"
                        required>
                </div>

                <div class="form-group">
                    <label>Jabatan</label>
                    <input name="jabatan"
                        value="${escapeHTML(member?.jabatan || "")}"
                        required>
                </div>

                <div class="form-group">
                    <label>Email</label>
                    <input type="email" name="email"
                        value="${escapeHTML(member?.email || "")}"
                        required>
                </div>

                ${!member ? `
                    <div class="form-group">
                        <label>Password</label>
                        <input name="password"
                            type="password"
                            minlength="6"
                            placeholder="Minimal 6 karakter"
                            required>
                    </div>
                ` : ""}

                <div class="form-actions">

                    <button class="primary-btn"
                        type="submit"
                        id="saveMemberBtn">
                        Simpan
                    </button>

                    <button class="secondary-btn"
                        type="button"
                        id="cancelMember">
                        Batal
                    </button>

                </div>

            </form>
        </div>
    `;

    document.getElementById("memberForm").addEventListener("submit", async e => {

        e.preventDefault();

        const form = new FormData(e.target);

        const email = form.get("email").trim().toLowerCase();

        const memberData = {
            npm: form.get("npm").trim(),
            nama: form.get("nama").trim(),
            divisi: form.get("divisi").trim(),
            jabatan: form.get("jabatan").trim(),
            email: email
        };

        const duplicate = anggotaMySQL.some(u =>
            (
                (u.email || "").toLowerCase() === email ||
                (u.npm || "") === memberData.npm
            ) &&
            String(u.id_anggota) !== String(id)
        );

        if (duplicate) {
            alert("Email atau NPM sudah digunakan!");
            return;
        }

        const saveBtn = document.getElementById("saveMemberBtn");

        saveBtn.disabled = true;
        saveBtn.textContent = "Menyimpan...";

        try {

            if (member) {

                // EDIT DATA ANGGOTA DI MYSQL

                await apiRequest("anggota_edit.php", "POST", {
                    id: member.id_anggota,
                    ...memberData
                });

                alert("Data anggota berhasil diperbarui!");

            } else {

                // DAFTARKAN AKUN KE SUPABASE AUTH

                const password = form.get("password");

                const { data: signUpData, error: signUpError } =
                    await supabaseSignUpClient.auth.signUp({
                        email,
                        password,
                        options: {
                            data: {
                                nama: memberData.nama,
                                role: "anggota"
                            }
                        }
                    });

                if (signUpError) {
                    throw new Error(
                        "Gagal mendaftarkan akun Supabase: " +
                        signUpError.message
                    );
                }

                if (!signUpData.user) {
                    throw new Error(
                        "Akun Supabase belum menghasilkan ID pengguna."
                    );
                }

                // SIMPAN PROFIL ANGGOTA KE MYSQL

                await apiRequest("anggota_tambah.php", "POST", {
                    ...memberData,
                    supabase_uid: signUpData.user.id
                });

                alert("Anggota berhasil ditambahkan!");

            }

            // MUAT ULANG DATA DARI MYSQL

            await loadAnggotaMySQL();

            currentPage = "anggota";
            renderLayout();

        } catch (error) {

            console.error("Gagal menyimpan anggota:", error);

            alert("Gagal menyimpan data: " + error.message);

            saveBtn.disabled = false;
            saveBtn.textContent = "Simpan";

        }

    });

    document.getElementById("cancelMember").addEventListener("click", () => {

        currentPage = "anggota";
        renderLayout();

    });

}


// ========================================
// DATA RAPAT
// ========================================

function meetingPage() {

    return `

        <div class="page-heading">

            <h2>Data Rapat</h2>

            <p>Kelola jadwal dan informasi rapat organisasi.</p>

        </div>

        <div class="panel">

            <div class="toolbar">

                <input
                    id="searchMeeting"
                    placeholder="Cari agenda rapat..."
                >

                <button class="primary-btn" id="addMeetingBtn">
                    + Tambah Rapat
                </button>

            </div>

            <div id="meetingTable"></div>

        </div>

    `;

}

function drawMeetingTable(keyword = "") {

    const meetings = data.meetings.filter(m =>
        m.agenda.toLowerCase().includes(keyword.toLowerCase())
    );

    const container = document.getElementById("meetingTable");

    if (!container) return;

    container.innerHTML = meetings.length ? `

        <div class="table-container">

            <table>

                <thead>
                    <tr>
                        <th>No</th>
                        <th>Agenda</th>
                        <th>Tanggal</th>
                        <th>Waktu</th>
                        <th>Tempat</th>
                        <th>Aksi</th>
                    </tr>
                </thead>

                <tbody>

                    ${meetings.map((m, i) => `

                        <tr>

                            <td>${i + 1}</td>

                            <td>${escapeHTML(m.agenda)}</td>

                            <td>${formatDate(m.tanggal)}</td>

                            <td>${escapeHTML(m.waktu)}</td>

                            <td>${escapeHTML(m.tempat)}</td>

                            <td>

                                <button class="edit-btn" data-edit-meeting="${m.id}">
                                    Edit
                                </button>

                                <button class="danger-btn" data-delete-meeting="${m.id}">
                                    Hapus
                                </button>

                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>

    ` : `<p class="empty">Belum ada data rapat.</p>`;

}

function meetingForm(id = null) {

    const meeting = data.meetings.find(m => m.id === id);

    document.getElementById("pageContent").innerHTML = `

        <div class="page-heading">

            <h2>${meeting ? "Edit Rapat" : "Tambah Rapat"}</h2>

            <p>Masukkan informasi jadwal rapat.</p>

        </div>

        <div class="panel form-panel">

            <form id="meetingForm">

                <div class="form-group">
                    <label>Agenda Rapat</label>
                    <input name="agenda" value="${escapeHTML(meeting?.agenda || "")}" required>
                </div>

                <div class="form-group">
                    <label>Tanggal</label>
                    <input type="date" name="tanggal" value="${escapeHTML(meeting?.tanggal || "")}" required>
                </div>

                <div class="form-group">
                    <label>Waktu</label>
                    <input type="time" name="waktu" value="${escapeHTML(meeting?.waktu || "")}" required>
                </div>

                <div class="form-group">
                    <label>Tempat</label>
                    <input name="tempat" value="${escapeHTML(meeting?.tempat || "")}" required>
                </div>

                <div class="form-group">
                    <label>Keterangan</label>
                    <textarea name="keterangan" rows="3">${escapeHTML(meeting?.keterangan || "")}</textarea>
                </div>

                <div class="form-actions">

                    <button class="primary-btn" type="submit">
                        Simpan
                    </button>

                    <button class="secondary-btn" type="button" id="cancelMeeting">
                        Batal
                    </button>

                </div>

            </form>

        </div>

    `;

    document.getElementById("meetingForm").addEventListener("submit", e => {

        e.preventDefault();

        console.log("TOMBOL SIMPAN BERHASIL DIKLIK");

        const form = new FormData(e.target);

        const meetingData = {

            agenda: form.get("agenda").trim(),

            tanggal: form.get("tanggal"),

            waktu: form.get("waktu"),

            tempat: form.get("tempat").trim(),

            keterangan: form.get("keterangan").trim()

        };

        if (id) {

            Object.assign(
                data.meetings.find(m => m.id === id),
                meetingData
            );

        } else {

            data.meetings.push({

                id: Date.now(),

                ...meetingData

            });

        }

        saveData();

        currentPage = "rapat";

        renderLayout();

    });

    document.getElementById("cancelMeeting").addEventListener("click", () => {

        currentPage = "rapat";

        renderLayout();

    });

}

// ========================================
// JADWAL RAPAT
// ========================================

function meetingSchedule(isAdmin) {

    const meetings = [...data.meetings].sort(
        (a, b) => a.tanggal.localeCompare(b.tanggal)
    );

    return `

        <div class="page-heading">

            <h2>Jadwal Rapat</h2>

            <p>Informasi jadwal rapat organisasi.</p>

        </div>

        ${meetings.length ? `

            <div class="meeting-grid">

                ${meetings.map(m => {

                    const alreadyFilled = data.attendance.some(a =>
                        a.userId === currentUser.id &&
                        a.meetingId === m.id
                    );

                    return `

                        <div class="meeting-card">

                            <h3>${escapeHTML(m.agenda)}</h3>

                            <p>📅 ${formatDate(m.tanggal)}</p>

                            <p>🕒 ${escapeHTML(m.waktu)} WIB</p>

                            <p>📍 ${escapeHTML(m.tempat)}</p>

                            <p>${escapeHTML(m.keterangan)}</p>

                            ${!isAdmin ? `

                                <button
                                    class="primary-btn"
                                    data-fill-meeting="${m.id}"
                                    ${alreadyFilled ? "disabled" : ""}
                                >
                                    ${alreadyFilled ? "Sudah Mengisi" : "Isi Absensi"}
                                </button>

                            ` : ""}

                        </div>

                    `;

                }).join("")}

            </div>

        ` : `<div class="panel empty">Belum ada jadwal rapat.</div>`}

    `;

}

// ========================================
// FORM ABSENSI ANGGOTA
// ========================================

function attendanceForm() {

    const meeting = data.meetings.find(m => m.id === selectedMeeting);

    if (!meeting) {

        return `

            <div class="page-heading">

                <h2>Isi Absensi</h2>

                <p>Pilih rapat terlebih dahulu melalui menu Jadwal Rapat.</p>

            </div>

        `;

    }

    const existing = data.attendance.find(a =>
        a.userId === currentUser.id &&
        a.meetingId === meeting.id
    );

    return `

        <div class="page-heading">

            <h2>Absensi Rapat</h2>

            <p>Silakan isi status kehadiran kamu.</p>

        </div>

        <div class="panel form-panel">

            <h3>${escapeHTML(meeting.agenda)}</h3>

            <p style="margin:12px 0">
                📅 ${formatDate(meeting.tanggal)}
            </p>

            <p style="margin-bottom:12px">
                🕒 ${escapeHTML(meeting.waktu)} WIB
            </p>

            <p style="margin-bottom:20px">
                📍 ${escapeHTML(meeting.tempat)}
            </p>

            <p style="margin-bottom:15px">

                Nama Anggota:

                <strong>${escapeHTML(currentUser.nama)}</strong>

            </p>

            <form id="attendanceForm">

                <label>Status Kehadiran</label>

                <div class="attendance-options">

                    ${["hadir", "izin", "sakit", "tidak hadir"].map(status => `

                        <label class="attendance-option">

                            <input
                                type="radio"
                                name="status"
                                value="${status}"
                                ${existing?.status === status ? "checked" : ""}
                                required
                            >

                            ${formatStatus(status)}

                        </label>

                    `).join("")}

                </div>

                <div class="form-group">

                    <label>Keterangan</label>

                    <textarea
                        name="keterangan"
                        rows="3"
                        placeholder="Masukkan keterangan jika diperlukan"
                    >${escapeHTML(existing?.keterangan || "")}</textarea>

                </div>

                <div class="form-actions">

                    <button class="primary-btn" type="submit">
                        ${existing ? "Perbarui Absensi" : "Kirim Absensi"}
                    </button>

                    <button class="secondary-btn" type="button" id="backSchedule">
                        Kembali
                    </button>

                </div>

            </form>

        </div>

    `;

}

// ========================================
// DATA ABSENSI ADMIN
// ========================================

function adminAttendancePage() {

    return `

        <div class="page-heading">

            <h2>Data Absensi</h2>

            <p>Kelola kehadiran seluruh anggota organisasi.</p>

        </div>

        <div class="panel">

            <div class="filter-row">

                <select id="attendanceMeetingFilter">

                    <option value="">Semua Rapat</option>

                    ${data.meetings.map(m => `

                        <option value="${m.id}">
                            ${escapeHTML(m.agenda)}
                        </option>

                    `).join("")}

                </select>

            </div>

            <div id="attendanceTable"></div>

        </div>

    `;

}

function drawAttendanceTable(meetingId = "") {

    let records = data.attendance;

    if (meetingId) {

        records = records.filter(a =>
            a.meetingId === Number(meetingId)
        );

    }

    const container = document.getElementById("attendanceTable");

    if (!container) return;

    container.innerHTML = records.length ? `

        <div class="table-container">

            <table>

                <thead>
                    <tr>
                        <th>No</th>
                        <th>Nama Anggota</th>
                        <th>Agenda</th>
                        <th>Status</th>
                        <th>Keterangan</th>
                        <th>Aksi</th>
                    </tr>
                </thead>

                <tbody>

                    ${records.map((a, i) => {

                        const user = data.users.find(u => u.id === a.userId);

                        const meeting = data.meetings.find(m => m.id === a.meetingId);

                        return `

                            <tr>

                                <td>${i + 1}</td>

                                <td>${escapeHTML(user?.nama || "Anggota dihapus")}</td>

                                <td>${escapeHTML(meeting?.agenda || "Rapat dihapus")}</td>

                                <td>${statusBadge(a.status)}</td>

                                <td>${escapeHTML(a.keterangan || "-")}</td>

                                <td>

                                    <button class="edit-btn" data-edit-attendance="${a.id}">
                                        Edit
                                    </button>

                                </td>

                            </tr>

                        `;

                    }).join("")}

                </tbody>

            </table>

        </div>

    ` : `<p class="empty">Belum ada data absensi.</p>`;

}

// ========================================
// EDIT ABSENSI
// ========================================

function editAttendanceForm(id) {

    const record = data.attendance.find(a => a.id === id);

    if (!record) return;

    const user = data.users.find(u => u.id === record.userId);

    document.getElementById("pageContent").innerHTML = `

        <div class="page-heading">

            <h2>Edit Absensi</h2>

            <p>Ubah status kehadiran anggota.</p>

        </div>

        <div class="panel form-panel">

            <form id="editAttendanceForm">

                <div class="form-group">

                    <label>Nama Anggota</label>

                    <input
                        value="${escapeHTML(user?.nama || "Anggota dihapus")}"
                        disabled
                    >

                </div>

                <div class="form-group">

                    <label>Status Kehadiran</label>

                    <select name="status" required>

                        ${["hadir", "izin", "sakit", "tidak hadir"].map(s => `

                            <option
                                value="${s}"
                                ${record.status === s ? "selected" : ""}
                            >
                                ${formatStatus(s)}
                            </option>

                        `).join("")}

                    </select>

                </div>

                <div class="form-group">

                    <label>Keterangan</label>

                    <textarea name="keterangan" rows="3">${escapeHTML(record.keterangan)}</textarea>

                </div>

                <div class="form-actions">

                    <button class="primary-btn" type="submit">
                        Simpan Perubahan
                    </button>

                    <button class="secondary-btn" type="button" id="cancelEditAttendance">
                        Batal
                    </button>

                </div>

            </form>

        </div>

    `;

    document.getElementById("editAttendanceForm").addEventListener("submit", e => {

        e.preventDefault();

        const form = new FormData(e.target);

        record.status = form.get("status");

        record.keterangan = form.get("keterangan").trim();

        saveData();

        currentPage = "absensi";

        renderLayout();

    });

    document.getElementById("cancelEditAttendance").addEventListener("click", () => {

        currentPage = "absensi";

        renderLayout();

    });

}

// ========================================
// REKAP ABSENSI
// ========================================

function recapPage() {

    return `

        <div class="page-heading">

            <h2>Rekap Absensi</h2>

            <p>Ringkasan kehadiran anggota organisasi.</p>

        </div>

        <div class="panel">

            <div class="filter-row">

                <select id="recapMeetingFilter">

                    <option value="">Semua Rapat</option>

                    ${data.meetings.map(m => `

                        <option value="${m.id}">
                            ${escapeHTML(m.agenda)}
                        </option>

                    `).join("")}

                </select>

                <button class="primary-btn no-print" id="printRecap">
                    Cetak Laporan
                </button>

            </div>

            <div id="recapResult"></div>

        </div>

    `;

}

function drawRecap(meetingId = "") {

    const records = data.attendance.filter(a =>
        !meetingId || a.meetingId === Number(meetingId)
    );

    const stats = getStats(records);

    const members = data.users.filter(u => u.role === "anggota");

    const container = document.getElementById("recapResult");

    if (!container) return;

    container.innerHTML = `

        <div class="stats-grid">

            ${statCard("Hadir", stats.hadir)}

            ${statCard("Izin", stats.izin)}

            ${statCard("Sakit", stats.sakit)}

            ${statCard("Tidak Hadir", stats.tidak)}

        </div>

        <div class="table-container">

            <table>

                <thead>
                    <tr>
                        <th>No</th>
                        <th>Nama Anggota</th>
                        <th>Hadir</th>
                        <th>Izin</th>
                        <th>Sakit</th>
                        <th>Tidak Hadir</th>
                    </tr>
                </thead>

                <tbody>

                    ${members.map((m, i) => {

                        const mine = records.filter(a => a.userId === m.id);

                        const memberStats = getStats(mine);

                        return `

                            <tr>

                                <td>${i + 1}</td>

                                <td>${escapeHTML(m.nama)}</td>

                                <td>${memberStats.hadir}</td>

                                <td>${memberStats.izin}</td>

                                <td>${memberStats.sakit}</td>

                                <td>${memberStats.tidak}</td>

                            </tr>

                        `;

                    }).join("")}

                </tbody>

            </table>

        </div>

    `;

}

// ========================================
// LAPORAN ABSENSI
// ========================================

function reportPage() {

    return `

        <div class="page-heading">

            <h2>Laporan Absensi</h2>

            <p>Pratinjau laporan kehadiran rapat organisasi.</p>

        </div>

        <div class="panel">

            <div class="filter-row no-print">

                <select id="reportMeetingFilter">

                    <option value="">Pilih Rapat</option>

                    ${data.meetings.map(m => `

                        <option value="${m.id}">
                            ${escapeHTML(m.agenda)}
                        </option>

                    `).join("")}

                </select>

                <button class="primary-btn" id="printReport">
                    Cetak Laporan
                </button>

            </div>

            <div id="reportResult">

                <p class="empty">
                    Pilih rapat untuk menampilkan laporan.
                </p>

            </div>

        </div>

    `;

}

function drawReport(meetingId) {

    const container = document.getElementById("reportResult");

    if (!container) return;

    const meeting = data.meetings.find(m => m.id === Number(meetingId));

    if (!meeting) {

        container.innerHTML = `<p class="empty">Rapat tidak ditemukan.</p>`;

        return;

    }

    const records = data.attendance.filter(a =>
        a.meetingId === meeting.id
    );

    container.innerHTML = `

        <div class="report-content">

            <div style="text-align:center; margin-bottom:25px">

                <h2>ORGANISASI MAHASISWA</h2>

                <h3>LAPORAN ABSENSI RAPAT</h3>

                <hr style="margin:15px 0">

            </div>

            <p>
                <strong>Agenda:</strong>
                ${escapeHTML(meeting.agenda)}
            </p>

            <p>
                <strong>Tanggal:</strong>
                ${formatDate(meeting.tanggal)}
            </p>

            <p>
                <strong>Waktu:</strong>
                ${escapeHTML(meeting.waktu)} WIB
            </p>

            <p style="margin-bottom:20px">
                <strong>Tempat:</strong>
                ${escapeHTML(meeting.tempat)}
            </p>

            <div class="table-container">

                <table>

                    <thead>
                        <tr>
                            <th>No</th>
                            <th>Nama Anggota</th>
                            <th>Status</th>
                            <th>Keterangan</th>
                        </tr>
                    </thead>

                    <tbody>

                        ${records.map((a, i) => {

                            const user = data.users.find(u => u.id === a.userId);

                            return `

                                <tr>

                                    <td>${i + 1}</td>

                                    <td>${escapeHTML(user?.nama || "Anggota dihapus")}</td>

                                    <td>${escapeHTML(formatStatus(a.status))}</td>

                                    <td>${escapeHTML(a.keterangan || "-")}</td>

                                </tr>

                            `;

                        }).join("")}

                    </tbody>

                </table>

            </div>

            ${records.length === 0 ? `
                <p class="empty">
                    Belum ada anggota yang mengisi absensi.
                </p>
            ` : ""}

        </div>

    `;

}

// ========================================
// RIWAYAT ABSENSI ANGGOTA
// ========================================

function historyPage() {

    const records = getMemberAttendance(currentUser.id);

    const stats = getStats(records);

    return `

        <div class="page-heading">

            <h2>Riwayat Absensi</h2>

            <p>Riwayat kehadiran ${escapeHTML(currentUser.nama)}.</p>

        </div>

        <div class="stats-grid">

            ${statCard("Hadir", stats.hadir)}

            ${statCard("Izin", stats.izin)}

            ${statCard("Sakit", stats.sakit)}

            ${statCard("Tidak Hadir", stats.tidak)}

        </div>

        <div class="panel">

            <h3>Daftar Riwayat Kehadiran</h3>

            ${records.length ? `

                <div class="table-container">

                    <table>

                        <thead>
                            <tr>
                                <th>No</th>
                                <th>Tanggal</th>
                                <th>Agenda Rapat</th>
                                <th>Status</th>
                                <th>Keterangan</th>
                            </tr>
                        </thead>

                        <tbody>

                            ${records.map((a, i) => {

                                const meeting = data.meetings.find(m => m.id === a.meetingId);

                                return `

                                    <tr>

                                        <td>${i + 1}</td>

                                        <td>${formatDate(a.tanggal)}</td>

                                        <td>${escapeHTML(meeting?.agenda || "Rapat dihapus")}</td>

                                        <td>${statusBadge(a.status)}</td>

                                        <td>${escapeHTML(a.keterangan || "-")}</td>

                                    </tr>

                                `;

                            }).join("")}

                        </tbody>

                    </table>

                </div>

            ` : `<p class="empty">Kamu belum memiliki riwayat absensi.</p>`}

        </div>

    `;

}

// ========================================
// EVENT DAN TOMBOL HALAMAN
// ========================================

function attachPageEvents() {

    // EVENT DATA ANGGOTA
    if (currentPage === "anggota") {

        loadAnggotaMySQL();

        document.getElementById("addMemberBtn").onclick = () => {
            memberForm();
        };

        document.getElementById("searchMember").oninput = e => {
            drawMemberTable(e.target.value);
        };

    }

    // EVENT DATA RAPAT
    if (currentPage === "rapat") {

        drawMeetingTable();

        document.getElementById("addMeetingBtn").onclick = () => {
            meetingForm();
        };

        document.getElementById("searchMeeting").oninput = e => {
            drawMeetingTable(e.target.value);
        };

    }

    // EVENT DATA ABSENSI ADMIN
    if (currentPage === "absensi" && currentUser.role === "admin") {

        drawAttendanceTable();

        document.getElementById("attendanceMeetingFilter").onchange = e => {
            drawAttendanceTable(e.target.value);
        };

    }

    // EVENT REKAP ABSENSI
    if (currentPage === "rekap") {

        drawRecap();

        document.getElementById("recapMeetingFilter").onchange = e => {
            drawRecap(e.target.value);
        };

        document.getElementById("printRecap").onclick = () => {
            window.print();
        };

    }

    // EVENT LAPORAN
    if (currentPage === "laporan") {

        document.getElementById("reportMeetingFilter").onchange = e => {
            drawReport(e.target.value);
        };

        document.getElementById("printReport").onclick = () => {

            const selected = document.getElementById("reportMeetingFilter").value;

            if (!selected) {

                alert("Pilih rapat terlebih dahulu!");

                return;

            }

            drawReport(selected);

            window.print();

        };

    }

    // EVENT PILIH RAPAT UNTUK ABSENSI
    document.querySelectorAll("[data-fill-meeting]").forEach(button => {

        button.onclick = () => {

            selectedMeeting = Number(button.dataset.fillMeeting);

            currentPage = "absensi";

            renderLayout();

        };

    });

    // EVENT FORM ABSENSI ANGGOTA
    const attendanceFormElement = document.getElementById("attendanceForm");

    if (attendanceFormElement) {

        attendanceFormElement.onsubmit = e => {

            e.preventDefault();

            const form = new FormData(e.target);

            const status = form.get("status");

            const keterangan = form.get("keterangan").trim();

            const existing = data.attendance.find(a =>
                a.userId === currentUser.id &&
                a.meetingId === selectedMeeting
            );

            if (existing) {

                existing.status = status;

                existing.keterangan = keterangan;

            } else {

                const meeting = data.meetings.find(m =>
                    m.id === selectedMeeting
                );

                if (!meeting) {

                    alert("Data rapat tidak ditemukan!");

                    return;

                }

                data.attendance.push({

                    id: Date.now(),

                    userId: currentUser.id,

                    meetingId: selectedMeeting,

                    tanggal: meeting.tanggal,

                    status,

                    keterangan

                });

            }

            saveData();

            alert("Absensi berhasil disimpan!");

            currentPage = "riwayat";

            renderLayout();

        };

        document.getElementById("backSchedule").onclick = () => {

            currentPage = "jadwal";

            renderLayout();

        };

    }

    // EVENT EDIT ANGGOTA
    document.querySelectorAll("[data-edit-member]").forEach(button => {

        button.onclick = () => {

            memberForm(Number(button.dataset.editMember));

        };

    });

    // EVENT HAPUS ANGGOTA
    document.querySelectorAll("[data-delete-member]").forEach(button => {

        button.onclick = () => {

            const id = Number(button.dataset.deleteMember);

            if (confirm("Hapus anggota ini?")) {

                data.users = data.users.filter(u => u.id !== id);

                data.attendance = data.attendance.filter(a => a.userId !== id);

                saveData();

                renderLayout();

            }

        };

    });

    // EVENT EDIT RAPAT
    document.querySelectorAll("[data-edit-meeting]").forEach(button => {

        button.onclick = () => {

            meetingForm(Number(button.dataset.editMeeting));

        };

    });

    // EVENT HAPUS RAPAT
    document.querySelectorAll("[data-delete-meeting]").forEach(button => {

        button.onclick = () => {

            const id = Number(button.dataset.deleteMeeting);

            if (confirm("Hapus rapat ini beserta data absensinya?")) {

                data.meetings = data.meetings.filter(m => m.id !== id);

                data.attendance = data.attendance.filter(a => a.meetingId !== id);

                saveData();

                renderLayout();

            }

        };

    });

    // EVENT EDIT ABSENSI
    document.querySelectorAll("[data-edit-attendance]").forEach(button => {

        button.onclick = () => {

            editAttendanceForm(Number(button.dataset.editAttendance));

        };

    });

}

// ========================================
// MENJALANKAN PROGRAM
// ========================================

showLogin();