# StudyTrack

Dashboard produktivitas belajar untuk mahasiswa: jadwal kuliah, daftar tugas dengan deadline, timer pomodoro, dan grafik progres mingguan.

## Latar belakang, tujuan, dan manfaat

**Latar belakang.** Mahasiswa sering kewalahan mengatur jadwal kuliah, tugas, dan waktu belajar karena informasinya tersebar di banyak tempat.

**Tujuan.** Menyediakan satu tempat untuk mencatat jadwal, memantau deadline, dan melacak waktu belajar.

**Manfaat.** Mahasiswa bisa melihat prioritas harian dengan cepat, menjaga fokus lewat pomodoro, dan melihat perkembangan belajarnya dari grafik.

**Target pengguna.** Mahasiswa yang ingin mengatur kegiatan akademiknya secara mandiri.

## Fitur

- Beranda: ringkasan kuliah hari ini, tugas terdekat, dan menit belajar.
- Jadwal kuliah: tambah, ubah, hapus; kuliah yang sedang berlangsung ditandai.
- Tugas: tambah, ubah, hapus, filter status dan mata kuliah, urut deadline atau prioritas, penanda terlambat dan hampir jatuh tempo.
- Pomodoro: mode fokus dan istirahat, durasi bisa diatur, sesi fokus tercatat otomatis.
- Progres: grafik jam belajar 7 hari terakhir dan grafik status tugas (Recharts).

## Teknologi

React 18, TypeScript, Vite, React Router, Recharts, localStorage (tanpa backend), Docker + nginx.

## Struktur folder

```
src/
  components/   komponen UI bersama (Layout, Modal, EmptyState, PageHeader)
  features/     satu folder per fitur (Container + View + Form)
  hooks/        custom hooks (useSchedule, useTasks, usePomodoro, useStats)
  services/     class OOP: StorageService, BaseService, ScheduleService, TaskService, PomodoroService
  types/        definisi tipe data
  utils/        fungsi bantu tanggal dan deadline
```

## Design pattern

**1. Container-Presenter Pattern.** Setiap fitur dipisah menjadi komponen container (mengurus state dan data) dan komponen presenter/view (hanya menampilkan UI dari props).
Contoh: `features/tasks/TaskListContainer.tsx` memegang filter, urutan, dan modal, lalu mengoper data ke `features/tasks/TaskListView.tsx` yang murni tampilan. Pola yang sama dipakai di `schedule`, `pomodoro`, `stats`, dan `dashboard`.

**2. Hooks Pattern.** Logika yang dipakai ulang dipisah ke custom hooks di `src/hooks`. Contoh: `usePomodoro` berisi logika timer (interval, jeda, pergantian mode, pencatatan sesi), sehingga komponen hanya memanggil hook tersebut.

**3. Service Layer (OOP).** Akses data dibungkus class TypeScript. `StorageService<T>` membungkus localStorage, `BaseService<T>` menyediakan CRUD generik, dan `ScheduleService`, `TaskService`, `PomodoroService` mewarisi `BaseService` (inheritance) serta menambah method khusus. Komponen tidak pernah mengakses localStorage langsung, jadi sumber data bisa diganti ke API di kemudian hari tanpa mengubah komponen.

## Menjalankan secara lokal

```bash
npm install
npm run dev
```

Buka http://localhost:5173. Saat pertama kali dibuka, aplikasi memuat data contoh otomatis.

## Menjalankan dengan Docker

```bash
docker build -t USERNAME_DOCKERHUB/studytrack:v1-UTS .
docker run -p 8080:80 USERNAME_DOCKERHUB/studytrack:v1-UTS
```

Buka http://localhost:8080.

Image di Docker Hub: https://hub.docker.com/r/USERNAME_DOCKERHUB/studytrack

## Aturan Git

Branch fitur: `feat_{nama_fitur}/{dd-mm-yyyy}` (contoh `feat_pomodoro/12-10-2026`). Branch perbaikan: `fix_{nama_fitur}/{dd-mm-yyyy}`.
Commit: `feat:`, `fix:`, `style:`, `chore:` diikuti pesan deskripsi.

## Keterbatasan dan rencana pengembangan

Data masih disimpan di localStorage sehingga hanya ada di browser dan perangkat yang sama. Rencana ke depan: backend (Node.js + database) dan login agar data tersinkron antar perangkat, notifikasi deadline, peningkatan UI/UX, dan deployment penuh di GCP dengan Docker.
