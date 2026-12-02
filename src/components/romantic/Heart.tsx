import React, { useId } from 'react';

export type HeartVariant = 'solid' | 'outline' | 'double' | 'sparkle';

export interface HeartProps extends Omit<React.SVGProps<SVGSVGElement>, 'title'> {
  /** solid: filled gradient heart. outline: line heart. double: two overlapping hearts.
   *  sparkle: solid heart with a champagne sparkle. */
  variant?: HeartVariant;
  /** Width and height. Numbers are px. */
  size?: number | string;
  /** Soft glow behind the heart (uses --heart-glow). */
  glow?: boolean;
  /** Accessible name. Leave empty for purely decorative hearts (they are hidden from screen readers). */
  title?: string;
}

/**
 * One heart outline, drawn on a 24x24 grid. Every variant reuses it so the
 * shape stays identical wherever a heart appears in the Romantic theme.
 */
const HEART_PATH =
  'M12 20.6C12 20.6 3 14.9 3 8.8C3 5.8 5.3 3.6 8 3.6C9.7 3.6 11.2 4.5 12 5.9C12.8 4.5 14.3 3.6 16 3.6C18.7 3.6 21 5.8 21 8.8C21 14.9 12 20.6 12 20.6Z';

/** Four-point sparkle centred on (0,0). */
const SPARKLE_PATH = 'M0 -3.4C0.4 -1.2 1.2 -0.4 3.4 0C1.2 0.4 0.4 1.2 0 3.4C-0.4 1.2 -1.2 0.4 -3.4 0C-1.2 -0.4 -0.4 -1.2 0 -3.4Z';

export const Heart: React.FC<HeartProps> = ({
  variant = 'solid',
  size = 24,
  glow = false,
  title,
  style,
  className,
  ...rest
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `heart-grad-${uid}`;
  const decorative = !title;

  const svgStyle: React.CSSProperties = {
    display: 'inline-block',
    verticalAlign: 'middle',
    flexShrink: 0,
    overflow: 'visible',
    filter: glow ? 'drop-shadow(0 0 6px var(--heart-glow, rgba(244,63,94,.45)))' : undefined,
    ...style,
  };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      style={svgStyle}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : title}
      focusable="false"
      {...rest}
    >
      {!decorative && <title>{title}</title>}

      <defs>
        <linearGradient id={gradId} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--heart-soft, #fb7185)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--heart-primary, #e11d48)' }} />
        </linearGradient>
      </defs>

      {variant === 'outline' && (
        <path
          d={HEART_PATH}
          fill="none"
          strokeWidth={1.6}
          strokeLinejoin="round"
          strokeLinecap="round"
          style={{ stroke: 'var(--heart-primary, #e11d48)' }}
        />
      )}

      {variant === 'double' && (
        <>
          {/* back heart, lighter and offset */}
          <g transform="translate(6.2 -1.2) scale(0.72)" opacity={0.75}>
            <path d={HEART_PATH} style={{ fill: 'var(--heart-soft, #fb7185)' }} />
          </g>
          {/* front heart */}
          <g transform="translate(-2.2 1.4) scale(0.82)">
            <path d={HEART_PATH} fill={`url(#${gradId})`} />
            <ellipse cx="8" cy="7.6" rx="2" ry="1.1" transform="rotate(-30 8 7.6)" fill="#fff" opacity={0.35} />
          </g>
        </>
      )}

      {(variant === 'solid' || variant === 'sparkle') && (
        <>
          <path d={HEART_PATH} fill={`url(#${gradId})`} />
          {/* small highlight so the heart reads as glossy, not flat */}
          <ellipse cx="8" cy="7.6" rx="2.2" ry="1.2" transform="rotate(-30 8 7.6)" fill="#fff" opacity={0.35} />
        </>
      )}

      {variant === 'sparkle' && (
        <g transform="translate(19.6 4.4)">
          <path d={SPARKLE_PATH} style={{ fill: 'var(--heart-gold, #f3dfb5)' }} />
        </g>
      )}
    </svg>
  );
};

export default Heart;
