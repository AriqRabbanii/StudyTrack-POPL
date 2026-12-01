import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { aiChatService, aiContextService } from '../services';
import type { AIStatusResponse } from '../services/AIChatService';
import type { ChatSession, PdfAttachmentPayload } from '../types';

function makeTitleFromMessage(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 38) return clean;
  return `${clean.slice(0, 38)}...`;
}

export function useAIChat() {
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    const existing = aiChatService.getSessions();
    if (existing.length > 0) return existing;
    const initial = aiChatService.createSession('Percakapan Baru');
    aiChatService.saveSessions([initial]);
    return [initial];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const existing = aiChatService.getSessions();
    return existing[0]?.id ?? '';
  });

  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AIStatusResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!activeSessionId && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSessionId, sessions]);

  useEffect(() => {
    aiChatService.saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    let active = true;
    aiChatService
      .getStatus()
      .then((status) => {
        if (active) setAiStatus(status);
      })
      .catch(() => {
        if (active) {
          setAiStatus({ configured: false, provider: 'google-gemini', model: '-' });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0] ?? null,
    [sessions, activeSessionId],
  );

  const contextSnapshot = useMemo(() => aiContextService.buildContext(), [sessions]);

  const createNewChat = useCallback(() => {
    if (isStreaming) return;
    setError(null);
    const created = aiChatService.createSession('Percakapan Baru');
    setSessions((prev) => [created, ...prev]);
    setActiveSessionId(created.id);
  }, [isStreaming]);

  const selectSession = useCallback(
    (id: string) => {
      if (isStreaming) return;
      setError(null);
      setActiveSessionId(id);
    },
    [isStreaming],
  );

  const renameSession = useCallback((id: string, newTitle: string) => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setSessions((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, title: trimmed, updatedAt: new Date().toISOString() } : s,
      ),
    );
  }, []);

  const deleteSession = useCallback(
    (id: string) => {
      if (isStreaming) return;
      setError(null);
      setSessions((prev) => {
        const filtered = prev.filter((s) => s.id !== id);
        if (filtered.length === 0) {
          const fresh = aiChatService.createSession('Percakapan Baru');
          setActiveSessionId(fresh.id);
          return [fresh];
        }
        if (activeSessionId === id) {
          setActiveSessionId(filtered[0].id);
        }
        return filtered;
      });
    },
    [activeSessionId, isStreaming],
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string, attachment?: PdfAttachmentPayload) => {
      const text = rawText.trim();
      if ((!text && !attachment) || isStreaming || !activeSession) return;

      setError(null);
      const targetSessionId = activeSession.id;
      const priorMessages = activeSession.messages;
      const displayText =
        text || (attachment ? `Tolong analisis dan rangkum dokumen PDF "${attachment.name}".` : '');
      const attachmentMeta = attachment
        ? { name: attachment.name, size: attachment.size }
        : undefined;
      const userMsg = aiChatService.createMessage('user', displayText, false, attachmentMeta);
      const assistantMsg = aiChatService.createMessage('model', '');
      const nowIso = new Date().toISOString();

      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== targetSessionId) return s;
          const shouldRename = s.messages.length === 0 && s.title === 'Percakapan Baru';
          return {
            ...s,
            title: shouldRename ? makeTitleFromMessage(text || attachment?.name || 'Percakapan Baru') : s.title,
            updatedAt: nowIso,
            messages: [...s.messages, userMsg, assistantMsg],
          };
        }),
      );

      setIsStreaming(true);
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const freshContext = aiContextService.buildContext();
        let accumulated = '';

        await aiChatService.streamMessage(
          text,
          priorMessages,
          freshContext,
          (chunk) => {
            accumulated += chunk;
            setSessions((prev) =>
              prev.map((s) => {
                if (s.id !== targetSessionId) return s;
                return {
                  ...s,
                  updatedAt: new Date().toISOString(),
                  messages: s.messages.map((m) =>
                    m.id === assistantMsg.id ? { ...m, text: accumulated } : m,
                  ),
                };
              }),
            );
          },
          controller.signal,
          attachment,
        );
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          setSessions((prev) =>
            prev.map((s) => {
              if (s.id !== targetSessionId) return s;
              return {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantMsg.id && !m.text.trim()
                    ? { ...m, text: '_Respons dihentikan oleh pengguna._' }
                    : m,
                ),
              };
            }),
          );
          return;
        }

        const errMessage =
          err instanceof Error ? err.message : 'Gagal menghubungi StudyTrack AI.';
        setError(errMessage);
        setSessions((prev) =>
          prev.map((s) => {
            if (s.id !== targetSessionId) return s;
            return {
              ...s,
              messages: s.messages.map((m) =>
                m.id === assistantMsg.id
                  ? { ...m, text: errMessage, isError: true }
                  : m,
              ),
            };
          }),
        );
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [activeSession, isStreaming],
  );

  return {
    sessions,
    activeSession,
    isStreaming,
    error,
    aiStatus,
    contextSnapshot,
    createNewChat,
    selectSession,
    renameSession,
    deleteSession,
    sendMessage,
    stopStreaming,
    clearError: () => setError(null),
  };
}
