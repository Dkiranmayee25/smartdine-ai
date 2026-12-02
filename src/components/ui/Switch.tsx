import React, { forwardRef, useId } from 'react';

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  description?: string;
}

export const Switch = forwardRef<HTMLInputElement, SwitchProps>(
  ({ label, description, className = '', id, checked, defaultChecked, onChange, disabled, ...props }, ref) => {
    const generatedId = useId();
    const switchId = id || generatedId;

    return (
      <label
        htmlFor={switchId}
        className={`inline-flex items-center justify-between gap-4 cursor-pointer select-none ${
          disabled ? 'opacity-50 cursor-not-allowed' : ''
        } ${className}`}
      >
        {(label || description) && (
          <div className="flex flex-col text-left">
            {label && <span className="text-sm font-medium text-[var(--fg)]">{label}</span>}
            {description && <span className="text-xs text-[var(--fg-subtle)] mt-0.5">{description}</span>}
          </div>
        )}
        <div className="relative inline-flex items-center shrink-0">
          <input
            ref={ref}
            type="checkbox"
            role="switch"
            id={switchId}
            checked={checked}
            defaultChecked={defaultChecked}
            onChange={onChange}
            disabled={disabled}
            className="peer sr-only"
            {...props}
          />
          <div className="w-11 h-6 rounded-full bg-[var(--surface-hover)] border border-[var(--border)] transition-colors duration-200 peer-checked:bg-[var(--accent)] peer-checked:border-[var(--accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus-ring)]" />
          <div className="absolute left-1 w-4 h-4 rounded-full bg-white transition-transform duration-200 shadow-sm peer-checked:translate-x-5" />
        </div>
      </label>
    );
  }
);

Switch.displayName = 'Switch';
