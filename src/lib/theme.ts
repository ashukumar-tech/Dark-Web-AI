import { OledTintId, ThemeSettings } from '../types/chat';

export interface NeonAccentPreset {
  id: string;
  label: string;
  hex: string;
}

export interface OledTintPreset {
  id: OledTintId;
  label: string;
  description: string;
  canvas: string;
  surface: string;
  elevated: string;
  border: string;
}

export const NEON_ACCENT_PRESETS: NeonAccentPreset[] = [
  { id: 'crimson', label: 'Crimson Neon', hex: '#E11D48' },
  { id: 'cyan', label: 'Cyber Cyan', hex: '#00E5FF' },
  { id: 'emerald', label: 'Matrix Green', hex: '#00E676' },
  { id: 'violet', label: 'Electric Violet', hex: '#A855F7' },
  { id: 'amber', label: 'Solar Amber', hex: '#F59E0B' },
  { id: 'magenta', label: 'Hyper Magenta', hex: '#EC4899' },
  { id: 'lime', label: 'Acid Lime', hex: '#A3E635' },
];

export const OLED_TINT_PRESETS: OledTintPreset[] = [
  {
    id: 'obsidian',
    label: 'Obsidian Slate',
    description: 'Signature neutral dark canvas',
    canvas: '#08090C',
    surface: '#09090B',
    elevated: '#121318',
    border: '#27272A',
  },
  {
    id: 'pure-oled',
    label: 'True Pitch OLED',
    description: 'Zero-luminance #000000 pixel black',
    canvas: '#000000',
    surface: '#050507',
    elevated: '#0D0D12',
    border: '#1F1F26',
  },
  {
    id: 'midnight',
    label: 'Midnight Blue OLED',
    description: 'Deep cobalt-tinted OLED night',
    canvas: '#02050E',
    surface: '#050A17',
    elevated: '#0B1328',
    border: '#182442',
  },
  {
    id: 'abyss',
    label: 'Abyssal Green OLED',
    description: 'Terminal phosphor black-green',
    canvas: '#020A07',
    surface: '#05110C',
    elevated: '#0A1C15',
    border: '#163026',
  },
  {
    id: 'crimson-void',
    label: 'Ember Void OLED',
    description: 'Warm carbon crimson-black',
    canvas: '#090305',
    surface: '#110609',
    elevated: '#1A0B10',
    border: '#321620',
  },
];

export const DEFAULT_THEME: ThemeSettings = {
  accentColor: '#E11D48',
  oledTint: 'obsidian',
};

export function normalizeHexColor(value: string, fallback = '#E11D48'): string {
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function computeRelativeLuminance(r: number, g: number, b: number): number {
  const linearize = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function getOledTintPreset(id: OledTintId): OledTintPreset {
  return OLED_TINT_PRESETS.find((t) => t.id === id) ?? OLED_TINT_PRESETS[0];
}

export function applyThemeToDocument(theme: ThemeSettings): void {
  if (typeof document === 'undefined') return;

  const accentHex = normalizeHexColor(theme.accentColor, DEFAULT_THEME.accentColor);
  const { r, g, b } = hexToRgb(accentHex);

  const hoverHex = rgbToHex(r * 0.84, g * 0.84, b * 0.84);
  const softHex = rgbToHex(
    r + (255 - r) * 0.52,
    g + (255 - g) * 0.52,
    b + (255 - b) * 0.52
  );
  const luminance = computeRelativeLuminance(r, g, b);
  // Ensure WCAG contrast for text sitting directly on the solid accent fill
  const foregroundOnAccent = luminance > 0.36 ? '#050507' : '#FFFFFF';

  const tint = getOledTintPreset(theme.oledTint);
  const root = document.documentElement;

  root.style.setProperty('--dw-accent', accentHex);
  root.style.setProperty('--dw-accent-hover', hoverHex);
  root.style.setProperty('--dw-accent-soft', softHex);
  root.style.setProperty('--dw-accent-fg', foregroundOnAccent);
  root.style.setProperty('--dw-accent-rgb', `${r}, ${g}, ${b}`);

  root.style.setProperty('--dw-bg-canvas', tint.canvas);
  root.style.setProperty('--dw-bg-surface', tint.surface);
  root.style.setProperty('--dw-bg-elevated', tint.elevated);
  root.style.setProperty('--dw-border', tint.border);

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.content = tint.canvas;
  }
}
