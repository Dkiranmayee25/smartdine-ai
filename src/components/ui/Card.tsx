import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'outline' | 'interactive';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  padding = 'md',
  children,
  className = '',
  ...props
}) => {
  const paddingClasses = {
    none: 'p-0',
    sm: 'p-3',
    md: 'p-5',
    lg: 'p-7'
  };

  const variantClasses = {
    default: 'bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-sm)]',
    elevated: 'bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-md)]',
    outline: 'bg-transparent border border-[var(--border)]',
    interactive:
      'bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:border-[var(--accent)]/40 transition-all duration-200 cursor-pointer active:scale-[0.99]'
  };

  return (
    <div
      className={`rounded-[var(--radius-card)] overflow-hidden transition-all duration-200 ${paddingClasses[padding]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = '', children, ...props }) => (
  <div className={`flex items-center justify-between gap-4 pb-3 border-b border-[var(--border-subtle)] ${className}`} {...props}>
    {children}
  </div>
);

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({ className = '', children, ...props }) => (
  <h3 className={`font-serif text-lg font-bold text-[var(--fg)] tracking-tight ${className}`} {...props}>
    {children}
  </h3>
);

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({ className = '', children, ...props }) => (
  <p className={`text-xs text-[var(--fg-subtle)] mt-0.5 ${className}`} {...props}>
    {children}
  </p>
);

export const CardBody: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = '', children, ...props }) => (
  <div className={`pt-3 ${className}`} {...props}>
    {children}
  </div>
);

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = '', children, ...props }) => (
  <div className={`flex items-center justify-between gap-4 pt-4 mt-4 border-t border-[var(--border-subtle)] ${className}`} {...props}>
    {children}
  </div>
);
