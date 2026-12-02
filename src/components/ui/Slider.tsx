import React, { forwardRef, useId } from 'react';

export interface SliderProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  valueDisplay?: string | number;
  min?: number;
  max?: number;
  step?: number;
}

export const Slider = forwardRef<HTMLInputElement, SliderProps>(
  ({ label, valueDisplay, min = 0, max = 100, step = 1, className = '', id, ...props }, ref) => {
    const generatedId = useId();
    const sliderId = id || generatedId;

    return (
      <div className="w-full flex flex-col gap-2 text-left">
        {(label || valueDisplay !== undefined) && (
          <div className="flex items-center justify-between text-xs font-semibold">
            {label && <label htmlFor={sliderId} className="text-[var(--fg-muted)] tracking-wide">{label}</label>}
            {valueDisplay !== undefined && <span className="text-[var(--accent)] font-bold">{valueDisplay}</span>}
          </div>
        )}
        <input
          ref={ref}
          type="range"
          id={sliderId}
          min={min}
          max={max}
          step={step}
          className={`w-full accent-[var(--accent)] bg-[var(--surface-hover)] rounded-lg h-2 cursor-pointer transition-all ${className}`}
          {...props}
        />
      </div>
    );
  }
);

Slider.displayName = 'Slider';
