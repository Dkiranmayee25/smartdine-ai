import React from 'react';

export interface TabItem {
  id: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps {
  tabs: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  variant?: 'underline' | 'pills';
  size?: 'sm' | 'md';
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeId,
  onChange,
  variant = 'underline',
  size = 'md',
  className = ''
}) => {
  const sizeClasses = {
    sm: 'text-xs py-1.5 px-3 gap-1.5',
    md: 'text-sm py-2 px-4 gap-2'
  };

  return (
    <div
      role="tablist"
      className={`flex items-center gap-1 overflow-x-auto no-scrollbar select-none ${
        variant === 'underline'
          ? 'border-b border-[var(--border)]'
          : 'bg-[var(--surface-hover)] p-1 rounded-xl border border-[var(--border)]'
      } ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;

        const buttonClasses =
          variant === 'underline'
            ? `relative font-medium transition-colors border-b-2 -mb-[1px] ${
                isActive
                  ? 'border-[var(--accent)] text-[var(--accent)] font-semibold'
                  : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`
            : `rounded-lg font-medium transition-all ${
                isActive
                  ? 'bg-[var(--surface)] text-[var(--fg)] font-semibold shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            disabled={tab.disabled}
            onClick={() => !tab.disabled && onChange(tab.id)}
            className={`inline-flex items-center justify-center shrink-0 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] ${sizeClasses[size]} ${buttonClasses}`}
          >
            {tab.icon && <span className="inline-flex shrink-0">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  isActive
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'bg-[var(--border)] text-[var(--fg-muted)]'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
