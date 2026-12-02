import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      'aria-label': ariaLabel,
      variant = 'ghost',
      size = 'md',
      isLoading = false,
      className = '',
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseClasses =
      'inline-flex items-center justify-center transition-all duration-200 select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2';

    const sizeClasses = {
      sm: 'w-8 h-8 rounded-[var(--radius-button)] text-xs p-1.5',
      md: 'w-10 h-10 rounded-[var(--radius-button)] text-sm p-2',
      lg: 'w-12 h-12 rounded-[var(--radius-button)] text-base p-2.5'
    };

    const variantClasses = {
      primary:
        'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] shadow-sm active:scale-95',
      secondary:
        'bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg)] border border-[var(--border)] active:scale-95',
      outline:
        'bg-transparent hover:bg-[var(--surface-hover)] text-[var(--fg)] border border-[var(--border)] active:scale-95',
      ghost:
        'bg-transparent hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] active:scale-95',
      danger:
        'bg-[var(--danger)] hover:opacity-90 text-white shadow-sm active:scale-95'
    };

    return (
      <button
        ref={ref}
        aria-label={ariaLabel}
        disabled={disabled || isLoading}
        className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin text-current" aria-hidden="true" />
        ) : (
          children
        )}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
