import { useEffect, useRef, useState } from 'react';
import PageHeader from '../../components/PageHeader';
import {
  IconBot,
  IconCalendar,
  IconHistory,
  IconSparkles,
  IconTasks,
  IconTimer,
} from '../../components/icons';
import type { AIStatusResponse } from '../../services/AIChatService';
import type { ChatSession, PdfAttachmentPayload, StudyContextPayload } from '../../types';
import ChatInput from './ChatInput';
import ChatMessage from './ChatMessage';
import ChatSidebar from './ChatSidebar';
import SuggestedPrompts from './SuggestedPrompts';

interface AIAssistantViewProps {
  sessions: ChatSession[];
  activeSession: ChatSession | null;
  isStreaming: boolean;
  error: string | null;
  aiStatus: AIStatusResponse | null;
  contextSnapshot: StudyContextPayload;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  onRenameSession: (id: string, title: string) => void;
  onDeleteSession: (id: string) => void;
  onSend: (text: string, attachment?: PdfAttachmentPayload) => void;
  onStop: () => void;
  onClearError: () => void;
}

export default function AIAssistantView({
  sessions,
  activeSession,
  isStreaming,
  error,
  aiStatus,
  contextSnapshot,
  onNewChat,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onSend,
  onStop,
  onClearError,
}: AIAssistantViewProps) {
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const messages = activeSession?.messages ?? [];
  const pendingCount = contextSnapshot.taskStats.pending + contextSnapshot.taskStats.inProgress;
  const todayCoursesCount = contextSnapshot.courses.filter((c) => c.isToday).length;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.text]);

  return (
    <>
      <PageHeader
        title="StudyTrack AI"
        subtitle="Your Personal Study Assistant — tanya materi kuliah atau analisis tugas, jadwal, dan progres belajarmu."
        badge={
          <span className="chip">
            <IconSparkles size={13} style={{ display: 'inline', marginRight: '4px' }} />
            Gemini AI
          </span>
        }
        action={
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className="btn secondary sm ai-mobile-history-btn"
              onClick={() => setShowHistoryMobile((v) => !v)}
            >
              <IconHistory size={16} /> Riwayat ({sessions.length})
            </button>
          </div>
        }
      />

      {/* Context & Status Strip */}
      <div className="ai-context-bar">
        <div className="ai-context-chips">
          <span className="badge">
            <IconTasks size={13} /> {pendingCount} tugas aktif
          </span>
          <span className="badge">
            <IconCalendar size={13} /> {todayCoursesCount} kuliah hari ini
          </span>
          <span className="badge">
            <IconTimer size={13} /> {contextSnapshot.pomodoro.weeklyMinutes} mnt fokus (7 hari)
          </span>
        </div>

        <div className="ai-status-pill">
          <span
            className={`ai-status-dot ${
              aiStatus === null ? 'checking' : aiStatus.configured ? 'ready' : 'warn'
            }`}
          />
          <span>
            {aiStatus === null
              ? 'Memeriksa koneksi AI...'
              : aiStatus.configured
              ? `Terhubung (${aiStatus.model})`
              : 'API Key belum dikonfigurasi'}
          </span>
        </div>
      </div>

      {aiStatus && !aiStatus.configured && (
        <div className="form-error" style={{ marginBottom: '16px' }} role="status">
          Backend StudyTrack belum memiliki <code>GEMINI_API_KEY</code> atau server backend belum berjalan.
          Isi <code>GEMINI_API_KEY</code> di file <code>.env</code> backend untuk mengaktifkan percakapan AI.
        </div>
      )}

      {error && (
        <div
          className="form-error"
          style={{
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
          }}
          role="alert"
        >
          <span>{error}</span>
          <button type="button" className="btn ghost sm" onClick={onClearError}>
            Tutup
          </button>
        </div>
      )}

      <div className="ai-workspace">
        <div className={`ai-sidebar-wrap${showHistoryMobile ? ' open' : ''}`}>
          <ChatSidebar
            sessions={sessions}
            activeId={activeSession?.id ?? ''}
            isStreaming={isStreaming}
            onNewChat={() => {
              onNewChat();
              setShowHistoryMobile(false);
            }}
            onSelect={(id) => {
              onSelectSession(id);
              setShowHistoryMobile(false);
            }}
            onRename={onRenameSession}
            onDelete={onDeleteSession}
          />
        </div>

        <section className="panel ai-chat-panel" aria-label="Ruang percakapan StudyTrack AI">
          <div className="ai-messages-area">
            {messages.length === 0 ? (
              <div className="ai-welcome">
                <div className="ai-welcome-icon">
                  <IconBot size={32} />
                </div>
                <h2>Halo! Saya StudyTrack AI</h2>
                <p className="muted">
                  Tanyakan konsep materi kuliah, minta rangkuman belajar, atau tanyakan daftar tugas,
                  jadwal kuliah, dan statistik Pomodoro kamu saat ini.
                </p>
                <SuggestedPrompts onSelectPrompt={onSend} disabled={isStreaming} />
              </div>
            ) : (
              <div className="ai-messages-list">
                {messages.map((msg, idx) => (
                  <ChatMessage
                    key={msg.id}
                    message={msg}
                    isStreamingThis={
                      isStreaming && idx === messages.length - 1 && msg.role === 'model'
                    }
                  />
                ))}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          <ChatInput
            isStreaming={isStreaming}
            onSend={onSend}
            onStop={onStop}
          />
        </section>
      </div>
    </>
  );
}
