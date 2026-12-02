/**
 * SmartDine AI: WCAG AA Color Contrast Audit Script
 * Validates that all 4 visual themes (Daylight, Night, Cozy, Romantic) meet WCAG AA standards.
 */

interface ColorRgb {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): ColorRgb {
  let clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    clean = clean.split('').map((c) => c + c).join('');
  }
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function channelLuminance(val: number): number {
  const s = val / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgb: ColorRgb): number {
  return (
    0.2126 * channelLuminance(rgb.r) +
    0.7152 * channelLuminance(rgb.g) +
    0.0722 * channelLuminance(rgb.b)
  );
}

function contrastRatio(hex1: string, hex2: string): number {
  const lum1 = relativeLuminance(hexToRgb(hex1));
  const lum2 = relativeLuminance(hexToRgb(hex2));
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

interface ThemePalette {
  name: string;
  bg: string;
  surface: string;
  fg: string;
  fgMuted: string;
  fgSubtle: string;
  accent: string;
  accentFg: string;
}

const THEMES: Record<string, ThemePalette> = {
  daylight: {
    name: 'Daylight',
    bg: '#fcfbfa',
    surface: '#ffffff',
    fg: '#1c1917',
    fgMuted: '#44403c',
    fgSubtle: '#78716c',
    accent: '#c2410c',
    accentFg: '#ffffff'
  },
  night: {
    name: 'Night',
    bg: '#0b0a09',
    surface: '#1a1715',
    fg: '#f7f6f4',
    fgMuted: '#d1cac3',
    fgSubtle: '#998f86',
    accent: '#f59e0b',
    accentFg: '#0c0a09'
  },
  cozy: {
    name: 'Cozy',
    bg: '#f5ede2',
    surface: '#fffcf7',
    fg: '#2c2118',
    fgMuted: '#5a4738',
    fgSubtle: '#766352',
    accent: '#b44315',
    accentFg: '#ffffff'
  },
  romantic: {
    name: 'Romantic',
    bg: '#150d18',
    surface: '#25182b',
    fg: '#fbf5fa',
    fgMuted: '#dfc7d9',
    fgSubtle: '#a68ba2',
    accent: '#e27b9b',
    accentFg: '#180b19'
  }
};

interface TestPair {
  label: string;
  colorA: (t: ThemePalette) => string;
  colorB: (t: ThemePalette) => string;
  minRatio: number;
  level: string;
}

const TEST_PAIRS: TestPair[] = [
  {
    label: 'Primary Text on Surface',
    colorA: (t) => t.fg,
    colorB: (t) => t.surface,
    minRatio: 4.5,
    level: 'WCAG AA Normal'
  },
  {
    label: 'Primary Text on Background',
    colorA: (t) => t.fg,
    colorB: (t) => t.bg,
    minRatio: 4.5,
    level: 'WCAG AA Normal'
  },
  {
    label: 'Muted Text on Surface',
    colorA: (t) => t.fgMuted,
    colorB: (t) => t.surface,
    minRatio: 4.5,
    level: 'WCAG AA Normal'
  },
  {
    label: 'Subtle Text on Surface',
    colorA: (t) => t.fgSubtle,
    colorB: (t) => t.surface,
    minRatio: 4.5,
    level: 'WCAG AA Normal'
  },
  {
    label: 'Accent Button Text on Accent',
    colorA: (t) => t.accentFg,
    colorB: (t) => t.accent,
    minRatio: 4.5,
    level: 'WCAG AA Normal'
  }
];

console.log('======================================================');
console.log('  SmartDine AI: Visual Theme WCAG AA Contrast Audit   ');
console.log('======================================================\n');

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

for (const [key, theme] of Object.entries(THEMES)) {
  console.log(`\n▶ Theme: ${theme.name.toUpperCase()} (${key})`);
  console.log('------------------------------------------------------');

  for (const pair of TEST_PAIRS) {
    totalTests++;
    const cA = pair.colorA(theme);
    const cB = pair.colorB(theme);
    const ratio = contrastRatio(cA, cB);
    const passed = ratio >= pair.minRatio;

    if (passed) {
      passedTests++;
      console.log(
        `  ✓ ${pair.label.padEnd(28)}: ${ratio.toFixed(2)}:1 (Req >= ${pair.minRatio}:1) [${cA} on ${cB}]`
      );
    } else {
      failedTests++;
      console.error(
        `  ✗ FAIL: ${pair.label.padEnd(28)}: ${ratio.toFixed(2)}:1 < ${pair.minRatio}:1 [${cA} on ${cB}]`
      );
    }
  }
}

console.log('\n======================================================');
console.log(`  Audit Summary: ${passedTests} Passed, ${failedTests} Failed (Total ${totalTests})`);
console.log('======================================================\n');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('PASSED: All visual themes strictly satisfy WCAG AA contrast requirements!\n');
  process.exit(0);
}
