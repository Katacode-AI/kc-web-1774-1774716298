// Currency formatting utilities
// All prices are stored as integers (no decimals).
// formatPrice(25000, 'IDR') → "Rp 25.000"

/**
 * Format a numeric amount for display.
 *
 * Supported currencies:
 *   IDR  → "Rp 25.000"       (dot thousand separator, no decimals)
 *   PHP  → "₱25,000"         (comma thousand separator, no decimals)
 *   THB  → "฿25,000"         (comma thousand separator, no decimals)
 *   VND  → "25.000₫"         (dot thousand separator, no decimals, symbol after)
 *   SGD  → "S$25,000.00"     (comma separator, 2 decimals)
 *   USD  → "$25,000.00"      (comma separator, 2 decimals)
 *   *    → amount.toLocaleString()
 *
 * @param {number} amount
 * @param {string} [currency='IDR']
 * @returns {string}
 */
export function formatPrice(amount, currency = 'IDR') {
  const num = Number(amount)

  switch (currency.toUpperCase()) {
    case 'IDR': {
      // Indonesian format: dot as thousand separator, no decimals
      const formatted = Math.round(num)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      return `Rp ${formatted}`
    }

    case 'PHP': {
      const formatted = Math.round(num)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return `₱${formatted}`
    }

    case 'THB': {
      const formatted = Math.round(num)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return `฿${formatted}`
    }

    case 'VND': {
      // Vietnamese format: dot as thousand separator, symbol after number
      const formatted = Math.round(num)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      return `${formatted}₫`
    }

    case 'SGD': {
      const formatted = num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return `S$${formatted}`
    }

    case 'USD': {
      const formatted = num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
      return `$${formatted}`
    }

    default:
      return num.toLocaleString()
  }
}

/**
 * Strip currency formatting and return the raw number.
 *
 * @param {string|number} formatted
 * @returns {number}
 */
export function parsePrice(formatted) {
  if (typeof formatted === 'number') return formatted
  // Remove all non-numeric characters except a trailing decimal portion
  // Strategy: remove currency symbols, spaces; replace dots/commas depending on context.
  let str = String(formatted).trim()

  // Remove known currency symbols and letter prefixes
  str = str.replace(/Rp\s?|S\$|\$|₱|฿|₫/g, '')
  str = str.trim()

  // Detect format: if the string ends with decimals like ".00" after a comma separator → USD/SGD style
  // Otherwise treat dots as thousand separators (IDR/VND style)
  if (/,\d{2}$/.test(str)) {
    // e.g. "25,000.00" or "25.000,00" — handle both
    // Replace dots (thousand sep) then commas (decimal sep)
    str = str.replace(/\./g, '').replace(',', '.')
  } else if (/\.\d{2}$/.test(str) && !str.includes(',')) {
    // e.g. "25000.00" — plain decimal
    // keep as-is
  } else {
    // IDR/VND style — dots are thousand separators
    str = str.replace(/\./g, '').replace(',', '.')
  }

  const num = parseFloat(str)
  return isNaN(num) ? 0 : num
}
