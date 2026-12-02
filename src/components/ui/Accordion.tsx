import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AccordionItem {
  id: string;
  title: React.ReactNode;
  content: React.ReactNode;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface AccordionProps {
  items: AccordionItem[];
  allowMultiple?: boolean;
  defaultExpanded?: string[];
  className?: string;
}

export const Accordion: React.FC<AccordionProps> = ({
  items,
  allowMultiple = false,
  defaultExpanded = [],
  className = ''
}) => {
  const [expanded, setExpanded] = useState<string[]>(defaultExpanded);

  const toggle = (id: string) => {
    if (allowMultiple) {
      setExpanded((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    } else {
      setExpanded((prev) => (prev.includes(id) ? [] : [id]));
    }
  };

  return (
    <div className={`divide-y divide-[var(--border)] border border-[var(--border)] rounded-[var(--radius-card)] overflow-hidden bg-[var(--surface)] ${className}`}>
      {items.map((item) => {
        const isOpen = expanded.includes(item.id);
        return (
          <div key={item.id} className="transition-colors">
            <button
              type="button"
              onClick={() => toggle(item.id)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between p-4 text-left font-medium text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--focus-ring)]"
            >
              <div className="flex items-center gap-3">
                {item.icon && <span className="text-[var(--accent)]">{item.icon}</span>}
                <span className="text-sm font-semibold">{item.title}</span>
                {item.badge !== undefined && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--surface-hover)] text-[var(--fg-muted)] border border-[var(--border)]">
                    {item.badge}
                  </span>
                )}
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[var(--fg-subtle)] transition-transform duration-200 ${
                  isOpen ? 'rotate-180 text-[var(--accent)]' : ''
                }`}
              />
            </button>
            {isOpen && (
              <div className="p-4 pt-1 text-sm text-[var(--fg-muted)] border-t border-[var(--border-subtle)] bg-[var(--surface)]/50">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
