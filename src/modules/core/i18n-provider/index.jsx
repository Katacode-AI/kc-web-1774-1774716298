import { useLang } from '@katacode/store'

// ─── Internal translations ────────────────────────────────────────────────────
const T = {
  id: {
    toggle_label: 'ID / EN',
  },
  en: {
    toggle_label: 'ID / EN',
  },
}

// ─── LanguageToggle ───────────────────────────────────────────────────────────
/**
 * Small pill button that toggles between 'id' and 'en'.
 * Reads current lang and setLang from the store.
 */
export function LanguageToggle() {
  const { lang, setLang } = useLang()

  function handleToggle() {
    setLang(lang === 'id' ? 'en' : 'id')
  }

  return (
    <button
      onClick={handleToggle}
      aria-label="Toggle language"
      className="text-xs px-3 py-1 rounded-full border border-[var(--border)] font-medium transition-colors"
      style={{
        color: 'var(--primary)',
        backgroundColor: 'var(--card)',
      }}
    >
      {lang === 'id' ? 'ID / EN' : 'EN / ID'}
    </button>
  )
}

// ─── useTranslation ───────────────────────────────────────────────────────────
/**
 * Hook that returns a `t(key)` function bound to the current language.
 *
 * @param {Record<'id'|'en', Record<string,string>>} translations
 *   A translations map shaped like:
 *   { id: { key: 'value' }, en: { key: 'value' } }
 *
 * @returns {{ t: (key: string) => string, lang: string }}
 */
export function useTranslation(translations) {
  const { lang } = useLang()

  function t(key) {
    const dict = translations?.[lang] ?? translations?.['id'] ?? {}
    return dict[key] ?? key
  }

  return { t, lang }
}

// ─── I18nProvider ─────────────────────────────────────────────────────────────
/**
 * I18nProvider
 *
 * Props:
 *   defaultLang – 'id' | 'en'  (default: 'id')
 *   children    – React children
 *
 * Reads/writes lang through @katacode/store's useLang().
 * On first render it sets the default language if none has been set yet.
 */
export default function I18nProvider({ defaultLang = 'id', children }) {
  const { lang, setLang } = useLang()

  // Set default only when the store has no lang yet (null / undefined / empty)
  if (!lang) {
    setLang(defaultLang)
  }

  return <>{children}</>
}
