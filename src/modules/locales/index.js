// KataCode Locale System
// Aliased as @katacode/locales
// Provides multi-language support for 6 Southeast Asian + international locales.

import { useLang } from '@katacode/store'

import idID from './id-ID.js'
import enUS from './en-US.js'
import thTH from './th-TH.js'
import viVN from './vi-VN.js'
import filPH from './fil-PH.js'
import msMY from './ms-MY.js'

// ─── Locale registry ──────────────────────────────────────────────────────────

const LOCALES = {
  id: idID,
  en: enUS,
  th: thTH,
  vi: viVN,
  fil: filPH,
  ms: msMY,
}

/**
 * Get the full locale config by lang code ('id', 'en', 'th', 'vi', 'fil', 'ms').
 * Falls back to en-US for unknown codes.
 * @param {string} code
 * @returns {object}
 */
export function getLocale(code) {
  return LOCALES[code] ?? LOCALES.en
}

/**
 * Returns metadata for all supported locales (for language switcher UIs).
 * @returns {{ lang: string, code: string, name: string, flag: string, country: string }[]}
 */
export function getSupportedLocales() {
  return Object.values(LOCALES).map((l) => ({
    lang: l.lang,
    code: l.code,
    name: l.name,
    flag: l.flag,
    country: l.country,
    phoneCode: l.phoneCode,
  }))
}

// ─── Price formatting ─────────────────────────────────────────────────────────

/**
 * Format a numeric amount using the currency config of the given locale.
 * @param {number} amount
 * @param {string} localeCode  - lang code: 'id' | 'en' | 'th' | 'vi' | 'fil' | 'ms'
 * @returns {string}
 */
export function formatPrice(amount, localeCode) {
  const locale = getLocale(localeCode)
  return formatPriceWithConfig(amount, locale.currency)
}

/**
 * Internal: format amount with a currency config object.
 * @param {number} amount
 * @param {{ symbol: string, position: string, separator: string, decimal: string, decimals: number }} currency
 * @returns {string}
 */
function formatPriceWithConfig(amount, currency) {
  const num = Number(amount)
  const { symbol, position, separator, decimal, decimals } = currency

  let formatted
  if (decimals === 0) {
    const intStr = Math.round(num).toString()
    formatted = intStr.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
  } else {
    const fixed = num.toFixed(decimals)
    const dotIdx = fixed.lastIndexOf('.')
    const intPart = fixed.slice(0, dotIdx)
    const decPart = fixed.slice(dotIdx + 1)
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
    formatted = formattedInt + decimal + decPart
  }

  return position === 'before' ? `${symbol}${formatted}` : `${formatted}${symbol}`
}

// ─── Phone formatting ─────────────────────────────────────────────────────────

/**
 * Format a phone number for the given locale (prepends country code if missing).
 * @param {string} phone
 * @param {string} localeCode
 * @returns {string}
 */
export function formatPhone(phone, localeCode) {
  const locale = getLocale(localeCode)
  if (!phone) return ''
  const clean = phone.replace(/\D/g, '')
  // If already has country code, return as-is with + prefix
  const dialDigits = locale.phoneCode.replace(/\D/g, '')
  if (clean.startsWith(dialDigits)) {
    return `+${clean}`
  }
  // Strip leading 0, prepend country code
  const local = clean.startsWith('0') ? clean.slice(1) : clean
  return `${locale.phoneCode}${local}`
}

// ─── useLocale hook ───────────────────────────────────────────────────────────

/**
 * React hook — returns locale-aware utilities for the current app language.
 *
 * Usage:
 *   const { t, formatPrice, currency, paymentMethods } = useLocale()
 *   t('cart.title')        → "Keranjang" (id) or "Cart" (en)
 *   formatPrice(25000)     → "Rp 25.000" (id) or "$25.00" (en)
 *
 * @param {string} [langOverride]  - Override the store lang (e.g. pass the `lang` prop)
 * @returns {{
 *   locale: object,
 *   lang: string,
 *   t: (dotKey: string) => string,
 *   formatPrice: (amount: number) => string,
 *   formatPhone: (phone: string) => string,
 *   currency: object,
 *   paymentMethods: object[],
 *   addressFormat: object,
 * }}
 */
export function useLocale(langOverride) {
  const { lang: storeLang } = useLang()
  const lang = langOverride || storeLang
  const locale = getLocale(lang)

  /**
   * Translate by dot-notation key.
   * t('cart.title') → locale.ui.cart.title, falls back to en-US.
   * @param {string} dotKey
   * @returns {string}
   */
  function t(dotKey) {
    const parts = dotKey.split('.')
    let val = locale.ui
    for (const part of parts) {
      val = val?.[part]
      if (val === undefined) break
    }
    if (typeof val === 'string') return val

    // Fallback to en-US
    val = enUS.ui
    for (const part of parts) {
      val = val?.[part]
      if (val === undefined) break
    }
    return typeof val === 'string' ? val : dotKey
  }

  return {
    locale,
    lang,
    t,
    formatPrice: (amount) => formatPriceWithConfig(amount, locale.currency),
    formatPhone: (phone) => formatPhone(phone, lang),
    currency: locale.currency,
    paymentMethods: locale.paymentMethods,
    addressFormat: locale.addressFormat,
  }
}
