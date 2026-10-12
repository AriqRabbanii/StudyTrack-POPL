import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  action?: ReactNode;
}

export default function PageHeader({ title, subtitle, badge, action }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <h1>{title}</h1>
          {badge}
        </div>
        {subtitle && <p className="subtitle">{subtitle}</p>}
      </div>
      {action && <div className="page-header-actions">{action}</div>}
    </header>
  );
}
