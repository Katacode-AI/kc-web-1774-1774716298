import { useEffect } from 'react'

// ─── Theme presets ────────────────────────────────────────────────────────────
export const THEME_PRESETS = {
  warung: {
    primary: '#2D6A4F',
    secondary: '#52B788',
    accent: '#F77F00',
    bg: '#FDFCFB',
    text: '#1B1B1B',
    card: '#FFFFFF',
    border: '#E8E8E8',
    textMuted: '#6B7280',
  },
  toko: {
    primary: '#1D4ED8',
    secondary: '#3B82F6',
    accent: '#F59E0B',
    bg: '#F8FAFC',
    text: '#0F172A',
    card: '#FFFFFF',
    border: '#E2E8F0',
    textMuted: '#64748B',
  },
  salon: {
    primary: '#9D174D',
    secondary: '#EC4899',
    accent: '#F59E0B',
    bg: '#FFF7F9',
    text: '#1F1F1F',
    card: '#FFFFFF',
    border: '#FCE7F3',
    textMuted: '#6B7280',
  },
  kopi: {
    primary: '#78350F',
    secondary: '#B45309',
    accent: '#D97706',
    bg: '#FFFBF5',
    text: '#1C1917',
    card: '#FEFCE8',
    border: '#E7E5E4',
    textMuted: '#78716C',
  },
  fresh: {
    primary: '#047857',
    secondary: '#059669',
    accent: '#10B981',
    bg: '#F0FDF4',
    text: '#064E3B',
    card: '#FFFFFF',
    border: '#D1FAE5',
    textMuted: '#6B7280',
  },
  minimal: {
    primary: '#111827',
    secondary: '#374151',
    accent: '#6B7280',
    bg: '#FFFFFF',
    text: '#111827',
    card: '#F9FAFB',
    border: '#E5E7EB',
    textMuted: '#9CA3AF',
  },
}

// ─── Helper: apply a theme object to :root CSS custom properties ──────────────
function applyTheme(theme) {
  const root = document.documentElement
  root.style.setProperty('--primary', theme.primary)
  root.style.setProperty('--secondary', theme.secondary)
  root.style.setProperty('--accent', theme.accent)
  root.style.setProperty('--bg', theme.bg)
  root.style.setProperty('--text', theme.text)
  root.style.setProperty('--card', theme.card)
  root.style.setProperty('--border', theme.border)
  root.style.setProperty('--text-muted', theme.textMuted)
  // Semantic utility variables (always constant across presets)
  root.style.setProperty('--white', '#FFFFFF')
  root.style.setProperty('--error', '#EF4444')
  root.style.setProperty('--success', '#22C55E')
}

// ─── ThemeProvider ────────────────────────────────────────────────────────────
/**
 * ThemeProvider
 *
 * Props:
 *   theme    – optional theme object (same shape as THEME_PRESETS values).
 *              Falls back to THEME_PRESETS.warung when omitted.
 *   preset   – optional string key of THEME_PRESETS to use instead of `theme`.
 *              Ignored when `theme` is provided.
 *   children – React children
 */
export default function ThemeProvider({ theme, preset, children }) {
  const resolved = theme ?? THEME_PRESETS[preset] ?? THEME_PRESETS.warung

  useEffect(() => {
    applyTheme(resolved)
  }, [resolved])

  return <>{children}</>
}
