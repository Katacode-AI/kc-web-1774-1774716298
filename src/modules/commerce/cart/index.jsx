import { useCart } from '@katacode/store'
import { useLocale } from '@katacode/locales'

// ─── Cart Item Row ────────────────────────────────────────────────────────────

function CartItemRow({ item, lang, onUpdateQty, onRemove }) {
  const { t, formatPrice } = useLocale(lang)
  const displayName = lang !== 'id' && item.name_en ? item.name_en : item.name

  function handleDecrease() {
    if (item.quantity <= 1) {
      onRemove(item.id, item.variant)
    } else {
      onUpdateQty(item.id, item.quantity - 1, item.variant)
    }
  }

  function handleIncrease() {
    onUpdateQty(item.id, item.quantity + 1, item.variant)
  }

  return (
    <div
      className="flex items-start gap-3 p-3 rounded-xl"
      style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
    >
      {/* Image / emoji */}
      <div
        className="flex-shrink-0 w-14 h-14 rounded-lg flex items-center justify-center text-3xl select-none"
        style={{ backgroundColor: 'var(--bg)' }}
      >
        {item.image || '🛍️'}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm leading-tight" style={{ color: 'var(--text)' }}>
          {displayName}
        </p>
        {item.variant && (
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {item.variant}
          </p>
        )}
        <p className="text-sm font-bold mt-1" style={{ color: 'var(--primary)' }}>
          {formatPrice(item.price * item.quantity)}
        </p>

        {/* Qty controls + remove */}
        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={handleDecrease}
            className="w-7 h-7 rounded-full text-base font-bold flex items-center justify-center flex-shrink-0 transition-opacity active:opacity-70"
            style={{ backgroundColor: 'var(--border)', color: 'var(--text)' }}
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span className="text-sm font-semibold w-5 text-center" style={{ color: 'var(--text)' }}>
            {item.quantity}
          </span>
          <button
            onClick={handleIncrease}
            className="w-7 h-7 rounded-full text-base font-bold flex items-center justify-center flex-shrink-0 transition-opacity active:opacity-70"
            style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
            aria-label="Increase quantity"
          >
            +
          </button>

          <button
            onClick={() => onRemove(item.id, item.variant)}
            className="ml-auto text-lg leading-none transition-opacity active:opacity-70 flex-shrink-0"
            style={{ color: 'var(--text-muted)' }}
            aria-label={t('cart.remove')}
          >
            🗑️
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function Cart({ lang = 'id', onNavigate, className = '' }) {
  const { t, formatPrice } = useLocale(lang)
  const { items, total, updateQuantity, removeItem } = useCart()

  if (items.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center min-h-[60vh] gap-4 px-6 text-center ${className}`}>
        <span className="text-6xl select-none">🛒</span>
        <p className="font-bold text-lg" style={{ color: 'var(--text)' }}>
          {t('cart.empty')}
        </p>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {t('cart.empty_hint')}
        </p>
        <button
          onClick={() => onNavigate && onNavigate(-1)}
          className="mt-2 rounded-xl px-6 py-3 font-semibold text-sm transition-opacity active:opacity-80"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          {t('cart.continue_shopping')}
        </button>
      </div>
    )
  }

  return (
    <div className={`flex flex-col min-h-0 ${className}`}>
      {/* Header */}
      <div className="px-4 pt-4 pb-2 flex items-center gap-2">
        <h1 className="text-xl font-bold" style={{ color: 'var(--text)' }}>
          {t('cart.title')}
        </h1>
        <span
          className="text-xs rounded-full px-2 py-0.5 font-semibold"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          {items.reduce((s, i) => s + i.quantity, 0)} {t('cart.items')}
        </span>
      </div>

      {/* Item list */}
      <div className="flex-1 px-4 pb-4 flex flex-col gap-3 overflow-y-auto">
        {items.map((item) => (
          <CartItemRow
            key={`${item.id}-${item.variant ?? ''}`}
            item={item}
            lang={lang}
            onUpdateQty={updateQuantity}
            onRemove={removeItem}
          />
        ))}
      </div>

      {/* Footer: total + actions */}
      <div
        className="px-4 pt-4 pb-6 flex flex-col gap-3"
        style={{ borderTop: '1px solid var(--border)', backgroundColor: 'var(--card)' }}
      >
        <div className="flex items-center justify-between">
          <span className="font-semibold text-base" style={{ color: 'var(--text-muted)' }}>
            {t('cart.total')}
          </span>
          <span className="font-bold text-xl" style={{ color: 'var(--primary)' }}>
            {formatPrice(total)}
          </span>
        </div>

        <button
          onClick={() => onNavigate && onNavigate('/checkout')}
          className="w-full rounded-xl py-3.5 font-bold text-base transition-opacity active:opacity-80"
          style={{ backgroundColor: 'var(--primary)', color: '#ffffff' }}
        >
          {t('cart.checkout')}
        </button>

        <button
          onClick={() => onNavigate && onNavigate(-1)}
          className="w-full rounded-xl py-3 font-semibold text-sm transition-opacity active:opacity-80"
          style={{ backgroundColor: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)' }}
        >
          {t('cart.continue_shopping')}
        </button>
      </div>
    </div>
  )
}
