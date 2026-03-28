// Dark Mode Toggle — sun/moon button with localStorage persistence, system preference
// detection, CSS custom property injection, and exported useDarkMode() hook.

import React, { useState, useEffect, useCallback } from 'react'
import { useLocale } from '@katacode/locales'
import { useTheme } from '@katacode/store'

// ─── Theme token maps ──────────────────────────────────────────────────────────

const DARK_TOKENS = {
  '--bg':         '#0f172a',
  '--text':       '#f1f5f9',
  '--card':       '#1e293b',
  '--border':     '#334155',
  '--text-muted': '#94a3b8',
}

const LIGHT_TOKENS = {
  '--bg':         '#ffffff',
  '--text':       '#0f172a',
  '--card':       '#f8fafc',
  '--border':     '#e2e8f0',
  '--text-muted': '#64748b',
}

const STORAGE_KEY = 'theme-mode'

// ─── Core apply function ───────────────────────────────────────────────────────

function applyTheme(isDark) {
  const root   = document.documentElement
  const tokens = isDark ? DARK_TOKENS : LIGHT_TOKENS
  Object.entries(tokens).forEach(([key, val]) => root.style.setProperty(key, val))
  // Smooth transition on body
  document.body.style.transition = 'background-color 0.3s, color 0.3s'
  document.body.setAttribute('data-theme', isDark ? 'dark' : 'light')
}

// ─── useDarkMode hook (exported for other modules) ────────────────────────────

export function useDarkMode() {
  const [isDark, setIsDark] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored !== null) return stored === 'dark'
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
    } catch {
      return false
    }
  })

  useEffect(() => {
    applyTheme(isDark)
    try { localStorage.setItem(STORAGE_KEY, isDark ? 'dark' : 'light') } catch {}
  }, [isDark])

  const toggle = useCallback(() => setIsDark((prev) => !prev), [])
  const setDark  = useCallback(() => setIsDark(true),  [])
  const setLight = useCallback(() => setIsDark(false), [])

  return { isDark, toggle, setDark, setLight }
}

// ─── Main Component ────────────────────────────────────────────────────────────

export default function DarkMode({ lang = 'id', onNavigate, className = '' }) {
  const { t } = useLocale(lang)
  const { setTheme } = useTheme()
  const { isDark, toggle } = useDarkMode()

  // Keep store in sync whenever isDark changes
  useEffect(() => {
    setTheme?.(isDark ? 'dark' : 'light')
  }, [isDark, setTheme])

  // Initialise on mount: read storage / system pref and apply immediately
  useEffect(() => {
    let initial = false
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored !== null) {
        initial = stored === 'dark'
      } else {
        initial = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
      }
    } catch {}
    applyTheme(initial)
  }, [])

  const ariaLabel = isDark ? t('dark_mode.light') : t('dark_mode.dark')

  return (
    <button
      onClick={toggle}
      aria-label={ariaLabel}
      title={t('dark_mode.toggle')}
      className={`relative w-14 h-7 rounded-full flex-shrink-0 transition-colors duration-300 focus:outline-none ${className}`}
      style={{
        backgroundColor: isDark
          ? 'var(--primary)'
          : 'color-mix(in srgb, var(--text) 15%, transparent)',
      }}
    >
      {/* Track fill */}
      <span className="sr-only">{ariaLabel}</span>

      {/* Sliding thumb */}
      <span
        className="absolute top-0.5 w-6 h-6 rounded-full flex items-center justify-center text-sm select-none transition-transform duration-300 shadow-sm"
        style={{
          transform: isDark ? 'translateX(32px)' : 'translateX(2px)',
          backgroundColor: '#ffffff',
        }}
      >
        {isDark ? (
          /* Moon SVG */
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" fill="#1e293b" stroke="none"/>
          </svg>
        ) : (
          /* Sun SVG */
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="5" fill="#fde68a" stroke="#f59e0b"/>
            <line x1="12" y1="1" x2="12" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="23"/>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
            <line x1="1" y1="12" x2="3" y2="12"/>
            <line x1="21" y1="12" x2="23" y2="12"/>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
          </svg>
        )}
      </span>
    </button>
  )
}
