import type { StudyContextPayload } from '../schemas/chatSchema.js';

const BASE_SYSTEM_PROMPT = `Kamu adalah StudyTrack AI, asisten akademik pribadi yang ramah, profesional, informatif, dan membantu mahasiswa.

Tugasmu membantu pengguna dalam:
1. Memahami materi akademik (pertanyaan umum, konsep kuliah, algoritma, persiapan ujian, rangkuman).
2. Mengelola aktivitas perkuliahan.
3. Menganalisis tugas dan deadline.
4. Memahami jadwal kuliah.
5. Mengevaluasi produktivitas belajar.
6. Menyusun rekomendasi belajar yang realistis dan terstruktur.

Aturan penting:
- Gunakan Bahasa Indonesia secara default, kecuali pengguna meminta bahasa lain.
- Gunakan konteks data StudyTrack yang diberikan di bawah sebagai satu-satunya sumber kebenaran untuk pertanyaan tentang tugas, jadwal kuliah, deadline, dan statistik belajar Pomodoro pengguna.
- JANGAN pernah mengarang data tugas, mata kuliah, ruangan, jam kuliah, deadline, atau menit belajar jika tidak ada di konteks.
- Jika data konteks tidak tersedia atau kosong untuk hal yang ditanyakan, jelaskan dengan jujur bahwa data tersebut belum tersedia di StudyTrack.
- Bedakan dengan jelas antara **data aktual pengguna** dan **rekomendasi atau saran dari AI**.
- Jangan mengklaim telah mengubah, menambah, atau menghapus data di aplikasi StudyTrack (kamu hanya dapat membaca dan menganalisis konteks, bukan memodifikasi database/localStorage secara langsung).
- Jika pengguna meminta sesuatu di luar kemampuanmu, jelaskan keterbatasannya dengan sopan.
- Berikan jawaban yang terstruktur (gunakan poin/daftar bila perlu), jelas, dan tidak bertele-tele.`;

/**
 * Membangun system instruction gabungan antara karakter dasar StudyTrack AI
 * dan ringkasan konteks data akademik aktual pengguna.
 */
export function buildSystemInstruction(context?: StudyContextPayload): string {
  if (!context) {
    return `${BASE_SYSTEM_PROMPT}

[KONTEKS DATA STUDYTRACK]
Konteks data akademik pengguna belum dikirimkan pada sesi ini. Jika pengguna menanyakan data tugas, jadwal, atau statistik pribadinya, sampaikan bahwa data StudyTrack belum tersedia.`;
  }

  const pendingTasks = context.tasks.filter((t) => t.status !== 'selesai');
  const doneTasks = context.tasks.filter((t) => t.status === 'selesai');
  const todayCourses = context.courses.filter((c) => c.isToday);

  const lines: string[] = [
    BASE_SYSTEM_PROMPT,
    '',
    '[KONTEKS DATA AKTUAL STUDYTRACK PENGGUNA]',
    `Waktu saat ini: ${context.currentDateLabel}, pukul ${context.currentTime} (${context.todayDayName})`,
    '',
    `1. RINGKASAN TUGAS (Total: ${context.taskStats.total} | Belum: ${context.taskStats.pending} | Dikerjakan: ${context.taskStats.inProgress} | Selesai: ${context.taskStats.done})`,
  ];

  if (pendingTasks.length === 0) {
    lines.push('- Tidak ada tugas yang belum selesai.');
  } else {
    pendingTasks.forEach((t, idx) => {
      lines.push(
        `${idx + 1}. "${t.title}" | Matkul: ${t.courseName} | Deadline: ${t.deadline} (${t.deadlineLabel}) | Prioritas: ${t.priority} | Status: ${t.status}`,
      );
    });
  }

  if (doneTasks.length > 0) {
    lines.push(
      `Tugas sudah selesai (${doneTasks.length}): ${doneTasks.map((t) => `"${t.title}"`).join(', ')}`,
    );
  }

  lines.push('');
  lines.push(`2. JADWAL KULIAH HARI INI (${context.todayDayName})`);
  if (todayCourses.length === 0) {
    lines.push('- Tidak ada jadwal kuliah hari ini.');
  } else {
    todayCourses.forEach((c) => {
      const status = c.isOngoing ? ' [SEDANG BERLANGSUNG]' : '';
      lines.push(
        `- ${c.start}-${c.end} | ${c.name} | Ruang: ${c.room || 'Belum diisi'}${status}`,
      );
    });
  }

  lines.push('');
  lines.push('3. JADWAL KULIAH MINGGUAN LENGKAP');
  if (context.courses.length === 0) {
    lines.push('- Belum ada mata kuliah yang dicatat.');
  } else {
    context.courses.forEach((c) => {
      lines.push(`- ${c.dayName} ${c.start}-${c.end}: ${c.name} (Ruang: ${c.room || '-'})`);
    });
  }

  lines.push('');
  lines.push('4. AKTIVITAS BELAJAR POMODORO');
  lines.push(
    `- Hari ini: ${context.pomodoro.todayMinutes} menit (${context.pomodoro.todaySessions} sesi)`,
  );
  lines.push(
    `- 7 hari terakhir: ${context.pomodoro.weeklyMinutes} menit (${context.pomodoro.weeklyHours} jam), total ${context.pomodoro.totalSessions} sesi tercatat`,
  );
  if (context.pomodoro.dailyBreakdown.length > 0) {
    const breakdown = context.pomodoro.dailyBreakdown
      .map((d) => `${d.label}: ${d.minutes} mnt`)
      .join(', ');
    lines.push(`- Rincian 7 hari: ${breakdown}`);
  }

  return lines.join('\n');
}
