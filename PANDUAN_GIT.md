# Panduan Git StudyTrack (3 Anggota)

Panduan ini membagi pekerjaan fitur **Hybrid Storage/Cloud Sync, Ruang Belajar, Integrasi Kalender/LMS, dan Pengingat/PWA** menjadi branch terpisah agar riwayat kontribusi tiap anggota tercatat di GitHub.

> **Penting:** setiap anggota harus mengerjakan branch dari **laptop dan akun GitHub sendiri**. Jangan memakai akun GitHub orang lain.
> Cek identitas sebelum commit:
> ```bash
> git config user.name
> git config user.email
> ```
> Email harus sama dengan email akun GitHub agar commit terhubung ke profil.

> Repo ini memakai branch utama **`master`**. Jika default branch di GitHub sudah diganti menjadi `main`, ganti semua perintah `master` di bawah dengan `main`.

## Pembagian

| Anggota | Branch | File utama |
|---|---|---|
| **Anggota A (ketua repo)** | `feat/cloud-sync` lalu `feat/integration-docs` | Fondasi bersama, auth/cloud sync, halaman Pengaturan, `App.tsx`, `Layout.tsx`, `icons.tsx`, `index.css`, `server/src/index.ts`, `README.md`, `PANDUAN_GIT.md` |
| **Anggota B** | `feat/rooms-integrations` | Ruang belajar + Socket.IO, integrasi ICS/Moodle/Canvas, `src/utils/ics.ts` |
| **Anggota C** | `feat/reminders-pwa` | Push notification, pengingat, PWA, Docker/Nginx/Vercel, `scripts/*` |

### File bersama (hanya pemilik yang commit)

Agar tidak konflik, file berikut **jangan di-commit oleh B atau C**:

| File | Pemilik commit |
|---|---|
| `src/types/index.ts` | A (fondasi) |
| `package.json`, `package-lock.json`, `server/package.json`, `server/package-lock.json` | A (fondasi) |
| `src/App.tsx`, `src/components/Layout.tsx`, `src/components/icons.tsx`, `src/index.css` | A (integrasi akhir) |
| `src/features/settings/*` | A (integrasi akhir) |
| `server/src/index.ts` | A (integrasi akhir) |
| `src/main.tsx`, `vite.config.ts`, `index.html`, `public/*` | C (PWA) |
| `Dockerfile`, `docker-compose.yml`, `nginx.conf`, `vercel.json`, `.env.example` | C (deployment) |
| `README.md`, `PANDUAN_GIT.md` | A (dokumentasi) |

Jika B atau C butuh perubahan kecil pada file bersama, koordinasikan dengan pemiliknya. Perubahan itu akan dimasukkan pada commit integrasi A, bukan di branch fitur.

## Urutan merge ke `master`

1. **A — `feat/cloud-sync`** (fondasi auth, database JSON, dan sync yang dipakai B/C)
2. **C — `feat/reminders-pwa`** (menyediakan util notifikasi/suara yang juga dipakai Ruang Belajar)
3. **B — `feat/rooms-integrations`** (integrasi memakai `syncService` dari A; ruang belajar memakai util dari C)
4. **A — `feat/integration-docs`** (menyatukan semua route, halaman, ikon, CSS, dan dokumentasi)

Alasan urutan:
- B membutuhkan `server/src/services/syncService.ts` dan middleware auth dari A.
- B membutuhkan `src/utils/notify.ts` dan `src/utils/sound.ts` dari C.
- C membutuhkan `store/db.ts`, middleware auth, dan `CloudSyncService` dari A.
- A terakhir karena menghubungkan semua halaman di `App.tsx`, navigasi di `Layout.tsx`, ikon, CSS, dan semua router di `server/src/index.ts`.

> Branch fitur boleh belum bisa di-build sendirian. **Build dan tes akhir dilakukan setelah semua branch ter-merge**, karena itulah tahap integrasi.

---

## Langkah 0 — Anggota A menyiapkan fondasi (sekali saja)

### 0.1 Siapkan repo dan collaborator

1. Buat repository **public** di GitHub (kosong, tanpa README).
2. Undang B dan C lewat **Settings → Collaborators**.
3. Di folder proyek:

```bash
cd StudyTrack-KLP11
git checkout master
git pull origin master
```

Repo sudah memiliki 3 commit awal untuk fitur inti (jadwal, tugas, Pomodoro, statistik). Jangan meng-commit `.env`, `node_modules`, `dist`, atau `server/data`.

### 0.2 Commit fondasi bersama

Fondasi ini berisi dependensi, tipe bersama, konfigurasi environment, dan asisten AI yang sudah ada. Setelah ini, B dan C dapat membuat branch dari `master`.

```bash
git add .gitignore package.json package-lock.json
git add server/package.json server/package-lock.json server/tsconfig.json server/.env.example
git add src/types/index.ts src/config/runtime.ts src/vite-env.d.ts src/services/index.ts
git add src/features/ai src/hooks/useAIChat.ts
git add src/services/AIChatService.ts src/services/AIContextService.ts
git add server/src/config/env.ts server/src/types.ts
git add server/src/routes/aiRoutes.ts server/src/schemas/chatSchema.ts
git add server/src/services/geminiService.ts server/src/services/promptBuilder.ts
git commit -m "chore: fondasi bersama, tipe, dependensi, dan asisten AI"
git push origin master
```

> File `PANDUAN_GIT_contoh.md` hanya contoh. Jangan di-commit; hapus atau biarkan tidak terlacak.

### 0.3 Buat branch cloud sync

```bash
git checkout -b feat/cloud-sync
```

---

## Langkah tiap anggota

Pola umum setelah branch dibuat:

```bash
git clone <URL-REPO> && cd StudyTrack-KLP11
git checkout master && git pull origin master
git checkout -b <nama-branch>
# salin file milik Anda dari folder proyek/zip ke path yang sama
git add <file-1> <file-2>
git commit -m "<pesan commit>"
git push -u origin <nama-branch>
# buka GitHub → Compare & pull request
# minta satu anggota lain me-review, lalu merge
```

Sebelum mulai, anggota ke-2 dan seterusnya **wajib** `git pull origin master` agar branch berisi hasil merge sebelumnya.

---

## Daftar commit per anggota

### Anggota A — `feat/cloud-sync`

Dibuat dari `master` setelah Langkah 0.

```bash
git add server/src/store/db.ts server/src/middleware/auth.ts
git commit -m "feat(auth): JSON store, scrypt password, token HMAC, dan middleware Bearer"

git add server/src/services/authService.ts server/src/routes/authRoutes.ts
git commit -m "feat(auth): endpoint register/login/me dan router sync"

git add server/src/services/syncService.ts server/src/schemas/syncSchema.ts
git commit -m "feat(sync): merge snapshot per entitas, tombstone, dan validasi Zod"

git add src/services/BaseService.ts src/services/events.ts src/services/PomodoroSettingsService.ts
git commit -m "feat(sync): metadata updatedAt/tombstone dan event perubahan data"

git add src/services/CloudSyncService.ts src/hooks/useCloudSync.ts src/hooks/useDataVersion.ts
git commit -m "feat(sync): klien hybrid sync, auto-sync, dan status cloud"

git add src/hooks/usePomodoro.ts src/hooks/useSchedule.ts src/hooks/useTasks.ts src/hooks/useStats.ts
git commit -m "feat(sync): muat ulang data otomatis setelah sinkronisasi cloud"

git push -u origin feat/cloud-sync
```

Setelah PR di-review dan di-merge ke `master`, lanjut ke Anggota C.

### Anggota C — `feat/reminders-pwa`

Dibuat dari `master` **setelah branch A (`feat/cloud-sync`) ter-merge**.

```bash
git checkout master
git pull origin master
git checkout -b feat/reminders-pwa

git add server/src/routes/notificationRoutes.ts server/src/services/pushService.ts server/src/services/reminderService.ts
git commit -m "feat(notifications): VAPID, Web Push, dan scheduler pengingat 60 detik"

git add src/services/NotificationService.ts src/services/LocalReminderEngine.ts src/services/ReminderPreferenceService.ts
git add src/hooks/useReminderCenter.ts src/hooks/usePwaInstall.ts
git add src/utils/notify.ts src/utils/sound.ts src/features/pomodoro/PomodoroView.tsx
git commit -m "feat(reminders): langganan push, fallback lokal, preferensi, dan suara notifikasi"

git add public/push-handler.js public/pwa-192.png public/pwa-512.png public/apple-touch-icon.png
git add index.html src/main.tsx vite.config.ts
git commit -m "feat(pwa): manifest, service worker, push handler, ikon, dan registrasi"

git add scripts/generate-pwa-icons.mjs scripts/smoke-test.mjs
git commit -m "test: generator ikon PWA dan smoke test end-to-end"

git add Dockerfile docker-compose.yml nginx.conf vercel.json
git add .dockerignore .env.example server/Dockerfile server/.dockerignore
git commit -m "chore(deploy): Docker, Nginx WebSocket, volume data, Vercel, dan env contoh"

git push -u origin feat/reminders-pwa
```

Setelah PR di-review dan di-merge ke `master`, lanjut ke Anggota B.

### Anggota B — `feat/rooms-integrations`

Dibuat dari `master` **setelah branch A dan C ter-merge**.

```bash
git checkout master
git pull origin master
git checkout -b feat/rooms-integrations

git add server/src/routes/roomRoutes.ts server/src/services/roomManager.ts
git add server/src/services/roomTypes.ts server/src/services/socketServer.ts
git commit -m "feat(rooms): manajemen ruang, timer host, chat, dan Socket.IO"

git add src/features/rooms src/hooks/useStudyRoom.ts src/services/StudyRoomService.ts
git commit -m "feat(rooms): UI ruang belajar dan sinkronisasi timer real-time"

git add server/src/integrations server/src/routes/integrationRoutes.ts
git add server/src/services/configEncryption.ts
git commit -m "feat(integrations): adapter ICS/Moodle/Canvas, SSRF guard, dan enkripsi AES-256-GCM"

git add src/features/integrations src/services/IntegrationService.ts src/utils/ics.ts
git commit -m "feat(integrations): pratinjau/impor, koneksi tersimpan, dan ekspor .ics"

git push -u origin feat/rooms-integrations
```

Setelah PR di-review dan di-merge ke `master`, lanjut ke branch integrasi akhir A.

### Anggota A — `feat/integration-docs`

Dibuat dari `master` **setelah branch A cloud, C, dan B ter-merge**.

```bash
git checkout master
git pull origin master
git checkout -b feat/integration-docs

git add src/App.tsx src/components/Layout.tsx src/components/icons.tsx src/index.css
git commit -m "feat(ui): integrasi navigasi, status cloud, ikon, dan styling semua fitur"

git add src/features/settings
git commit -m "feat(settings): halaman akun cloud, PWA, dan preferensi pengingat"

git add server/src/index.ts
git commit -m "chore(server): pasang semua router, Socket.IO, dan scheduler pengingat"

git add README.md PANDUAN_GIT.md
git commit -m "docs: README fitur 1-4, deployment Vercel, dan panduan Git"

git push -u origin feat/integration-docs
```

---

## Setelah semua merge

```bash
git checkout master
git pull origin master

# Install frontend dan backend
npm install
cd server
npm install
npm run build
cd ..

# Build frontend
npm run build
```

Jalankan aplikasi:

```bash
# Terminal 1 — backend
cd server
npm run dev

# Terminal 2 — frontend
npm run dev
```

Buka `http://localhost:5173`.

Uji PWA/push (service worker hanya aktif pada build):

```bash
npm run build
npm run preview
```

Uji backend end-to-end (backend harus berjalan):

```bash
node scripts/smoke-test.mjs
```

Atau jalankan semuanya lewat Docker:

```bash
docker compose up --build
```

Buka `http://localhost:8080`.

---

## Aturan commit

Gunakan awalan yang konsisten:

| Awalan | Kegunaan |
|---|---|
| `feat:` | Fitur baru |
| `fix:` | Perbaikan bug |
| `docs:` | Dokumentasi |
| `test:` | Tes |
| `chore:` | Konfigurasi, dependensi, deployment |

Contoh:
```bash
git commit -m "feat(rooms): validasi kapasitas 12 peserta"
git commit -m "fix(sync): tombstone tidak muncul kembali setelah merge"
git commit -m "docs(readme): cara menjalankan PWA di produksi"
```

Hindari:
- commit kosong atau hanya mengubah spasi;
- `git add .` sebelum memastikan `.env`, `node_modules`, `dist`, dan `server/data` tidak ikut;
- push langsung ke `master` setelah branch awal dibuat;
- merge PR sendiri tanpa review anggota lain.

## Jika branch tertinggal dari `master`

```bash
git checkout <nama-branch>
git fetch origin
git merge origin/master
# selesaikan konflik, lalu:
git add <file-yang-konflik>
git commit
git push
```

Untuk branch fitur, rebase juga boleh:

```bash
git fetch origin
git rebase origin/master
git push --force-with-lease origin <nama-branch>
```

## File yang tidak boleh di-commit

- `.env` (berisi API key/secret)
- `node_modules/`
- `dist/` dan `dev-dist/`
- `server/data/` (data akun, snapshot cloud, langganan push)
- `PANDUAN_GIT_contoh.md` (hanya template)

## Saran commit lanjutan (agar kontribusi makin kuat)

- **A:** tambahkan screenshot aplikasi ke README, dokumentasikan alur deploy Vercel + backend, dan cek ulang `CORS_ORIGIN`.
- **B:** tambahkan tes parser ICS, uji impor Moodle/Canvas, dan dokumentasikan contoh konfigurasi tiap LMS.
- **C:** uji push di Chrome/Android, jalankan Lighthouse PWA, dokumentasikan pembuatan VAPID key, dan uji `docker compose up --build`.
- Semua anggota: commit perbaikan nyata dari hasil pengujian, bukan commit kosong.

---

## Ringkasan branch

| Branch | Pemilik | Merge ke `master` |
|---|---|---|
| `feat/cloud-sync` | A | ke-1 |
| `feat/reminders-pwa` | C | ke-2 |
| `feat/rooms-integrations` | B | ke-3 |
| `feat/integration-docs` | A | ke-4 (terakhir) |
