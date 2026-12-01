import { useState, type ReactNode } from 'react';
import { IconBot, IconCheck, IconCopy, IconFileText } from '../../components/icons';
import type { ChatMessage as ChatMessageType } from '../../types';

function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ChatMessageProps {
  message: ChatMessageType;
  isStreamingThis?: boolean;
}

function renderInline(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return <strong key={idx}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code key={idx} className="ai-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    }
    return token;
  });
}

function renderMarkdownBlocks(content: string): ReactNode[] {
  const parts = content.split(/(```[\s\S]*?```)/g);
  const nodes: ReactNode[] = [];

  parts.forEach((part, partIdx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3);
      const firstNewline = inner.indexOf('\n');
      const lang = firstNewline > -1 ? inner.slice(0, firstNewline).trim() : '';
      const code = firstNewline > -1 ? inner.slice(firstNewline + 1) : inner;

      nodes.push(
        <pre key={`code-${partIdx}`} className="ai-code-block">
          {lang && <span className="ai-code-lang">{lang}</span>}
          <code>{code.trimEnd()}</code>
        </pre>,
      );
      return;
    }

    const lines = part.split('\n');
    let listItems: string[] = [];
    let listType: 'ul' | 'ol' | null = null;

    const flushList = (keySuffix: string) => {
      if (listItems.length === 0 || !listType) return;
      const Tag = listType;
      nodes.push(
        <Tag key={`list-${partIdx}-${keySuffix}`} className="ai-list">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </Tag>,
      );
      listItems = [];
      listType = null;
    };

    lines.forEach((line, lineIdx) => {
      const trimmed = line.trim();
      const bulletMatch = trimmed.match(/^[-*]\s+(.+)$/);
      const numberMatch = trimmed.match(/^\d+\.\s+(.+)$/);

      if (bulletMatch) {
        if (listType === 'ol') flushList(`ol-${lineIdx}`);
        listType = 'ul';
        listItems.push(bulletMatch[1]);
        return;
      }

      if (numberMatch) {
        if (listType === 'ul') flushList(`ul-${lineIdx}`);
        listType = 'ol';
        listItems.push(numberMatch[1]);
        return;
      }

      flushList(`end-${lineIdx}`);

      if (!trimmed) {
        return;
      }

      if (trimmed.startsWith('### ')) {
        nodes.push(
          <h4 key={`h4-${partIdx}-${lineIdx}`} className="ai-heading">
            {renderInline(trimmed.slice(4))}
          </h4>,
        );
      } else if (trimmed.startsWith('## ')) {
        nodes.push(
          <h3 key={`h3-${partIdx}-${lineIdx}`} className="ai-heading">
            {renderInline(trimmed.slice(3))}
          </h3>,
        );
      } else {
        nodes.push(
          <p key={`p-${partIdx}-${lineIdx}`} className="ai-paragraph">
            {renderInline(trimmed)}
          </p>,
        );
      }
    });

    flushList('tail');
  });

  return nodes;
}

export default function ChatMessage({ message, isStreamingThis }: ChatMessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    if (!message.text) return;
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Abaikan jika clipboard API tidak tersedia
    }
  };

  return (
    <div className={`ai-msg-row ${isUser ? 'user' : 'assistant'}`}>
      {!isUser && (
        <div className="ai-avatar" aria-hidden="true">
          <IconBot size={18} />
        </div>
      )}

      <div className={`ai-bubble ${isUser ? 'user' : 'assistant'}${message.isError ? ' error' : ''}`}>
        <div className="ai-bubble-meta">
          <span className="ai-sender">{isUser ? 'Kamu' : 'StudyTrack AI'}</span>
          {!isUser && message.text && !isStreamingThis && !message.isError && (
            <button
              type="button"
              className="ai-copy-btn"
              onClick={handleCopy}
              aria-label="Salin jawaban AI"
              title="Salin jawaban"
            >
              {copied ? (
                <>
                  <IconCheck size={13} /> Tersalin
                </>
              ) : (
                <>
                  <IconCopy size={13} /> Salin
                </>
              )}
            </button>
          )}
        </div>

        <div className="ai-bubble-body">
          {message.attachment && (
            <div className="ai-msg-attachment">
              <IconFileText size={14} />
              <span className="ai-msg-attachment-name">{message.attachment.name}</span>
              <span className="ai-msg-attachment-size">
                {formatAttachmentSize(message.attachment.size)}
              </span>
            </div>
          )}
          {!message.text && isStreamingThis ? (
            <div className="ai-typing" aria-label="AI sedang mengetik">
              <span />
              <span />
              <span />
            </div>
          ) : isUser ? (
            <p className="ai-paragraph" style={{ whiteSpace: 'pre-wrap' }}>
              {message.text}
            </p>
          ) : (
            renderMarkdownBlocks(message.text)
          )}
        </div>
      </div>
    </div>
  );
}
