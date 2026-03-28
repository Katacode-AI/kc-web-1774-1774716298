import { useState } from 'react'
import { useCart } from '@katacode/store'
import { LanguageToggle } from '../i18n-provider'

// ─── Internal translations ────────────────────────────────────────────────────
const T = {
  id: {
    cart: 'Keranjang',
    close: 'Tutup',
    cart_empty: 'Keranjang kosong',
    cart_title: 'Keranjang',
  },
  en: {
    cart: 'Cart',
    close: 'Close',
    cart_empty: 'Your cart is empty',
    cart_title: 'Cart',
  },
}

// ─── Header ───────────────────────────────────────────────────────────────────
/**
 * Fixed top header.
 *
 * Props:
 *   business    – { name, logo }
 *   lang        – 'id' | 'en'
 *   routes      – full route array (to detect /cart)
 *   onCartClick – called when cart icon clicked
 *   cartCount   – number of items in cart
 */
export function Header({ business, lang, routes, onCartClick, cartCount }) {
  const hasCartRoute = routes?.some((r) => r.path === '/cart')

  return (
    <header
      className="fixed top-0 left-0 right-0 z-40 flex items-center justify-between px-4 py-3 shadow-sm"
      style={{ backgroundColor: 'var(--card)', borderBottom: '1px solid var(--border)' }}
    >
      {/* Business name / logo */}
      <div className="flex items-center gap-2 min-w-0">
        {business?.logo ? (
          <img
            src={business.logo}
            alt={business?.name ?? ''}
            className="h-8 w-8 rounded-full object-cover flex-shrink-0"
          />
        ) : null}
        <span
          className="font-bold text-base truncate"
          style={{ color: 'var(--primary)' }}
        >
          {business?.name ?? ''}
        </span>
      </div>

      {/* Right-side controls */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <LanguageToggle />

        {/* Cart icon + badge */}
        <button
          onClick={onCartClick}
          aria-label={T[lang]?.cart ?? T.id.cart}
          className="relative p-2 rounded-full transition-colors"
          style={{ color: 'var(--primary)' }}
        >
          <span className="text-xl" aria-hidden="true">🛒</span>
          {cartCount > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center text-[10px] font-bold rounded-full px-1"
              style={{
                backgroundColor: 'var(--error)',
                color: 'var(--white)',
              }}
            >
              {cartCount > 99 ? '99+' : cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}

// ─── BottomNav ────────────────────────────────────────────────────────────────
/**
 * Fixed bottom navigation bar (mobile only, hidden lg+).
 *
 * Props:
 *   routes      – array of { path, label_id, label_en, emoji, moduleId }
 *   lang        – 'id' | 'en'
 *   activeRoute – current active path string
 *   onNavigate  – (path: string) => void
 */
export function BottomNav({ routes, lang, activeRoute, onNavigate }) {
  // Show max 5 items
  const visibleRoutes = routes?.slice(0, 5) ?? []

  return (
    <nav
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 flex border-t"
      style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
      aria-label="Bottom navigation"
    >
      {visibleRoutes.map((route) => {
        const isActive = activeRoute === route.path
        const label = lang === 'en' ? route.label_en : route.label_id

        return (
          <button
            key={route.path}
            onClick={() => onNavigate?.(route.path)}
            aria-current={isActive ? 'page' : undefined}
            className="flex flex-col items-center justify-center flex-1 py-2 gap-0.5 text-xs transition-colors min-w-0"
            style={{
              color: isActive ? 'var(--primary)' : 'var(--text-muted)',
              backgroundColor: isActive ? 'color-mix(in srgb, var(--primary) 10%, transparent)' : 'transparent',
            }}
          >
            <span className="text-lg leading-none" aria-hidden="true">
              {route.emoji}
            </span>
            <span className="truncate w-full text-center px-1">{label}</span>
          </button>
        )
      })}
    </nav>
  )
}

// ─── SidebarNav ───────────────────────────────────────────────────────────────
/**
 * Desktop sidebar navigation (visible lg+, hidden on mobile).
 */
function SidebarNav({ routes, lang, activeRoute, onNavigate }) {
  return (
    <nav
      className="hidden lg:flex flex-col w-56 flex-shrink-0 border-r pt-4 gap-1 overflow-y-auto"
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--border)',
      }}
      aria-label="Sidebar navigation"
    >
      {routes?.map((route) => {
        const isActive = activeRoute === route.path
        const label = lang === 'en' ? route.label_en : route.label_id

        return (
          <button
            key={route.path}
            onClick={() => onNavigate?.(route.path)}
            aria-current={isActive ? 'page' : undefined}
            className="flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-left rounded-lg mx-2 transition-colors"
            style={{
              color: isActive ? 'var(--primary)' : 'var(--text)',
              backgroundColor: isActive
                ? 'color-mix(in srgb, var(--primary) 10%, transparent)'
                : 'transparent',
            }}
          >
            <span className="text-lg" aria-hidden="true">{route.emoji}</span>
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}

// ─── CartDrawer ───────────────────────────────────────────────────────────────
/**
 * Inline cart slide-over panel shown when no /cart route exists.
 */
function CartDrawer({ lang, open, onClose }) {
  const { items, total, removeItem, updateQuantity, clearCart } = useCart()

  if (!open) return null

  const t = (key) => T[lang]?.[key] ?? T.id[key] ?? key

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <aside
        className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-sm flex flex-col shadow-lg"
        style={{ backgroundColor: 'var(--bg)' }}
        role="dialog"
        aria-modal="true"
        aria-label={t('cart_title')}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
        >
          <h2 className="font-bold text-base" style={{ color: 'var(--text)' }}>
            🛒 {t('cart_title')}
          </h2>
          <button
            onClick={onClose}
            className="text-sm px-3 py-1 rounded-full border"
            style={{ color: 'var(--text-muted)', borderColor: 'var(--border)' }}
          >
            {t('close')}
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {items.length === 0 ? (
            <p className="text-sm text-center mt-8" style={{ color: 'var(--text-muted)' }}>
              {t('cart_empty')}
            </p>
          ) : (
            items.map((item) => (
              <div
                key={`${item.id}-${item.variant ?? ''}`}
                className="flex items-center gap-3 rounded-xl p-3"
                style={{ backgroundColor: 'var(--card)', border: '1px solid var(--border)' }}
              >
                {item.image && (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-12 w-12 rounded-lg object-cover flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" style={{ color: 'var(--text)' }}>
                    {item.name}
                  </p>
                  {item.variant && (
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {item.variant}
                    </p>
                  )}
                  <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--primary)' }}>
                    Rp {(item.price * item.quantity).toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity - 1)}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold border"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-sm font-medium" style={{ color: 'var(--text)' }}>
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity(item.id, item.quantity + 1)}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold border"
                    style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
                  >
                    +
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer total */}
        {items.length > 0 && (
          <div
            className="px-4 py-4 border-t"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
                Total
              </span>
              <span className="font-bold text-base" style={{ color: 'var(--text)' }}>
                Rp {total.toLocaleString('id-ID')}
              </span>
            </div>
            <button
              onClick={clearCart}
              className="w-full text-sm py-2.5 rounded-full font-semibold transition-colors"
              style={{ backgroundColor: 'var(--primary)', color: 'var(--white)' }}
            >
              Checkout
            </button>
          </div>
        )}
      </aside>
    </>
  )
}

// ─── AppShell ─────────────────────────────────────────────────────────────────
/**
 * AppShell — top-level layout wrapper.
 *
 * Props:
 *   routes      – array of { path, label_id, label_en, emoji, moduleId }
 *   lang        – 'id' | 'en'
 *   business    – { name, logo, ... }
 *   children    – page content
 *   activeRoute – currently active route path
 *   onNavigate  – (path: string) => void
 */
export default function AppShell({
  routes = [],
  lang = 'id',
  business,
  children,
  activeRoute,
  onNavigate,
}) {
  const { itemCount } = useCart()
  const [cartOpen, setCartOpen] = useState(false)

  const hasCartRoute = routes.some((r) => r.path === '/cart')

  function handleCartClick() {
    if (hasCartRoute) {
      onNavigate?.('/cart')
    } else {
      setCartOpen(true)
    }
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      {/* Top header */}
      <Header
        business={business}
        lang={lang}
        routes={routes}
        onCartClick={handleCartClick}
        cartCount={itemCount}
      />

      {/* Body: sidebar (desktop) + main content */}
      <div className="flex flex-1 pt-[56px]">
        {/* Sidebar — desktop only */}
        <SidebarNav
          routes={routes}
          lang={lang}
          activeRoute={activeRoute}
          onNavigate={onNavigate}
        />

        {/* Main content */}
        <main className="flex-1 min-w-0 pb-20 lg:pb-4 overflow-y-auto">
          {children}
        </main>
      </div>

      {/* Bottom nav — mobile only */}
      <BottomNav
        routes={routes}
        lang={lang}
        activeRoute={activeRoute}
        onNavigate={onNavigate}
      />

      {/* Cart drawer — shown only when no /cart route */}
      {!hasCartRoute && (
        <CartDrawer
          lang={lang}
          open={cartOpen}
          onClose={() => setCartOpen(false)}
        />
      )}
    </div>
  )
}
