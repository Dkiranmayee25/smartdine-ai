import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'rectangular' | 'rounded' | 'circular';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  variant = 'rounded',
  width,
  height,
  className = '',
  style,
  ...props
}) => {
  const variantClasses = {
    rectangular: 'rounded-none',
    rounded: 'rounded-[var(--radius-button)]',
    circular: 'rounded-full'
  };

  return (
    <div
      aria-hidden="true"
      style={{ width, height, ...style }}
      className={`animate-pulse bg-[var(--surface-hover)] border border-[var(--border-subtle)] ${variantClasses[variant]} ${className}`}
      {...props}
    />
  );
};
