import type { ReactNode } from 'react';
import { IconSparkles } from './icons';

interface EmptyStateProps {
  title: string;
  hint: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export default function EmptyState({ title, hint, icon, action }: EmptyStateProps) {
  return (
    <div className="empty">
      <div className="empty-icon-wrap" aria-hidden="true">
        {icon ?? <IconSparkles size={28} />}
      </div>
      <p className="empty-title">{title}</p>
      <p className="empty-hint">{hint}</p>
      {action && <div style={{ marginTop: '8px' }}>{action}</div>}
    </div>
  );
}
