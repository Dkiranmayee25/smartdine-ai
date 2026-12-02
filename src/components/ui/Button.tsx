import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      className = '',
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const baseClasses =
      'inline-flex items-center justify-center font-medium transition-all duration-200 select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2';

    const sizeClasses = {
      sm: 'text-xs px-3 py-1.5 rounded-[var(--radius-button)] gap-1.5 h-8',
      md: 'text-sm px-4 py-2 rounded-[var(--radius-button)] gap-2 h-10',
      lg: 'text-base px-6 py-3 rounded-[var(--radius-button)] gap-2.5 h-12'
    };

    const variantClasses = {
      primary:
        'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-semibold shadow-sm hover:shadow-md active:scale-[0.98]',
      secondary:
        'bg-[var(--surface-hover)] hover:bg-[var(--border)] text-[var(--fg)] border border-[var(--border)] active:scale-[0.98]',
      outline:
        'bg-transparent hover:bg-[var(--surface-hover)] text-[var(--fg)] border border-[var(--border)] active:scale-[0.98]',
      ghost:
        'bg-transparent hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] active:scale-[0.98]',
      danger:
        'bg-[var(--danger)] hover:opacity-90 text-white font-semibold shadow-sm active:scale-[0.98]'
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-current" aria-hidden="true" />
            <span>{children}</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="inline-flex shrink-0" aria-hidden="true">{leftIcon}</span>}
            <span>{children}</span>
            {rightIcon && <span className="inline-flex shrink-0" aria-hidden="true">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
