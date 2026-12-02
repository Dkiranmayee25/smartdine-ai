import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'accent' | 'neutral';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  dot = false,
  children,
  className = '',
  ...props
}) => {
  const sizeClasses = {
    sm: 'text-[10px] px-1.5 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-0.5 gap-1.5'
  };

  const variantClasses = {
    default: 'bg-[var(--surface-hover)] text-[var(--fg-muted)] border-[var(--border)]',
    accent: 'bg-[var(--accent)]/15 text-[var(--accent)] border-[var(--accent)]/30 font-semibold',
    success: 'bg-[var(--success)]/15 text-[var(--success)] border-[var(--success)]/30 font-semibold',
    warning: 'bg-[var(--warning)]/15 text-[var(--warning)] border-[var(--warning)]/30 font-semibold',
    danger: 'bg-[var(--danger)]/15 text-[var(--danger)] border-[var(--danger)]/30 font-semibold',
    neutral: 'bg-stone-500/10 text-[var(--fg-subtle)] border-stone-500/20'
  };

  const dotClasses = {
    default: 'bg-[var(--fg-muted)]',
    accent: 'bg-[var(--accent)]',
    success: 'bg-[var(--success)]',
    warning: 'bg-[var(--warning)]',
    danger: 'bg-[var(--danger)]',
    neutral: 'bg-stone-400'
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border font-medium tracking-wide uppercase ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotClasses[variant]}`} aria-hidden="true" />}
      {children}
    </span>
  );
};
