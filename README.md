# StudyTrack

Dashboard produktivitas belajar untuk mahasiswa: jadwal kuliah, daftar tugas dengan deadline, timer Pomodoro, grafik progres mingguan, **StudyTrack AI — Personal Study Assistant** berbasis Google Gemini API, serta empat fitur kolaborasi & produktivitas baru:

1. **Hybrid storage + sinkronisasi cloud multi-device**
2. **Ruang belajar bersama dengan Pomodoro real-time**
3. **Integrasi kalender & LMS (Google Calendar/iCal, Moodle, Canvas)**
4. **Pengingat cerdas + PWA push notification**

## Latar belakang, tujuan, dan manfaat

**Latar belakang.** Mahasiswa sering kewalahan mengatur jadwal kuliah, tugas, dan waktu belajar karena informasinya tersebar di banyak tempat dan perangkat.

**Tujuan.** Menyediakan satu tempat untuk mencatat jadwal, memantau deadline, melacak waktu belajar, belajar bersama teman, menarik data dari kalender/LMS kampus, serta mengirim pengingat yang tepat waktu.

**Manfaat.** Mahasiswa bisa melihat prioritas harian dengan cepat, menjaga fokus lewat Pomodoro (sendiri maupun bersama), melihat perkembangan belajar, mengimpor jadwal/tugas tanpa mengetik ulang, dan menerima pengingat di perangkat yang dipakai.

**Target pengguna.** Mahasiswa yang ingin mengatur kegiatan akademiknya secara mandiri maupun berkelompok.

## Fitur

### Fitur inti

- **Beranda:** ringkasan kuliah hari ini, tugas terdekat, dan menit belajar.
- **Jadwal kuliah:** tambah, ubah, hapus; kuliah yang sedang berlangsung ditandai.
- **Tugas:** tambah, ubah, hapus, filter status dan mata kuliah, urut deadline atau prioritas, penanda terlambat dan hampir jatuh tempo.
- **Pomodoro:** mode fokus dan istirahat, durasi bisa diatur, sesi fokus tercatat otomatis.
- **Progres:** grafik jam belajar 7 hari terakhir dan grafik status tugas (Recharts).
- **StudyTrack AI:** general chat, konteks data akademik, riwayat percakapan, dukungan streaming.

### 1. Hybrid storage & sinkronisasi cloud

- Data tetap ditulis **instan ke `localStorage`** sehingga aplikasi responsif dan tetap bisa dipakai offline.
- Saat pengguna masuk ke akun cloud (email + password), snapshot data dikirim ke server dan digabungkan **per entitas** menggunakan `updatedAt` (*last-write-wins*).
- Penghapusan memakai **tombstone (`deletedAt`)** agar data yang dihapus di satu perangkat tidak “hidup lagi” di perangkat lain.
- Sinkronisasi berjalan otomatis setelah perubahan (debounce 1,5 detik), setiap 30 detik, saat tab kembali aktif, dan saat koneksi online kembali.
- Indikator status cloud tersedia di sidebar, top bar, dan halaman **Pengaturan** (lokal, menghubungkan, menyinkronkan, tersinkron, offline, gagal).
- Akun disimpan pada JSON store server dengan password **scrypt** dan token **HMAC-SHA256** (masa berlaku 30 hari).

### 2. Ruang belajar bersama (shared Pomodoro)

- Buat ruang dengan kode 6 karakter, bagikan ke teman, dan bergabung lewat kode atau daftar ruang aktif.
- **Socket.IO** menyinkronkan peserta, timer, mode fokus/istirahat, ronde, pengaturan durasi, dan obrolan ruang secara real-time.
- Hanya **host** yang dapat memulai/menjeda/reset timer dan mengubah durasi; host berpindah otomatis jika host keluar.
- Saat sesi fokus selesai, server mengirim event completion; tiap klien mencatat menit belajar secara lokal (dan ikut tersinkron ke cloud bila login), memutar bunyi, dan menampilkan notifikasi.
- Kapasitas 12 peserta per ruang; ruang disimpan di memori server dan dibersihkan otomatis saat kosong.

### 3. Integrasi kalender & LMS (adapter pattern)

- **iCal / ICS** — Google Calendar, Outlook, Apple Calendar, atau kalender kampus melalui URL berlangganan `.ics`.
- **Moodle LMS** — menarik assignment & deadline via Web Services API (`mod_assign_get_assignments`) dengan token Moodle.
- **Canvas LMS** — menarik daftar course dan assignment dengan personal access token.
- Setiap adapter menormalkan data eksternal menjadi `Course` dan `Task`; impor berulang melakukan **upsert** berdasarkan `source + externalId` sehingga tidak membuat duplikat.
- Pratinjau data sebelum impor, impor lokal (tanpa akun), atau simpan koneksi ke cloud lalu sinkronkan kapan saja.
- Konfigurasi integrasi disimpan **terenkripsi AES-256-GCM** di server.
- **Ekspor `.ics`** dari jadwal & tugas StudyTrack untuk dibuka di aplikasi kalender lain.
- Adapter baru dapat ditambahkan dengan mengimplementasikan antarmuka `IntegrationAdapter` di `server/src/integrations/`.

### 4. Pengingat cerdas + PWA push notification

- **PWA** (installable, offline shell) dengan manifest, ikon, dan service worker Workbox.
- **Web Push** memakai `web-push` + VAPID key (dibuat otomatis dan dipersistensikan bila env kosong).
- Pengingat dihitung di server setiap 60 detik:
  - deadline tugas berdasarkan prioritas (ambang jam dapat diatur),
  - kuliah yang akan dimulai,
  - tugas terlambat,
  - ringkasan belajar harian beserta target menit.
- Preferensi: enable/disable, ambang per prioritas, waktu pengingat kuliah, jam ringkasan harian, target harian, jam tenang (*quiet hours*), dan zona waktu.
- **Fallback lokal:** bila push belum aktif, browser tetap menampilkan pengingat selama tab aplikasi terbuka.
- Deduplikasi pengingat (satu pengingat per item per hari) dan pembersihan langganan push yang kedaluwarsa.

## Arsitektur & Teknologi

- **Frontend:** React 18, TypeScript, Vite, React Router, Recharts, Socket.IO Client, `vite-plugin-pwa`, arsitektur Container–Presenter, Custom Hooks, dan OOP Service Layer.
- **State data:** `localStorage` sebagai sumber instan (offline-first) + sinkronisasi snapshot ke backend.
- **Backend:** Node.js, Express, TypeScript, Socket.IO, Zod, `express-rate-limit`, `web-push`, `@google/genai`.
- **Penyimpanan server:** JSON store persisten (`server/data/studytrack.json`) dengan penulisan atomik — tanpa menambah database eksternal.
- **Keamanan:** scrypt password hashing, token HMAC, enkripsi konfigurasi integrasi (AES-256-GCM), rate limiting, validasi Zod, proteksi SSRF dasar untuk URL integrasi.
- **Deployment:** Docker + Docker Compose + Nginx (SPA, reverse proxy `/api/` dan `/socket.io/` dengan WebSocket upgrade), volume persisten untuk data server.

## Struktur folder

```
├── server/                      backend Express + TypeScript + Socket.IO
│   ├── src/
│   │   ├── config/              validasi environment variables
│   │   ├── integrations/        adapter ICS, Moodle, Canvas + parser + HTTP aman
│   │   ├── middleware/          middleware autentikasi Bearer token
│   │   ├── routes/              AI, auth, sync, rooms, integrations, notifications
│   │   ├── schemas/             validasi payload dengan Zod
│   │   ├── services/            auth, sync, room manager, socket, push, reminder, enkripsi
│   │   ├── store/               JSON store persisten (snapshot, user, langganan push)
│   │   └── index.ts             entrypoint HTTP + Socket.IO + scheduler
│   └── Dockerfile
├── src/
│   ├── components/              Layout, Modal, EmptyState, PageHeader, icons
│   ├── features/                dashboard, schedule, tasks, pomodoro, stats, ai,
│   │                            rooms, integrations, settings
│   ├── hooks/                   useSchedule, useTasks, usePomodoro, useStats,
│   │                            useAIChat, useCloudSync, useStudyRoom,
│   │                            useReminderCenter, usePwaInstall, useTheme
│   ├── services/                StorageService, BaseService, CRUD services,
│   │                            CloudSyncService, StudyRoomService,
│   │                            IntegrationService, NotificationService,
│   │                            LocalReminderEngine, ReminderPreferenceService
│   ├── types/                   definisi tipe data frontend
│   └── utils/                   tanggal, deadline, ICS export, suara, notifikasi
├── public/                      push-handler.js, ikon PWA
├── scripts/                     generator ikon PWA
├── docker-compose.yml           frontend (Nginx) + backend (Express) + volume data
├── Dockerfile                   build container frontend
└── nginx.conf                   SPA routing, proxy /api/ dan /socket.io/
```

## Persyaratan instalasi

- Node.js 20+ dan npm
- Docker & Docker Compose (opsional, untuk menjalankan via container)
- Google Gemini API Key (opsional, hanya untuk fitur AI; gratis di Google AI Studio)
- Browser modern yang mendukung Service Worker & Push API untuk notifikasi (Chrome/Edge/Firefox; Safari iOS 16.4+ dengan PWA terpasang)

## Konfigurasi `.env`

1. Salin file `.env.example` menjadi `.env` di root proyek:
   ```bash
   cp .env.example .env
   ```
2. Isi variabel yang diperlukan:
   ```env
   # Frontend (opsional; kosongkan saat development agar Vite proxy dipakai)
   VITE_API_BASE_URL=
   VITE_SOCKET_URL=

   # Gemini (opsional)
   GEMINI_API_KEY=isi_api_key_kamu_di_sini
   GEMINI_MODEL=gemini-3.5-flash

   # Server
   PORT=3001
   NODE_ENV=development
   CORS_ORIGIN=http://localhost:5173
   REQUEST_TIMEOUT_MS=30000

   # Opsional — dibuat otomatis jika kosong
   AUTH_SECRET=
   VAPID_PUBLIC_KEY=
   VAPID_PRIVATE_KEY=
   VAPID_SUBJECT=mailto:admin@studytrack.local
   DATA_DIR=
   ```

**Catatan keamanan & operasional:**

- Jangan pernah meng-commit `.env`; file ini sudah diabaikan.
- Jika `AUTH_SECRET` kosong, server membuat secret acak dan menyimpannya di data store (token tetap valid setelah restart selama data store dipertahankan).
- Jika VAPID key kosong, server membuatnya otomatis dan menyimpannya di data store. Jangan menghapus data store jika ingin langganan push yang sudah ada tetap valid.
- `DATA_DIR` kosong berarti `<current working directory>/data` — untuk backend lokal menjadi `server/data`, untuk Docker menjadi `/app/data` (dipetakan ke volume `studytrack-data`).

## Menjalankan secara lokal (Development)

Jalankan **backend** dan **frontend** pada dua terminal terpisah:

**Terminal 1 — Backend (port 3001):**
```bash
cd server
npm install
npm run dev
```

**Terminal 2 — Frontend (port 5173):**
```bash
npm install
npm run dev
```

Buka **http://localhost:5173**. Vite meneruskan `/api/*` dan `/socket.io/*` (termasuk WebSocket) ke `http://localhost:3001`.

> Service worker PWA **tidak aktif di mode dev** (`devOptions.enabled = false`). Untuk menguji PWA/push, jalankan versi build:
> ```bash
> npm run build
> npm run preview
> ```

## Menjalankan dengan Docker Compose

Pastikan file `.env` di root proyek sudah diisi (minimal `GEMINI_API_KEY` bila ingin fitur AI aktif), lalu jalankan:

```bash
docker compose up --build
```

Buka **http://localhost:8080**. Nginx menyajikan aplikasi React, meneruskan `/api/` dan `/socket.io/` ke container backend, dan data server disimpan pada volume `studytrack-data`.

> Push notification memerlukan **HTTPS** (atau `localhost`). Untuk deployment produksi, pasang TLS di depan Nginx (reverse proxy/Let's Encrypt).

## Deploy frontend ke Vercel

Vercel cocok untuk **frontend statis Vite/PWA**, tetapi **bukan untuk backend Express di folder `server/` apa adanya**. Backend membutuhkan proses long-running untuk Socket.IO, penyimpanan file JSON persisten, dan scheduler pengingat tiap 60 detik; ketiganya tidak tersedia di Vercel Functions. Deploy backend ke layanan yang mendukung WebSocket + volume persisten (Railway, Render, Fly.io, atau VPS), lalu hubungkan frontend ke sana.

### 1. Deploy backend (Railway/Render/Fly.io/VPS)

- Deploy folder `server/` (Dockerfile sudah tersedia).
- Pasang **volume persisten** dan set `DATA_DIR` ke path volume tersebut (mis. `/data`). Tanpa volume, akun, snapshot cloud, integrasi, langganan push, dan kunci VAPID hilang saat restart/redeploy.
- Set environment:
  - `NODE_ENV=production`
  - `CORS_ORIGIN=https://<nama-app>.vercel.app` — beberapa origin dipisah koma, mis. `https://app.vercel.app,https://studytrack.example.com`
  - `GEMINI_API_KEY` dan `GEMINI_MODEL` (opsional, untuk fitur AI)
  - `AUTH_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (opsional; dibuat otomatis dan disimpan di data store)
- Pastikan backend dapat diakses lewat **HTTPS**. Halaman Vercel memakai HTTPS, sehingga pemanggilan API `http://` akan diblokir browser (*mixed content*).

### 2. Deploy frontend ke Vercel

1. Push repo ke GitHub/GitLab.
2. Di Vercel: **Add New → Project**, lalu import repo.
3. Atur:
   - **Framework Preset:** Vite
   - **Root Directory:** `.` (root proyek, bukan `server`)
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`
4. Tambahkan **Environment Variables** (Production dan Preview):
   - `VITE_API_BASE_URL=https://api.contoh.com` — origin backend, **tanpa** `/api` dan tanpa slash akhir.
   - `VITE_SOCKET_URL=https://api.contoh.com` — opsional; jika kosong, mengikuti `VITE_API_BASE_URL`.
5. Klik **Deploy**. Setelah mengubah environment variable, lakukan **Redeploy** karena Vite menanamkan nilainya saat build.

`vercel.json` sudah disertakan untuk mengatur cache service worker, manifest, dan push handler. PWA serta Web Push dapat berjalan karena Vercel menyediakan HTTPS.

> Jika backend belum punya domain sendiri, gunakan domain bawaan Railway/Render/Fly.io. Jangan gunakan URL `http://` dari halaman Vercel.

### Alternatif: seluruh aplikasi di Vercel

Memerlukan refactor: Express → Vercel Functions, Socket.IO → layanan realtime terkelola (Ably/Pusher/Supabase Realtime), JSON store → Postgres/Redis, scheduler 60 detik → Vercel Cron (batas interval tergantung paket) atau QStash, serta penyesuaian Web Push. Konfigurasi ini belum disiapkan di repo.

## Hybrid sync: cara kerja singkat

1. Setiap perubahan (tambah/ubah/hapus) langsung menulis ke `localStorage` dengan `updatedAt` baru; penghapusan mengisi `deletedAt`.
2. `CloudSyncService` mengirim snapshot lokal ke `POST /api/sync`.
3. Server menggabungkan tiap entitas: data dengan `updatedAt` lebih baru menang; tombstone ikut disinkronkan.
4. Server mengembalikan snapshot hasil merge; klien mengganti isi `localStorage` bila berbeda dan memancarkan event agar seluruh hook/UI memuat ulang data.
5. Perubahan dari perangkat lain akan terlihat pada sinkronisasi berikutnya (interval/fokus tab/online).

## Integrasi: panduan singkat

- **Google Calendar (ICS):** Settings kalender → *Secret address in iCal format*; tempel URL `.ics` pada adapter.
- **Outlook/Apple Calendar:** gunakan URL berlangganan iCal dari pengaturan kalender masing-masing.
- **Moodle:** Site administration → Server → Web services → Manage tokens; gunakan base URL Moodle + token.
- **Canvas:** Account → Settings → Approved Integrations → New Access Token; gunakan base URL Canvas (tanpa `/api/v1`) + token.
- **Ekspor:** tombol *Ekspor .ics* menghasilkan file yang dapat diimpor ke Google Calendar/Outlook/Apple Calendar.

Event berulang mingguan dipetakan menjadi jadwal kuliah; event satu kali dipetakan menjadi tugas. URL lokal/loopback ditolak untuk mencegah SSRF.

## Daftar endpoint backend

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Status kesehatan server |
| `GET` | `/api/ai/status` | Status konfigurasi Gemini |
| `POST` | `/api/chat` | Chat AI (JSON) |
| `POST` | `/api/chat/stream` | Chat AI streaming (SSE) |
| `POST` | `/api/auth/register` | Daftar akun cloud |
| `POST` | `/api/auth/login` | Masuk akun cloud |
| `GET` | `/api/auth/me` | Profil + workspace (Bearer token) |
| `GET` | `/api/sync` | Ambil snapshot cloud |
| `POST` | `/api/sync` | Merge snapshot lokal ke cloud |
| `GET` | `/api/rooms` | Daftar ruang belajar aktif |
| `GET` | `/api/rooms/:code` | Detail ruang belajar |
| `POST` | `/api/rooms` | Buat ruang belajar |
| `GET` | `/api/integrations/providers` | Daftar adapter integrasi |
| `POST` | `/api/integrations/preview` | Pratinjau data eksternal (tanpa simpan) |
| `GET` | `/api/integrations` | Daftar integrasi tersimpan (auth) |
| `POST` | `/api/integrations` | Simpan integrasi terenkripsi (auth) |
| `DELETE` | `/api/integrations/:id` | Hapus integrasi (auth) |
| `POST` | `/api/integrations/:id/sync` | Tarik & upsert data integrasi (auth) |
| `GET` | `/api/notifications/vapid-public-key` | Kunci publik VAPID |
| `GET` | `/api/notifications/status` | Status push + preferensi (auth) |
| `GET` | `/api/notifications/preferences` | Preferensi pengingat (auth) |
| `PUT` | `/api/notifications/preferences` | Simpan preferensi pengingat (auth) |
| `POST` | `/api/notifications/subscribe` | Daftarkan langganan push (auth) |
| `POST` | `/api/notifications/unsubscribe` | Hapus langganan push (auth) |
| `POST` | `/api/notifications/test` | Kirim notifikasi uji (auth) |

**Socket.IO events:** `room:join`, `room:leave`, `room:state`, `room:timer`, `room:chat`, `room:timer:completed`.

## Catatan batas penggunaan & keterbatasan

- **Gemini Free Tier:** batas RPM/RPD berlaku; error kuota ditampilkan informatif tanpa crash.
- **Ruang belajar** disimpan di memori server: hilang saat server restart dan dibersihkan otomatis saat kosong (30 menit) atau setelah 7 hari.
- **Push notification** membutuhkan akun cloud, izin browser, dan HTTPS/localhost. Tanpa itu, pengingat lokal hanya berjalan selama tab terbuka.
- **Sinkronisasi cloud** menggunakan last-write-wins per entitas; konflik pada field berbeda dalam entitas yang sama tidak digabung per-field.
- **Integrasi** bergantung pada API pihak ketiga; token/kredensial disimpan terenkripsi tetapi pengguna tetap bertanggung jawab menjaga akunnya.
- **AI** tetap merupakan fitur terpisah dan tidak membuat rekomendasi jadwal belajar otomatis.

## Mengatasi error umum

- **"API Key belum dikonfigurasi" / HTTP 503:** pastikan `.env` ada, `GEMINI_API_KEY` terisi tanpa spasi ekstra, lalu restart backend.
- **HTTP 429:** kuota Gemini atau rate limiter lokal tercapai; tunggu satu menit.
- **CORS error:** samakan `CORS_ORIGIN` dengan URL frontend (`http://localhost:5173` untuk Vite, `http://localhost:8080` untuk Docker).
- **Ruang belajar tidak terhubung:** pastikan backend berjalan, proxy `/socket.io` aktif (Vite/Nginx), dan tidak ada firewall yang memblokir WebSocket.
- **PWA/push tidak aktif:** jalankan build (`npm run build && npm run preview`) atau Docker; service worker tidak aktif di dev. Pastikan situs diakses via HTTPS atau localhost dan izin notifikasi diberikan.
- **Integrasi gagal (422):** periksa URL/token, pastikan URL bukan localhost, dan layanan eksternal dapat diakses dari server.
