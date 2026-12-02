import React from 'react';
import { X } from 'lucide-react';

export interface ChipProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'accent' | 'outline' | 'surface';
  size?: 'sm' | 'md';
  selected?: boolean;
  onRemove?: () => void;
  icon?: React.ReactNode;
}

export const Chip: React.FC<ChipProps> = ({
  variant = 'default',
  size = 'md',
  selected = false,
  onRemove,
  icon,
  children,
  className = '',
  onClick,
  ...props
}) => {
  const isClickable = Boolean(onClick);

  const sizeClasses = {
    sm: 'text-xs px-2.5 py-1 gap-1.5 h-7',
    md: 'text-xs px-3.5 py-1.5 gap-2 h-8.5 font-medium'
  };

  const selectedClasses = selected
    ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)] font-semibold shadow-sm'
    : '';

  const variantClasses = {
    default: 'bg-[var(--surface-hover)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)] hover:border-[var(--fg-subtle)]',
    surface: 'bg-[var(--surface)] text-[var(--fg)] border-[var(--border)] shadow-xs hover:border-[var(--accent)]',
    accent: 'bg-[var(--accent)]/10 text-[var(--accent)] border-[var(--accent)]/20 hover:bg-[var(--accent)]/20',
    outline: 'bg-transparent text-[var(--fg-muted)] border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--fg)]'
  };

  return (
    <div
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onClick={onClick}
      onKeyDown={(e) => {
        if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick?.(e as any);
        }
      }}
      className={`inline-flex items-center rounded-full border transition-all duration-150 select-none ${
        isClickable ? 'cursor-pointer active:scale-95' : ''
      } ${sizeClasses[size]} ${selected ? selectedClasses : variantClasses[variant]} ${className}`}
      {...props}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span className="truncate">{children}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label="Remove filter"
          className="ml-0.5 -mr-1 p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
