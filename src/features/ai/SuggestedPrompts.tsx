import { IconSparkles } from '../../components/icons';

interface SuggestedPromptsProps {
  onSelectPrompt: (prompt: string) => void;
  disabled?: boolean;
}

const PROMPTS = [
  {
    category: 'Data StudyTrack',
    text: 'Apa saja tugas saya yang belum selesai dan mana yang paling mendesak?',
  },
  {
    category: 'Jadwal Kuliah',
    text: 'Apa jadwal kuliah saya hari ini dan kapan jamnya?',
  },
  {
    category: 'Evaluasi Belajar',
    text: 'Analisis waktu belajar Pomodoro saya minggu ini dan berikan rekomendasi belajar.',
  },
  {
    category: 'Materi Kuliah',
    text: 'Bantu saya memahami konsep database normalization (1NF, 2NF, 3NF) dengan contoh sederhana.',
  },
];

export default function SuggestedPrompts({ onSelectPrompt, disabled }: SuggestedPromptsProps) {
  return (
    <div className="ai-prompts-grid">
      {PROMPTS.map((item) => (
        <button
          key={item.text}
          type="button"
          className="ai-prompt-card"
          disabled={disabled}
          onClick={() => onSelectPrompt(item.text)}
        >
          <span className="ai-prompt-cat">
            <IconSparkles size={12} /> {item.category}
          </span>
          <span className="ai-prompt-text">{item.text}</span>
        </button>
      ))}
    </div>
  );
}
