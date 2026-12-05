import type { ReactNode } from 'react';
import { Card } from './Card';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <Card className="text-center py-12 px-6">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-sky-100 dark:bg-sky-900/40 text-duo-blue mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-extrabold text-slate-900 dark:text-slate-100 mb-1.5">
        {title}
      </h3>
      <p className="mx-auto max-w-md text-sm text-slate-500 dark:text-slate-400 mb-6">
        {description}
      </p>
      {action}
    </Card>
  );
}
