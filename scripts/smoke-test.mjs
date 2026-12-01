/* Smoke test end-to-end untuk backend StudyTrack.
 * Jalankan backend di http://localhost:3001, lalu:
 *   node scripts/smoke-test.mjs
 */

import { io } from 'socket.io-client';

const BASE_URL = process.env.SMOKE_BASE_URL ?? 'http://localhost:3001';

let passed = 0;
let failed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

async function request(path, init = {}, token = null) {
  const headers = { ...(init.headers ?? {}) };
  if (init.body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

function waitForEvent(socket, event, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout menunggu ${event}`)), timeoutMs);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function emitAck(socket, event, payload, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout ack ${event}`)), timeoutMs);
    socket.emit(event, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

async function main() {
  console.log(`\nStudyTrack smoke test → ${BASE_URL}\n`);

  /* ---------------------------------------------------------------- */
  console.log('[Health & AI]');
  const health = await request('/api/health');
  check('GET /api/health → 200', health.status === 200 && health.data.status === 'ok');
  const aiStatus = await request('/api/ai/status');
  check('GET /api/ai/status → 200', aiStatus.status === 200 && typeof aiStatus.data.configured === 'boolean');

  /* ---------------------------------------------------------------- */
  console.log('\n[Auth & Cloud Sync]');
  const email = `smoke-${Date.now()}@studytrack.local`;
  const password = 'SmokeTest123!';
  const register = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name: 'Smoke Tester', email, password }),
  });
  check('POST /api/auth/register → 201', register.status === 201 && Boolean(register.data.token), JSON.stringify(register.data));
  const token = register.data.token;

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  check('POST /api/auth/login → 200', login.status === 200 && Boolean(login.data.token));

  const badLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: 'salah-password' }),
  });
  check('Login password salah → 401', badLogin.status === 401);

  const me = await request('/api/auth/me', {}, token);
  check('GET /api/auth/me → 200 + workspace', me.status === 200 && Boolean(me.data.workspace?.id));
  check('GET /api/auth/me tanpa token → 401', (await request('/api/auth/me')).status === 401);

  const now = new Date().toISOString();
  const payload = {
    data: {
      courses: [
        {
          id: 'course-smoke-1',
          name: 'Basis Data',
          day: 1,
          start: '08:00',
          end: '10:00',
          room: 'Lab 3',
          color: '#6366f1',
          updatedAt: now,
          deletedAt: null,
        },
      ],
      tasks: [
        {
          id: 'task-smoke-1',
          title: 'Tugas Normalisasi',
          courseId: 'course-smoke-1',
          courseLabel: 'Basis Data',
          deadline: '2026-12-15',
          priority: 'tinggi',
          status: 'belum',
          completedAt: null,
          updatedAt: now,
          deletedAt: null,
        },
      ],
      sessions: [
        { id: 'session-smoke-1', date: '2026-12-01', minutes: 25, taskId: 'task-smoke-1', updatedAt: now, deletedAt: null },
      ],
      pomodoroSettings: { focusMinutes: 30, breakMinutes: 7, updatedAt: now },
    },
  };

  const sync1 = await request('/api/sync', { method: 'POST', body: JSON.stringify(payload) }, token);
  check('POST /api/sync → 200 + data masuk', sync1.status === 200 && sync1.data.data.tasks.length === 1);
  check('POST /api/sync menaikkan revisi', sync1.data.revision >= 1);

  const newer = new Date(Date.now() + 2000).toISOString();
  const sync2 = await request(
    '/api/sync',
    {
      method: 'POST',
      body: JSON.stringify({
        data: {
          ...payload.data,
          tasks: [{ ...payload.data.tasks[0], status: 'selesai', updatedAt: newer }],
        },
      }),
    },
    token,
  );
  check(
    'Merge last-write-wins (task lebih baru menang)',
    sync2.status === 200 && sync2.data.data.tasks[0].status === 'selesai',
    JSON.stringify(sync2.data.data.tasks),
  );

  const deletedAt = new Date(Date.now() + 4000).toISOString();
  const sync3 = await request(
    '/api/sync',
    {
      method: 'POST',
      body: JSON.stringify({
        data: {
          ...payload.data,
          courses: [{ ...payload.data.courses[0], deletedAt, updatedAt: deletedAt }],
        },
      }),
    },
    token,
  );
  check(
    'Tombstone ikut tersinkron',
    sync3.status === 200 && sync3.data.data.courses[0].deletedAt === deletedAt,
  );

  const fetched = await request('/api/sync', {}, token);
  check('GET /api/sync membaca snapshot tersimpan', fetched.status === 200 && fetched.data.data.tasks[0].status === 'selesai');
  check('GET /api/sync tanpa token → 401', (await request('/api/sync')).status === 401);

  const invalidSync = await request(
    '/api/sync',
    { method: 'POST', body: JSON.stringify({ data: { tasks: [{ id: '' }] } }) },
    token,
  );
  check('POST /api/sync payload invalid → 400', invalidSync.status === 400);

  /* ---------------------------------------------------------------- */
  console.log('\n[Study Rooms & Socket.IO]');
  const hostId = `host-${Date.now()}`;
  const guestId = `guest-${Date.now()}`;
  const createRoom = await request('/api/rooms', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Smoke Room',
      host: { id: hostId, name: 'Host Smoke' },
      settings: { focusMinutes: 25, breakMinutes: 5 },
    }),
  });
  check('POST /api/rooms → 201', createRoom.status === 201 && Boolean(createRoom.data.room?.code));
  const code = createRoom.data.room?.code;

  const list = await request('/api/rooms');
  check('GET /api/rooms → 200', list.status === 200 && Array.isArray(list.data.rooms));
  const detail = await request(`/api/rooms/${code}`);
  check('GET /api/rooms/:code → 200', detail.status === 200 && detail.data.room.code === code);
  check('GET /api/rooms/tidakada → 404', (await request('/api/rooms/XXXXXX')).status === 404);

  const hostSocket = io(BASE_URL, { transports: ['websocket'] });
  const guestSocket = io(BASE_URL, { transports: ['websocket'] });

  try {
    await Promise.all([waitForEvent(hostSocket, 'connect'), waitForEvent(guestSocket, 'connect')]);
    const hostJoin = await emitAck(hostSocket, 'room:join', {
      code,
      participant: { id: hostId, name: 'Host Smoke' },
    });
    check('Socket host join → ok + isHost', hostJoin.ok === true && hostJoin.isHost === true);

    const guestStatePromise = waitForEvent(guestSocket, 'room:state');
    const guestJoin = await emitAck(guestSocket, 'room:join', {
      code,
      participant: { id: guestId, name: 'Guest Smoke' },
    });
    check('Socket guest join → ok + 2 peserta', guestJoin.ok === true && guestJoin.state.members.length === 2);
    const guestState = await guestStatePromise;
    check('Broadcast room:state diterima peserta lain', guestState.members.length === 2);

    const start = await emitAck(hostSocket, 'room:timer', {
      code,
      participantId: hostId,
      action: 'start',
    });
    check('Host memulai timer bersama', start.ok === true && start.state.timer.running === true);

    const guestTimerAttempt = await emitAck(guestSocket, 'room:timer', {
      code,
      participantId: guestId,
      action: 'pause',
    });
    check('Guest tidak boleh mengatur timer', guestTimerAttempt.ok === false);

    const chatStatePromise = waitForEvent(guestSocket, 'room:state');
    const chat = await emitAck(guestSocket, 'room:chat', {
      code,
      participantId: guestId,
      text: 'Halo dari smoke test',
    });
    const chatState = await chatStatePromise;
    check(
      'Chat tersinkron ke peserta',
      chat.ok === true && chatState.messages.some((m) => m.text === 'Halo dari smoke test'),
    );

    const pause = await emitAck(hostSocket, 'room:timer', {
      code,
      participantId: hostId,
      action: 'pause',
    });
    check('Host menjeda timer', pause.ok === true && pause.state.timer.running === false);
  } finally {
    hostSocket.disconnect();
    guestSocket.disconnect();
  }

  /* ---------------------------------------------------------------- */
  console.log('\n[Integrations]');
  const providers = await request('/api/integrations/providers');
  check(
    'GET /api/integrations/providers → 3 adapter',
    providers.status === 200 &&
      providers.data.providers.length === 3 &&
      ['ics', 'moodle', 'canvas'].every((id) => providers.data.providers.some((p) => p.id === id)),
  );

  const invalidProvider = await request('/api/integrations/preview', {
    method: 'POST',
    body: JSON.stringify({ provider: 'unknown', config: {} }),
  });
  check('Preview provider tidak dikenal → 404', invalidProvider.status === 404);

  const missingConfig = await request('/api/integrations/preview', {
    method: 'POST',
    body: JSON.stringify({ provider: 'moodle', config: {} }),
  });
  check('Preview tanpa konfigurasi wajib → 422', missingConfig.status === 422);

  const ssrf = await request('/api/integrations/preview', {
    method: 'POST',
    body: JSON.stringify({ provider: 'ics', config: { feedUrl: 'http://localhost:3001/api/health' } }),
  });
  check('URL lokal ditolak (SSRF guard) → 422', ssrf.status === 422);

  const savedWithoutAuth = await request('/api/integrations');
  check('GET /api/integrations tanpa token → 401', savedWithoutAuth.status === 401);
  const savedWithAuth = await request('/api/integrations', {}, token);
  check('GET /api/integrations dengan token → 200', savedWithAuth.status === 200);

  /* ---------------------------------------------------------------- */
  console.log('\n[Notifications & Reminders]');
  const vapid = await request('/api/notifications/vapid-public-key');
  check('GET VAPID public key', vapid.status === 200 && typeof vapid.data.publicKey === 'string' && vapid.data.publicKey.length > 20);

  const status = await request('/api/notifications/status', {}, token);
  check(
    'GET /api/notifications/status → preferensi default',
    status.status === 200 && status.data.preferences?.taskLeadHours?.tinggi === 48,
  );

  const prefsPayload = {
    enabled: true,
    taskLeadHours: { tinggi: 36, sedang: 20, rendah: 8 },
    classLeadMinutes: 15,
    dailySummary: false,
    dailySummaryTime: '20:00',
    dailyGoalMinutes: 90,
    quietStart: '21:30',
    quietEnd: '05:30',
    timeZone: 'Asia/Jakarta',
  };
  const savePrefs = await request(
    '/api/notifications/preferences',
    { method: 'PUT', body: JSON.stringify(prefsPayload) },
    token,
  );
  check('PUT preferensi pengingat → tersimpan', savePrefs.status === 200 && savePrefs.data.preferences.classLeadMinutes === 15);

  const fetchedPrefs = await request('/api/notifications/preferences', {}, token);
  check('GET preferensi pengingat → persisten', fetchedPrefs.status === 200 && fetchedPrefs.data.preferences.dailySummary === false);

  const testPush = await request('/api/notifications/test', { method: 'POST' }, token);
  check('POST notifikasi uji tanpa langganan → 400', testPush.status === 400);

  /* ---------------------------------------------------------------- */
  console.log(`\nHasil: ${passed} lulus, ${failed} gagal.`);
  if (failed > 0) {
    console.log('Gagal:', failures.join(', '));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('\nSmoke test error:', err);
  process.exitCode = 1;
});
