import { useRef, useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { IconClose, IconFileText, IconPaperclip, IconSend, IconStop } from '../../components/icons';
import type { PdfAttachmentPayload } from '../../types';

interface ChatInputProps {
  disabled?: boolean;
  isStreaming: boolean;
  onSend: (text: string, attachment?: PdfAttachmentPayload) => void;
  onStop: () => void;
}

const MAX_LENGTH = 4000;
const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Gagal membaca isi file PDF.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file PDF.'));
    reader.readAsDataURL(file);
  });
}

export default function ChatInput({
  disabled,
  isStreaming,
  onSend,
  onStop,
}: ChatInputProps) {
  const [value, setValue] = useState('');
  const [attachment, setAttachment] = useState<PdfAttachmentPayload | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canSubmit = (Boolean(value.trim()) || Boolean(attachment)) && !isStreaming && !disabled && !isReadingFile;

  const submit = () => {
    if (!canSubmit) return;
    onSend(value.trim(), attachment ?? undefined);
    setValue('');
    setAttachment(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileError(null);
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setFileError('Hanya file PDF (.pdf) yang didukung.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setFileError('Ukuran file PDF maksimal 5 MB.');
      e.target.value = '';
      return;
    }

    setIsReadingFile(true);
    try {
      const base64 = await readFileAsBase64(file);
      setAttachment({
        name: file.name,
        mimeType: 'application/pdf',
        data: base64,
        size: file.size,
      });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Gagal membaca file PDF.');
    } finally {
      setIsReadingFile(false);
      e.target.value = '';
    }
  };

  const removeAttachment = () => {
    setAttachment(null);
    setFileError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <form className="ai-input-form" onSubmit={handleSubmit}>
      <div className="ai-input-box">
        {attachment && (
          <div className="ai-attachment-preview">
            <div className="ai-attachment-chip">
              <IconFileText size={15} />
              <span className="ai-attachment-name" title={attachment.name}>
                {attachment.name}
              </span>
              <span className="ai-attachment-size">{formatFileSize(attachment.size)}</span>
              <button
                type="button"
                className="ai-attachment-remove"
                onClick={removeAttachment}
                disabled={isStreaming}
                aria-label="Hapus lampiran PDF"
                title="Hapus PDF"
              >
                <IconClose size={14} />
              </button>
            </div>
          </div>
        )}

        {fileError && (
          <div className="ai-input-error" role="alert">
            {fileError}
          </div>
        )}

        <textarea
          rows={2}
          maxLength={MAX_LENGTH}
          value={value}
          disabled={disabled}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            attachment
              ? 'Tulis pertanyaan tentang PDF ini (atau langsung tekan Enter untuk rangkuman)...'
              : 'Tanyakan materi kuliah, tugas yang belum selesai, jadwal hari ini, atau unggah PDF...'
          }
          aria-label="Pesan untuk StudyTrack AI"
        />

        <div className="ai-input-actions">
          <div className="ai-input-left">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              style={{ display: 'none' }}
              aria-hidden="true"
            />
            <button
              type="button"
              className="btn secondary sm ai-attach-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isStreaming || isReadingFile}
              title="Unggah dokumen PDF (maks. 5 MB)"
              aria-label="Unggah PDF"
            >
              <IconPaperclip size={15} />
              <span>{isReadingFile ? 'Membaca...' : 'Upload PDF'}</span>
            </button>
            <span className="ai-char-count">
              {value.length}/{MAX_LENGTH} · Enter untuk kirim
            </span>
          </div>

          {isStreaming ? (
            <button
              type="button"
              className="btn danger-btn sm"
              onClick={onStop}
              aria-label="Hentikan respons AI"
            >
              <IconStop size={14} /> Hentikan
            </button>
          ) : (
            <button
              type="submit"
              className="btn primary sm"
              disabled={!canSubmit}
              aria-label="Kirim pesan"
            >
              <IconSend size={15} /> Kirim
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
