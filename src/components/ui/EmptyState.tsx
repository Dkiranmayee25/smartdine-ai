import React from 'react';
import { Utensils } from 'lucide-react';
import { Button } from './Button.js';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = ''
}) => {
  return (
    <div className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 max-w-md mx-auto space-y-4 ${className}`}>
      <div className="w-14 h-14 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)] shadow-xs">
        {icon || <Utensils className="w-7 h-7" />}
      </div>
      <div className="space-y-1.5">
        <h3 className="font-serif text-lg font-bold text-[var(--fg)]">{title}</h3>
        {description && <p className="text-xs text-[var(--fg-subtle)] leading-relaxed">{description}</p>}
      </div>
      {actionLabel && onAction && (
        <Button onClick={onAction} size="sm" variant="primary">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
