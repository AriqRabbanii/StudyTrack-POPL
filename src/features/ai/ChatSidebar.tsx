import { useState } from 'react';
import {
  IconCheck,
  IconMessageSquare,
  IconPencil,
  IconPlus,
  IconTrash,
} from '../../components/icons';
import type { ChatSession } from '../../types';

interface ChatSidebarProps {
  sessions: ChatSession[];
  activeId: string;
  isStreaming: boolean;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

function formatSessionTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ChatSidebar({
  sessions,
  activeId,
  isStreaming,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
}: ChatSidebarProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const startRename = (session: ChatSession) => {
    setEditingId(session.id);
    setDraftTitle(session.title);
  };

  const commitRename = (id: string) => {
    if (draftTitle.trim()) {
      onRename(id, draftTitle.trim());
    }
    setEditingId(null);
  };

  return (
    <aside className="ai-history-panel" aria-label="Riwayat percakapan">
      <button
        type="button"
        className="btn primary"
        style={{ width: '100%' }}
        onClick={onNewChat}
        disabled={isStreaming}
      >
        <IconPlus size={17} /> Chat Baru
      </button>

      <div className="ai-history-header">
        <span>Riwayat Percakapan</span>
        <span className="badge">{sessions.length}</span>
      </div>

      <ul className="ai-history-list">
        {sessions.map((session) => {
          const isActive = session.id === activeId;
          const isEditing = editingId === session.id;

          return (
            <li
              key={session.id}
              className={`ai-history-item${isActive ? ' active' : ''}`}
            >
              {isEditing ? (
                <div className="ai-rename-row">
                  <input
                    type="text"
                    value={draftTitle}
                    autoFocus
                    maxLength={60}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename(session.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                  />
                  <button
                    type="button"
                    className="ai-icon-btn"
                    onClick={() => commitRename(session.id)}
                    aria-label="Simpan judul"
                  >
                    <IconCheck size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="ai-history-select"
                    onClick={() => onSelect(session.id)}
                    disabled={isStreaming}
                  >
                    <IconMessageSquare size={15} />
                    <div className="ai-history-text">
                      <span className="ai-history-title">{session.title}</span>
                      <span className="ai-history-time">
                        {formatSessionTime(session.updatedAt)}
                      </span>
                    </div>
                  </button>
                  <div className="ai-history-actions">
                    <button
                      type="button"
                      className="ai-icon-btn"
                      onClick={() => startRename(session)}
                      disabled={isStreaming}
                      title="Ganti judul"
                      aria-label={`Ganti judul ${session.title}`}
                    >
                      <IconPencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="ai-icon-btn danger"
                      onClick={() => onDelete(session.id)}
                      disabled={isStreaming}
                      title="Hapus percakapan"
                      aria-label={`Hapus ${session.title}`}
                    >
                      <IconTrash size={13} />
                    </button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
